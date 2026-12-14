# SignPath application — submitted 2026-12-15

Submitted through the official SignPath application form on 2026-12-15 with maintainer consent. The form confirmed: Form submitted — Thank you, we'll be in touch soon. This is a submission receipt, not acceptance or a signing certificate.

## Project

Name: Yuno Launcher

Maintainer: https://github.com/Khoidinh123

Repository: https://github.com/Khoidinh123/yuno-launcher (Yuno source published on branch yuno12-source)

Release/download URL: https://github.com/Khoidinh123/yuno-launcher/releases/tag/yuno12-review.1 (public unsigned review candidate)

Main license: GPL-3.0-only, preserving the upstream and individual package licenses

## Description

Yuno Launcher is a community-maintained Windows fork of Modrinth App. It manages Minecraft instances and content, provides Cá Con community sign-in and friends, offers an optional low-end graphics preset, and supports local/offline Minecraft profiles. A launcher-managed Fabric 1.21.4 component provides local skins and optional shared skins and TAB badges among active Yuno clients using the same server scope.

Community sign-in is independent of Microsoft/Minecraft sign-in. Offline profiles choose a local Minecraft name and must be disclosed as such; their identity is not proof of Microsoft account ownership. We request signing for the launcher and its installer, not for Minecraft game binaries or third-party mods.

The project is a modified upstream fork, based on commit `3a243aaa4a4508fca1514219b0d1ce40bb6dfd16`. We will preserve a visible fork relationship and upstream notices. The maintainer must supply real evidence of project activity and reputation; the public fork exists and the GitHub-hosted review build passed: https://github.com/Khoidinh123/yuno-launcher/actions/runs/49368261503. Independent reputation is not established.

## Packaging and provenance

The existing local Yuno 12 installer includes a third-party mod ZIP with non-OSI/unclear licenses. That installer is not being represented as an eligible all-OSS signing candidate. A separate unsigned review workflow now excludes that collection, builds the internal client component from public Java source, and displays a privacy/license notice. The maintainer confirmed publication rights for the Cá Con logo and reported GitHub MFA enabled. Upstream restricted marks are replaced in the current tree. Public CI passed: https://github.com/Khoidinh123/yuno-launcher/actions/runs/49368261503. SignPath account setup remains pending.

The internal Java support component is compiled from the repository source by the new review CI workflow. No opaque local executable or prebuilt project JAR should be substituted for that build. Signing secrets stay outside the public repository.

## Roles and privacy

Proposed committer/reviewer and signing approver: `Khoidinh123`.

MFA: GitHub security settings showed an authenticator app configured for Khoidinh123 on 2026-12-15. SignPath MFA will be configured when its account exists.

Code signing policy: [CODE_SIGNING.md](CODE_SIGNING.md)

Privacy inventory: [PRIVACY.md](PRIVACY.md). The review installer includes the notice, and automatic analytics/crash uploads/shared publishing are disabled by its build flags. Clean-machine installer execution remains unverified.

Private contact email: enter the maintainer-provided address directly in SignPath's form; intentionally omitted from public source.

