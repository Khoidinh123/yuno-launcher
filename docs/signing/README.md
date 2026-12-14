# Yuno Launcher: SignPath preparation

Status: preparation only. No SignPath application has been submitted, no certificate has been granted, and Yuno 12 remains unsigned. Last reviewed: 2026-12-15.

Yuno Launcher is a modified fork of [Modrinth/code](https://github.com/modrinth/code), based on commit `3a243aaa4a4508fca1514219b0d1ce40bb6dfd16`. The launcher and its modifications retain GPL-3.0-only licensing. Package-specific licenses and copyright notices remain applicable.

## Current blockers

1. The maintainer's GitHub account is `Khoidinh123`, but the GitHub connector is still authenticated as khoidinh245205-lgtm. Authenticate as Khoidinh123 or grant that connected account write access to the intended repository. The connector does not expose fork creation; local browser access is unavailable. The public fork now exists at https://github.com/Khoidinh123/yuno-launcher; a Yuno release is still pending. Create a visible fork of the upstream project rather than uploading an unrelated repository with no provenance.
2. `apps/app/resources/caconmod.zip` contains third-party components with licenses that are not established as OSI-approved. Sodium 0.6.13 declares `Polyform-Shield-1.0.0`; EntityCulling declares `tr7zw Protective License`; Flashback declares a license URL; BadOptimizations has no license value in its Fabric metadata. The absence of a license file inside a JAR alone does not establish whether redistribution is permitted. These components require a license/source review and must not be relabeled GPL by this project.
3. The current signed-release candidate must exclude the bundled mod collection unless every included component meets SignPath's requirements. This requires a separate build configuration and corresponding UI behavior. It has not been implemented or tested yet. Existing Yuno 12 artifacts and users' installed mods have not been modified.
4. Upstream restricted branding assets remain in the monorepo. Review `COPYING.md` and package `COPYING.md` files, replace/remove restricted assets in the fork's published tree, and verify references still build. Yuno's existing runtime branding does not establish permission to publish every upstream asset.
5. Source and redistribution rights for bundled custom mods and credits artwork need to be documented. Public-source permission from the maintainer does not change third-party licenses.
6. A GitHub-hosted build must compile the exact submitted launcher and internal Fabric component from the public source. The current local packaging script depends on local compiler paths and a previously built internal JAR; uploading the existing EXE alone is insufficient.
7. The actual network behavior must be disclosed, with the privacy policy shown during installation and suitable opt-out controls, as required by SignPath. The privacy document here is an implementation inventory, not a claim that this installer requirement is already complete.
8. Enable MFA on the maintainer's GitHub and SignPath accounts, assign signing roles, and configure manual release approval. Account settings have not been checked.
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
4. Resolve the blockers above and run a GitHub-hosted build. Publish an accurately labeled unsigned test release while signing is pending.
5. Provide the public repository, release, project description, actual privacy policy, signing roles, and maintainer contact through [SignPath's application](https://signpath.org/apply).
6. After approval, configure the SignPath GitHub integration. Upload the CI-built unsigned artifacts before submitting their artifact ID. Sign the launcher before constructing the installer; then sign the installer. Verify every returned Authenticode signature and package the signed launcher into the Portable archive.
7. Publish as signed only after verification. An application, a test certificate, or a self-signed certificate is not a trusted production signature.

## References

- https://signpath.org/terms
- https://signpath.org/apply
- https://docs.signpath.io/trusted-build-systems/github
- https://learn.microsoft.com/en-us/windows/apps/develop/smart-app-control/code-signing-for-smart-app-control


