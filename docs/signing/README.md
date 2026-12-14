# Yuno Launcher: SignPath preparation

Status: application submitted on 2026-12-15 through the official SignPath form, which confirmed receipt. SignPath review is pending; no certificate has been granted and all Yuno downloads remain unsigned. Last reviewed: 2026-12-15.

Yuno Launcher is a modified fork of [Modrinth/code](https://github.com/modrinth/code), based on commit `3a243aaa4a4508fca1514219b0d1ce40bb6dfd16`. The launcher and its modifications retain GPL-3.0-only licensing. Package-specific licenses and copyright notices remain applicable.

## Current blockers

1. Public source is published on the `yuno12-source` branch of https://github.com/Khoidinh123/yuno-launcher. GitHub CLI is authenticated as Khoidinh123 with repository write access.
2. `apps/app/resources/caconmod.zip` contains third-party components with licenses that are not established as OSI-approved. Sodium 0.6.13 declares `Polyform-Shield-1.0.0`; EntityCulling declares `tr7zw Protective License`; Flashback declares a license URL; BadOptimizations has no license value in its Fabric metadata. The absence of a license file inside a JAR alone does not establish whether redistribution is permitted. These components require a license/source review and must not be relabeled GPL by this project.
3. The new unsigned review workflow excludes the third-party collection and hides its install card. It uses a separate application identifier; it does not modify normal Yuno or game data. The public GitHub-hosted workflow passed: https://github.com/Khoidinh123/yuno-launcher/actions/runs/49368261503.
4. Shared upstream logo/wordmark components are now original Yuno replacements. Restricted `packages/assets/branding`, `.github/assets` and `.idea/icon.svg` are removed from the current published tree. Upstream notices are preserved. See ASSETS.md; the review frontend build passed after replacement.
5. The maintainer confirmed the right to publish the Cá Con logo with this open-source project. Its contributed artwork and Yuno replacement marks use GPL-3.0-only. Credits screenshots and the third-party collection are excluded from the review artifact.
6. `scripts/yuno/build-client-support.mjs` now downloads checksum-verified official build inputs, remaps Minecraft only for compilation, compiles the Java source, packages only Yuno classes/resources, and runs the mixin regression check. The workflow `.github/workflows/yuno-review.yml` builds the frontend/native launcher/installer on GitHub-hosted Windows. No Minecraft game JAR is included in the output. Local Java and frontend builds passed; public CI passed: https://github.com/Khoidinh123/yuno-launcher/actions/runs/49368261503.
7. The review build disables automatic upstream analytics, automatic Sentry uploads, Discord IPC activity and shared cosmetic publishing at build time. Its installer displays `INSTALL-NOTICE.txt` with the license and network disclosure. Optional account operations and requested content downloads still use the network. Final asset-license clearance and installer execution on a clean Windows machine are pending.
8. GitHub security settings now show an authenticator app configured for Khoidinh123, checked on 2026-12-15 after the maintainer enabled MFA. SignPath account MFA must be enabled when that account is created; manual signing approval remains required.
9. SignPath must assess the fork's reputation and upstream eligibility. Acceptance is not automatic, including for a new public fork.

## Prepared material

- [Code signing policy](CODE_SIGNING.md)
- [Privacy and network inventory](PRIVACY.md)
- [Application draft](APPLICATION.md)
- `bundled-mods.json`: generated metadata inventory; not a legal license compatibility determination.
- `../../scripts/yuno/audit-signpath-bundle.ps1`: read-only inspection of the current bundled collection; writes the inventory and deliberately fails the readiness gate until all licenses have an approved review.

## Publication procedure

1. Authenticate as Khoidinh123, or verify that the connected account has write permission to Khoidinh123/yuno-launcher. Never put credentials in the repository or chat.
2. Create a public fork of `modrinth/code`. Preserve upstream history, licenses, and attribution.
3. Publish only reviewed source, build configuration, and intended public assets. Exclude `tools/`, `target/`, `release/`, `.netlify/`, local `.env` files, caches, account databases, log files, and all private signing material. Do not use `git add .` in the current working directory.
4. Resolve the blockers above and run the Yuno unsigned review workflow. Publish an accurately labeled unsigned test release while signing is pending.
5. Provide the public repository, release, project description, actual privacy policy, signing roles, and maintainer contact through [SignPath's application](https://signpath.org/apply).
6. After approval, configure the SignPath GitHub integration. Upload the CI-built unsigned artifacts before submitting their artifact ID. Sign the launcher before constructing the installer; then sign the installer. Verify every returned Authenticode signature and package the signed launcher into the Portable archive.
7. Publish as signed only after verification. An application, a test certificate, or a self-signed certificate is not a trusted production signature.

## References

- https://signpath.org/terms
- https://signpath.org/apply
- https://docs.signpath.io/trusted-build-systems/github
- https://learn.microsoft.com/en-us/windows/apps/develop/smart-app-control/code-signing-for-smart-app-control



## Review build configuration

Set both `YUNO_PRIVACY_REVIEW=1` for Rust and `VITE_YUNO_PRIVACY_REVIEW=1` for the frontend. `prepare-review-build.mjs` changes only its build checkout: the application identifier is `CaconModrinthLauncher.SignPathReview`, the resource map excludes caconmod.zip, and the installer displays the privacy/license notice. The CI candidate is unsigned and must not be called a SignPath-signed release. Normal Yuno 12 downloads remain unchanged.
