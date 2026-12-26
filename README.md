# luci-app-bbr（BBR 加速）

给 **OpenWrt / iStoreOS** 用的 BBR 状态页与自动修复插件：检查 BBR 是否生效、一键安装/修复、重新验证，并在固件升级更换内核后开机自动恢复。

![BBR 页面预览](docs/bbr-page.png)

## 功能

- LuCI 菜单：**系统 → BBR 加速**
  - 显示系统/内核、当前算法、可用算法、默认队列规则、`tcp_bbr` 模块状态、`kmod-tcp-bbr` 包版本、持久化配置、开机自动修复状态和最近记录。
  - **一键安装 / 修复 BBR**：确保当前内核能提供 BBR（内核未内置时自动安装 `kmod-tcp-bbr`，兼容 `apk` / `opkg`）→ 加载模块 → 设置 `fq + bbr` → 写入 `/etc/sysctl.conf` 与 `/etc/modules.d/tcp-bbr` 持久化。
  - **重新验证**：校验 BBR 已生效且配置已持久化。
  - **刷新状态**：重新读取当前状态。
- 开机自动修复服务：`/etc/init.d/bbr-autofix`（`S99bbr-autofix`）
  - 固件升级替换内核后，普通模块不再匹配新内核；服务在联网后自动尝试 `apk`/`opkg` 安装匹配的 `kmod-tcp-bbr`，加载并恢复 BBR。
  - 最多重试 3 次；日志位于 `/var/run/bbr-plugin/last.log`。
- 命令行工具：`/usr/libexec/bbr-ctl`
  - `bbr-ctl status`：输出 JSON 状态（LuCI 页面使用）
  - `bbr-ctl verify`：校验并返回退出码 `0/1`
  - `bbr-ctl repair`：一键安装/修复
  - `bbr-ctl auto`：开机自动修复入口

## 兼容性

- 系统：iStoreOS 25.12+ / OpenWrt 21.02 及以上（LuCI 使用 JS 视图）。
- 包管理器：`apk`（OpenWrt 25.12+ / iStoreOS 25.12+）与 `opkg`（OpenWrt 24.10 及更早版本）。
- 内核：支持 BBR 的方式二选一：
  - 内核已内置 BBR（无需安装模块）；
  - 软件源提供当前内核对应的 `kmod-tcp-bbr`。
- 插件本身是脚本 + LuCI 前端，与 CPU 架构无关。

## 安装

### 原生 APK（推荐，iStoreOS / OpenWrt 25.12+）

