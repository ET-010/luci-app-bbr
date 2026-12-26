#!/bin/sh
# Remove luci-app-bbr UI and helper files. The kernel module, /etc/modules.d/tcp-bbr
# and the sysctl BBR settings are intentionally left in place.

if [ -x /etc/init.d/bbr-autofix ]; then
	/etc/init.d/bbr-autofix disable 2>/dev/null || true
fi

rm -f /etc/init.d/bbr-autofix \
	/etc/rc.d/S99bbr-autofix /etc/rc.d/K10bbr-autofix \
	/usr/libexec/bbr-ctl \
	/usr/share/luci/menu.d/luci-app-bbr.json \
	/usr/share/rpcd/acl.d/luci-app-bbr.json
rm -rf /www/luci-static/resources/view/bbr
rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache 2>/dev/null || true
/etc/init.d/rpcd reload 2>/dev/null || true

echo "[bbr-plugin] uninstalled. BBR sysctl/module settings and /etc/sysupgrade.conf keep list were left in place."
