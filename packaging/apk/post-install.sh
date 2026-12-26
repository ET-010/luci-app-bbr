#!/bin/sh
# luci-app-bbr apk post-install / post-upgrade script.
# Skip when the package is installed into an image build root.
[ -n "${IPKG_INSTROOT:-}" ] && exit 0

# Keep the plugin files and BBR settings across sysupgrade.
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

if [ -x /etc/init.d/bbr-autofix ]; then
	/etc/init.d/bbr-autofix enable 2>/dev/null || true
fi

# Apply BBR settings now. This is idempotent and installs kmod-tcp-bbr only
# when the current kernel does not provide BBR already.
if [ -x /usr/libexec/bbr-ctl ]; then
	/usr/libexec/bbr-ctl repair >/dev/null 2>&1 || true
fi

rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache 2>/dev/null || true
[ -x /etc/init.d/rpcd ] && /etc/init.d/rpcd reload 2>/dev/null || true
exit 0