从 [Release v1.1.0](https://github.com/ET-010/luci-app-bbr/releases/tag/v1.1.0) 下载 `luci-app-bbr-1.1.0-r1.apk` 和 `luci-app-bbr.pem`，在路由器上执行：

```sh
# 1) 导入发布公钥（只需一次）
wget -O /etc/apk/keys/luci-app-bbr.pem \
  https://github.com/ET-010/luci-app-bbr/releases/download/v1.1.0/luci-app-bbr.pem

# 2) 下载并安装 APK（依赖 luci-base、rpcd、rpcd-mod-file 由 apk 自动解析）
wget -O /tmp/luci-app-bbr-1.1.0-r1.apk \
  https://github.com/ET-010/luci-app-bbr/releases/download/v1.1.0/luci-app-bbr-1.1.0-r1.apk
apk update
apk add /tmp/luci-app-bbr-1.1.0-r1.apk
```

- APK SHA256：`7048cb6e4ebb02a9a463adfeefce3868cffab68d880444a4f405b22e79b91826`
- 公钥 SHA256：`5611cc37824e58d48d8618b2cec8840bd4189539a257f400a46bf18340283856`
- 可手动校验签名：`apk --keys-dir /etc/apk/keys verify -v /tmp/luci-app-bbr-1.1.0-r1.apk`

卸载：`apk del luci-app-bbr`（移除插件，保留 BBR 模块与 sysctl 配置）。

### 脚本安装包（tar.gz，备用）

下载 Release 里的 `luci-app-bbr-1.1.0.tar.gz`，上传到路由器后执行：

```sh
cd /tmp
tar -xzf luci-app-bbr-1.1.0.tar.gz
cd luci-app-bbr
sh install.sh
```

安装完成后刷新 LuCI，在 **系统 → BBR 加速** 打开页面。如遇到菜单不可见，退出 LuCI 重新登录（rpcd 会重载 ACL）。

### 从源码目录安装

```sh
# 把整个 luci-app-bbr 目录传到路由器，例如 /tmp/luci-app-bbr
cd /tmp/luci-app-bbr
sh install.sh
```

`install.sh` 会：
1. 备份已有文件到 `/root/bbr-plugin-backup-<时间戳>/`；
2. 安装 `bbr-ctl`、`bbr-autofix`、菜单/ACL/JS 页面；
3. 把插件文件以及 `/etc/sysctl.conf`、`/etc/modules.d/tcp-bbr` 加入 `/etc/sysupgrade.conf` 保留列表；
4. 启用 `bbr-autofix`，清理 LuCI 缓存并重载 rpcd；
5. 执行一次 `bbr-ctl repair` 并打印状态。

## 使用

- 打开 **系统 → BBR 加速**。
- 点 **一键安装 / 修复 BBR**：自动处理模块、算法与持久化配置。
- 点 **重新验证**：确认 BBR 已生效且开机可恢复。
- 状态为 `✅ 已开启并持久化` 后无需其他操作。

命令行验证：

```sh
/usr/libexec/bbr-ctl verify; echo $?
sysctl net.ipv4.tcp_congestion_control net.ipv4.tcp_available_congestion_control net.core.default_qdisc
```

## 升级固件之后

- 插件文件已写入 `/etc/sysupgrade.conf`，正常保留设置的升级不会丢失。
- `bbr-autofix` 会在开机且网络可用后自动尝试安装匹配新内核的 `kmod-tcp-bbr` 并恢复 BBR。
- 如果升级后软件源尚未同步新内核的 kmods，自动修复会失败；等网络/软件源可用后，在页面点一次 **一键安装 / 修复 BBR** 即可。
- 彻底重刷/恢复出厂（不保留设置）后，需要重新运行 `install.sh` 安装插件。

## 卸载

- APK 安装：`apk del luci-app-bbr`
- 脚本安装：

```sh
cd /tmp/luci-app-bbr
sh uninstall.sh
```

卸载会移除插件页面、脚本与开机服务，**保留** BBR 的模块与 sysctl 配置（不撤销 BBR 开启状态）。

## 目录结构

```
luci-app-bbr/
├── install.sh
├── uninstall.sh
├── VERSION
├── README.md
├── LICENSE
├── docs/
│   └── bbr-page.png
├── packaging/
│   └── apk/
│       ├── README.md
│       ├── post-install.sh
│       ├── pre-deinstall.sh
│       └── luci-app-bbr.pem
└── files/
    ├── etc/init.d/bbr-autofix
    ├── usr/libexec/bbr-ctl
    ├── usr/share/luci/menu.d/luci-app-bbr.json
    ├── usr/share/rpcd/acl.d/luci-app-bbr.json
    └── www/luci-static/resources/view/bbr/status.js
```

## 发布新版本（维护者）

1. 更新 `VERSION` 与包版本号，并提交推送。
2. 按 [`packaging/apk/README.md`](packaging/apk/README.md) 构建并签名原生 APK（版本号格式 `x.y.z-r1`）。
3. 重新打包脚本安装包并上传到 GitHub Release：

```sh
tar -czf luci-app-bbr-1.1.0.tar.gz luci-app-bbr
sha256sum luci-app-bbr-1.1.0.tar.gz
```

发布资产：`luci-app-bbr-<版本>-r1.apk`、`luci-app-bbr.pem`、`luci-app-bbr-<版本>.tar.gz`，并在 Release 说明中附 SHA256。

## 已验证环境

- iStoreOS 25.12.7（2026122401），内核 6.12.122，x86_64，LuCI 26.356，`apk`。
- 原生 APK 的安装、卸载、重装，脚本安装/卸载，开机服务，页面按钮，一键修复均已实测；`opkg` 与“内核内置 BBR”分支已在后端做兼容实现，未在对应实机验证。

## License

MIT
