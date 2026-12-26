#!/bin/sh
# luci-app-bbr apk pre-deinstall script.
# The init script is disabled before apk removes the package files. BBR itself
# (sysctl values, tcp_bbr module, kmod-tcp-bbr) is intentionally left intact.
[ -n "${IPKG_INSTROOT:-}" ] && exit 0

if [ -x /etc/init.d/bbr-autofix ]; then
	/etc/init.d/bbr-autofix disable 2>/dev/null || true
fi
rm -f /etc/rc.d/S99bbr-autofix /etc/rc.d/K10bbr-autofix

rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache 2>/dev/null || true
[ -x /etc/init.d/rpcd ] && /etc/init.d/rpcd reload 2>/dev/null || true
exit 0
