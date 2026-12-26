# 构建原生 APK

本目录包含构建并签名 `luci-app-bbr` 原生 APK 所需的安装脚本与发布公钥：

- `post-install.sh`：`post-install` / `post-upgrade` 脚本（写入 sysupgrade 保留列表、启用自动修复、执行一次修复）。
- `pre-deinstall.sh`：`pre-deinstall` 脚本（停用自动修复、删除 rc.d 链接，保留 BBR 模块与 sysctl 配置）。
- `luci-app-bbr.pem`：发布签名公钥；安装 APK 前复制到路由器的 `/etc/apk/keys/`。

## 签名密钥

私钥只保存在维护者处（路由器 `/root/luci-app-bbr-signing.key` 与离线备份），**不要提交到仓库**。

首次生成（EC P-256）：

```sh
openssl ecparam -name prime256v1 -genkey -noout -out /root/luci-app-bbr-signing.key
chmod 600 /root/luci-app-bbr-signing.key
openssl ec -in /root/luci-app-bbr-signing.key -pubout -out /root/luci-app-bbr.pem
```

## 构建 APK

路由器上的 `apk` 3.0.5 不自带 `mkpkg`，需使用独立的 `apk.static`（apk-tools 3.0.15 或更新版本）：

```sh
# 示例：在路由器上下载并解出 apk.static
wget -O /root/apk-tools-static.apk \
  https://dl-cdn.alpinelinux.org/alpine/v3.23/main/x86_64/apk-tools-static-3.0.15-r0.apk
mkdir -p /root/apkstatic
cd /root/apkstatic && apk --allow-untrusted extract /root/apk-tools-static.apk
```

把仓库 `files/` 下的 `usr`、`etc`、`www` 复制到一个 data 目录，并保持权限：`usr/libexec/bbr-ctl`、`etc/init.d/bbr-autofix` 为 `0755`，其余文件为 `0644`，目录为 `0755`。然后在包含本 README 的目录执行（`<data>` 换为 data 目录的绝对路径，`<version>` 如 `1.1.0-r1`）：

```sh
A=/root/apkstatic/sbin/apk.static
$A mkpkg \
  --info "name:luci-app-bbr" \
  --info "version:<version>" \
  --info "description:LuCI plugin for BBR: status check, one-click install/repair and auto-fix after firmware upgrades" \
  --info "arch:noarch" \
  --info "license:MIT" \
  --info "origin:luci-app-bbr" \
  --info "url:https://github.com/ET-010/luci-app-bbr" \
  --info "maintainer:ET-010" \
  --info "depends:luci-base rpcd rpcd-mod-file" \
  --script "post-install:$PWD/post-install.sh" \
  --script "post-upgrade:$PWD/post-install.sh" \
  --script "pre-deinstall:$PWD/pre-deinstall.sh" \
  --files <data> \
  --output "luci-app-bbr-<version>.apk"

$A --allow-untrusted adbsign --sign-key /root/luci-app-bbr-signing.key \
  --reset-signatures "luci-app-bbr-<version>.apk"

# 用公钥验证签名（目录中只放公钥）
mkdir -p /root/bbr-keys && cp luci-app-bbr.pem /root/bbr-keys/
apk --keys-dir /root/bbr-keys verify -v "luci-app-bbr-<version>.apk"
```

## 安装与验证

```sh
cp luci-app-bbr.pem /etc/apk/keys/luci-app-bbr.pem
apk add /tmp/luci-app-bbr-<version>.apk
apk list -I luci-app-bbr
/usr/libexec/bbr-ctl verify
```

卸载会保留 BBR 模块与 `/etc/sysctl.conf` 中的 BBR 设置：`apk del luci-app-bbr`。
