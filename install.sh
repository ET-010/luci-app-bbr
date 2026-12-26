#!/bin/sh
# luci-app-bbr (BBR 加速) local installer for iStoreOS / OpenWrt 25.12.
# Run as root from this bundle: sh install.sh

BASE_DIR=$(cd "$(dirname "$0")" && pwd)
FILES="$BASE_DIR/files"
STAMP=$(date +%Y%m%d-%H%M%S)
BACKUP="/root/bbr-plugin-backup-$STAMP"

mkdir -p "$BACKUP" /usr/share/luci/menu.d /usr/share/rpcd/acl.d /www/luci-static/resources/view/bbr /var/run/bbr-plugin /etc/modules.d

if [ -x /etc/init.d/bbr-autofix ]; then
	/etc/init.d/bbr-autofix stop 2>/dev/null || true
fi

for f in /usr/libexec/bbr-ctl /etc/init.d/bbr-autofix /usr/share/luci/menu.d/luci-app-bbr.json /usr/share/rpcd/acl.d/luci-app-bbr.json /www/luci-static/resources/view/bbr/status.js /etc/sysctl.conf /etc/sysupgrade.conf; do
	if [ -f "$f" ]; then
		cp -a "$f" "$BACKUP/$(echo "$f" | tr '/' '_')" 2>/dev/null || true
	fi
done
echo "[bbr-plugin] backup: $BACKUP"

cp "$FILES/usr/libexec/bbr-ctl" /usr/libexec/bbr-ctl
cp "$FILES/usr/share/luci/menu.d/luci-app-bbr.json" /usr/share/luci/menu.d/luci-app-bbr.json
cp "$FILES/usr/share/rpcd/acl.d/luci-app-bbr.json" /usr/share/rpcd/acl.d/luci-app-bbr.json
cp "$FILES/www/luci-static/resources/view/bbr/status.js" /www/luci-static/resources/view/bbr/status.js
cp "$FILES/etc/init.d/bbr-autofix" /etc/init.d/bbr-autofix
chmod 0755 /usr/libexec/bbr-ctl /etc/init.d/bbr-autofix
chmod 0644 /usr/share/luci/menu.d/luci-app-bbr.json /usr/share/rpcd/acl.d/luci-app-bbr.json /www/luci-static/resources/view/bbr/status.js

[ -f /etc/sysupgrade.conf ] || touch /etc/sysupgrade.conf
MARKER="# bbr-plugin (luci-app-bbr) preserve files"
if ! grep -qF "$MARKER" /etc/sysupgrade.conf 2>/dev/null; then
	cat >> /etc/sysupgrade.conf <<'EOF'

# bbr-plugin (luci-app-bbr) preserve files
/usr/libexec/bbr-ctl
/usr/share/luci/menu.d/luci-app-bbr.json
/usr/share/rpcd/acl.d/luci-app-bbr.json
/www/luci-static/resources/view/bbr/
/etc/init.d/bbr-autofix
/etc/rc.d/S99bbr-autofix
/etc/sysctl.conf
/etc/modules.d/tcp-bbr
EOF
fi

/etc/init.d/bbr-autofix enable 2>/dev/null || true

rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache 2>/dev/null || true
/etc/init.d/rpcd reload 2>/dev/null || true

RC=0
/usr/libexec/bbr-ctl repair || RC=$?
echo "[bbr-plugin] initial repair exit=$RC"
/usr/libexec/bbr-ctl status
echo "[bbr-plugin] installed. Open LuCI: System -> BBR 加速"
