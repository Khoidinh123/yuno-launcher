# Code signing policy

## Current status

Yuno Launcher has not been accepted by SignPath Foundation and does not currently have a publicly trusted code-signing certificate. Yuno 12 Setup and Portable downloads are unsigned. This document must not be presented as an endorsement by SignPath.

## Project and roles

Yuno Launcher is a GPL-3.0-only fork of Modrinth App, maintained by [Khoidinh123](https://github.com/Khoidinh123).

- Committer and reviewer: `Khoidinh123`.
- Proposed release signing approver: `Khoidinh123`.
- Changes from other contributors require maintainer review.
- GitHub security settings showed an authenticator app configured for Khoidinh123 on 2026-12-15. SignPath MFA must be configured when the account exists, before signing is activated.

## Proposed release policy

Only Yuno binaries built from the published, reviewed source on GitHub-hosted runners may be submitted. Each production request requires explicit maintainer approval. Signing configuration must identify the repository, release reference, exact build artifact, product name, and product version. Third-party binaries must not be signed as if they were Yuno-authored code.

Sign the launcher executable before embedding it in the installer; subsequently sign the installer. Verify the signatures before publishing and include the same signed executable in the Portable ZIP. Reject missing, invalid, unexpected, or test-only signatures. Do not replace verification failures with a successful release.

Keep tokens exclusively in the signing service or GitHub Actions secrets with the minimum permissions needed. Do not commit, export, or request private signing keys in chat. Do not run production signing from untrusted pull requests or self-hosted runners.

## Attribution after acceptance

Only after the project has actually been accepted and signing is active, add the required attribution on the project home and download pages:

> Free code signing provided by SignPath.io, certificate by SignPath Foundation

Link `SignPath.io` to https://about.signpath.io and `SignPath Foundation` to https://signpath.org. Keep the current status accurate when signing is paused or revoked.

## Privacy

See [Privacy and network inventory](PRIVACY.md). The separate review build disables automatic analytics, crash uploads, Discord activity and shared cosmetic publishing at build time, and displays its privacy/license notice during installation. Installer execution on a clean Windows machine remains to be verified.
