# Yuno Launcher

Yuno Launcher is a Cá Con community fork of [Modrinth App](https://github.com/modrinth/code), based on commit `3a243aaa4a4508fca1514219b0d1ce40bb6dfd16`. It is not an official Modrinth, Mojang, or Microsoft release.

The current local release is 0.24.2-cacon.12 (Yuno 12). This repository preparation does not mean that a public release has been published or that SignPath has accepted the project.

## Features

- Minecraft instance and content management with Cá Con branding.
- Local offline profiles and separate Cá Con community accounts/friends.
- A low-end graphics preset for Fabric 1.21.4.
- Launcher-managed Fabric 1.21.4 support for local skins, optional shared skins, and TAB badges.

Cá Con community authentication does not replace Microsoft authentication or establish ownership of a Minecraft license. Peer cosmetics require compatible clients and the community service.

## Source and licenses

The launcher and its changes retain GPL-3.0-only licensing. See [the app license](apps/app/LICENSE), [copying guidelines](COPYING.md), and each package's own license. Third-party mods, artwork, and upstream trademarks do not become GPL-licensed merely because they are included in this working tree.

The existing bundled mod collection is undergoing a source/license review and is not an approved SignPath signing candidate. Do not redistribute it as an all-OSI package.

## Build and signing status

The separate [unsigned Review build](https://github.com/Khoidinh123/yuno-launcher/actions/runs/49368261503) compiles all Yuno-authored components on GitHub-hosted Windows. [Review candidate downloads](https://github.com/Khoidinh123/yuno-launcher/releases/tag/yuno12-review.1) are experimental and unsigned. Existing Yuno 12 artifacts are unsigned. The Review build excludes the third-party mod collection and disables shared cosmetics and automatic analytics/crash uploads.

See [SignPath preparation and remaining blockers](docs/signing/README.md), [Code signing policy](docs/signing/CODE_SIGNING.md), and [Privacy and network inventory](docs/signing/PRIVACY.md).

No signing certificate has been granted. No endorsement by SignPath is claimed.

## Maintainer and community

Maintainer: [Khoidinh123](https://github.com/Khoidinh123)

Community: [Cá Con Discord](https://discord.gg/cacontaydu)

Upstream development context is preserved in [UPSTREAM-README.md](docs/signing/UPSTREAM-README.md). Upstream and package copyright notices remain in their original files.
