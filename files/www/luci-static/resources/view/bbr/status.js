'use strict';
'require view';
'require fs';
'require ui';

function runAction(action) {
	return fs.exec('/usr/libexec/bbr-ctl', [ action ]).then(function(res) {
		var out = (res && res.stdout) || '';
		var data = null;
		try {
			data = JSON.parse(out);
		} catch (e) {
			data = null;
		}
		return {
			rc: (res && res.code != null) ? res.code : -1,
			data: data,
			raw: out,
			stderr: (res && res.stderr) || ''
		};
	}).catch(function(err) {
		return {
			rc: -1,
			data: null,
			raw: '',
			error: String((err && err.message) || err)
		};
	});
}

function flag(v) {
	return v === 1 || v === true || v === '1';
}

return view.extend({
	load: function() {
		return runAction('status');
	},

	render: function(initial) {
		var rows = E('tbody');
		var lastNote = E('span');
		var busy = false;
		var repairBtn, verifyBtn, refreshBtn;

		function addRow(label, value) {
			rows.appendChild(E('tr', { 'class': 'tr' }, [
				E('td', { 'class': 'td', 'style': 'width: 30%; font-weight: bold;' }, label),
				E('td', { 'class': 'td' }, value)
			]));
		}

		function paint(d, err) {
			while (rows.firstChild)
				rows.removeChild(rows.firstChild);

			if (!d) {
				addRow('状态', '读取失败' + (err ? '：' + err : ''));
				return;
			}
			var active = flag(d.active);
			var ok = flag(d.ok);
			var persist = flag(d.persistent);
			var head = ok ? '✅ 已开启并持久化' :
				(active ? '⚠️ 已开启但配置不完整' : '❌ 未开启');

			var distro = d.distro || 'OpenWrt';
			addRow('系统版本', (d.release ? distro + ' ' + d.release : distro) +
				'（内核 ' + (d.kernel || '-') + '）');
			addRow('BBR 状态', head);
			addRow('当前拥塞控制算法', E('code', {}, d.current || '-'));
			addRow('可用拥塞控制算法', E('code', {}, d.available || '-'));
			addRow('默认队列规则', E('span', {}, [
				E('code', {}, d.qdisc || '-'),
				d.qdisc === 'fq' ? '（正常）' : '（期望 fq）'
			]));
			addRow('tcp_bbr 模块', flag(d.module_loaded) ? '已加载' :
				(flag(d.builtin) ? '内核已内置（无需加载模块）' :
					(flag(d.module_file) ? '未加载（模块文件存在）' : '未加载（当前内核无模块文件）')));
			addRow('kmod-tcp-bbr 包', (d.pkg && d.pkg !== 'not-installed') ? d.pkg :
				(flag(d.builtin) ? '未安装（内核已内置）' : '未安装'));
			addRow('开机自动修复', flag(d.autofix) ? '已启用' : '未启用');
			addRow('持久化配置', persist ? '已写入' : '不完整（点击一键修复会自动补全）');
			addRow('最近记录', d.last || '暂无');
			lastNote.textContent = d.last || '';
		}

		function setBusy(b) {
			busy = b;
			if (repairBtn) repairBtn.disabled = b;
			if (verifyBtn) verifyBtn.disabled = b;
			if (refreshBtn) refreshBtn.disabled = b;
		}

		function refresh() {
			if (busy) return;
			setBusy(true);
			runAction('status').then(function(r) {
				paint(r.data, r.error || (r.data ? '' : (r.stderr || r.raw || '无法解析输出')));
				setBusy(false);
			});
		}

		function doRepair() {
			if (busy) return;
			setBusy(true);
			repairBtn.textContent = '正在安装 / 修复…';
			runAction('repair').then(function(r) {
				paint(r.data, r.error || (r.data ? '' : (r.stderr || r.raw || '修复失败')));
				setBusy(false);
				repairBtn.textContent = '一键安装 / 修复 BBR';
				var ok = r.data && flag(r.data.ok);
				ui.addNotification(null, E('p', {},
					ok ? 'BBR 修复完成：当前拥塞控制 bbr，默认队列 fq。' :
						'BBR 修复未完成，请查看“最近记录”或系统日志。'),
					ok ? 'info' : 'warning');
			});
		}

		function doVerify() {
			if (busy) return;
			setBusy(true);
			runAction('verify').then(function(r) {
				var verified = (r.rc === 0) && r.data && flag(r.data.ok);
				var next = r.data ? Promise.resolve(r) : runAction('status');
				return next.then(function(s) {
					if (s && s.data) paint(s.data, s.error);
					else paint(null, r.error || r.stderr || '验证失败');
					setBusy(false);
					ui.addNotification(null, E('p', {},
						verified ? '验证通过：BBR 已开启并持久化。' :
							'验证未通过：BBR 未正确开启。'),
						verified ? 'info' : 'warning');
				});
			});
		}

		repairBtn = E('button', {
			'class': 'btn cbi-button cbi-button-action',
			'type': 'button',
			'click': doRepair
		}, '一键安装 / 修复 BBR');

		verifyBtn = E('button', {
			'class': 'btn cbi-button cbi-button-action',
			'type': 'button',
			'click': doVerify
		}, '重新验证');

		refreshBtn = E('button', {
			'class': 'btn cbi-button cbi-button-neutral',
			'type': 'button',
			'click': refresh
		}, '刷新状态');

		paint(initial && initial.data, initial && initial.error);

		return E('div', { 'class': 'cbi-map' }, [
			E('h2', {}, 'BBR 加速'),
			E('div', { 'class': 'cbi-map-descr' },
				'检查并修复 OpenWrt / iStoreOS 的 BBR 拥塞控制与 fq 队列；支持一键安装、开机自动修复和状态验证。'),
			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, '当前状态'),
				E('table', { 'class': 'table' }, [
					E('thead', {}, E('tr', { 'class': 'tr table-titles' }, [
						E('th', { 'class': 'th' }, '项目'),
						E('th', { 'class': 'th' }, '状态')
					])),
					rows
				])
			]),
			E('div', { 'class': 'cbi-section' }, [
				E('div', { 'style': 'display: flex; flex-wrap: wrap; gap: 0.5em; align-items: center;' }, [
					repairBtn,
					verifyBtn,
					refreshBtn
				]),
				E('div', { 'class': 'cbi-section-descr', 'style': 'margin-top: 1em;' },
					'一键修复会：确保 tcp_bbr 可用（内核未内置时自动安装当前内核的 kmod-tcp-bbr，兼容 apk / opkg）→ 加载模块 → ' +
					'设置 fq 队列与 bbr 算法 → 写入 /etc/modules.d/tcp-bbr 和 /etc/sysctl.conf 持久化。' +
					'“开机自动修复”（bbr-autofix）在下次固件升级导致内核变化后，联网时自动重新安装匹配模块并恢复 BBR。'),
				E('div', { 'class': 'cbi-section-descr' }, [
					'最近记录：',
					lastNote
				])
			])
		]);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
