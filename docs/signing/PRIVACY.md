# Privacy and network inventory for the SignPath application

This policy distinguishes the existing Yuno 12 build from the new unsigned review build; neither is network-free. Last reviewed: 2026-12-15.

## Local data

The launcher stores Minecraft instances, mods, settings, logs, selected Minecraft account data, and local skin selections under its application data directory. The normal Yuno 12 identifier `CaconModrinthLauncher` is retained for compatibility. The separate review build uses `CaconModrinthLauncher.SignPathReview` and separate local data. An offline Minecraft account stores a chosen local name/profile; it does not itself authenticate a Microsoft account.

On Windows the Cá Con community session is encrypted with Windows DPAPI before storage. The launcher's community bearer token is not passed to Minecraft. The internal Fabric client receives a separate limited-lifetime badge/skin session and the selected local skin.

## Cá Con account service

The community service is https://cacontaydu-accounts.netlify.app, hosted using Netlify Functions and Netlify Blobs. Signing into this service is separate from signing into Minecraft.

Registration transmits the chosen community username and password over HTTPS. The backend stores a salted scrypt password record, not the plaintext password. It also stores account records, hashed sessions, device authorization requests, friend relationships, rate-limit counters, and presence records. Web sessions expire after seven days; launcher sessions may last up to thirty days. Sign-out revokes the applicable session.

The deployed account service and its own retention/access policy must be reviewed separately. Persistent user accounts and shared skin blobs do not currently have a documented automatic expiry; do not claim all stored data is deleted when presence expires.

## Shared skins and TAB badges

When a user signs into Cá Con and starts a compatible Fabric 1.21.4 instance, the launcher can submit the chosen Minecraft name and skin PNG/model to the Cá Con service. The internal client sends a server scope and names of players visible on that server to resolve other active Yuno users. Presence is refreshed periodically. The server scope is a fingerprint; do not describe it as making server identity anonymous.

Peer skin access is checked against active sessions on the same server scope. Presence expires without refresh. The cosmetic Minecraft name is not verified ownership of a paid Minecraft account and is not an authorization mechanism for a server. Local offline skins can work without the community service; visibility to other users requires that service.

Users can choose not to sign into Cá Con, sign out, or avoid the compatible internal client component by using an instance without that support. Shared TAB/skin publishing now requires the explicit sharing control in the Cá Con account page. It is off by default. Changing it applies to the next Minecraft launch; restart existing games to end their previously issued scoped ticket.

## Upstream and external services

Yuno retains upstream code that may contact Modrinth for browsing/downloading content, Mojang/Microsoft for the optional official Minecraft sign-in and downloads, and loader/mod distribution hosts. Removing public Modrinth branding or advertisements does not remove all upstream network requests.

Normal Yuno 12 initializes upstream analytics according to its telemetry setting and retains upstream error-reporting integration. The separate review build disables these automatic integrations at build time, as described below. Optional browsing, authentication and downloads remain available.

Minecraft itself and third-party mods can contact additional services under their respective policies. Their network behavior and licenses are not changed by signing Yuno.

## Contact and release requirement

The project contact is the maintainer's GitHub account [Khoidinh123](https://github.com/Khoidinh123) or the [Cá Con Discord](https://discord.gg/cacontaydu). Do not publish the maintainer's private application email by default.

Before production signing, verify the final installer on a clean Windows machine against this policy. The review build includes the notice during installation and disables automatic integrations at build time; this does not establish the behavior of normal Yuno 12 or any third-party mod.

## Unsigned review build

The build flags `YUNO_PRIVACY_REVIEW=1` and `VITE_YUNO_PRIVACY_REVIEW=1` disable automatic upstream analytics, Sentry initialization, Discord Rich Presence connection attempts by default; shared TAB/skin ticket creation requires explicit user opt-in. The new identifier uses separate local data and does not load the normal launcher community session. Local offline skins still work; shared cosmetics publish only after explicit opt-in and Cá Con sign-in. The bundled third-party mod collection and credits screenshots are excluded.

The installer displays the privacy and license notice before installation. Community login/friends remain optional user-requested features: do not sign into that service, or sign out, to avoid community account processing. Content browsing/downloads and optional Microsoft sign-in still contact the services listed above. The normal Yuno 12 release predates these review-only restrictions and is not being described as having them.

Guest TAB logo update (2026-12-15): compatible Fabric 1.21.4 launches now create a temporary badge-only session without a Ca Con login. TAB logos are enabled by default and can be disabled in the Ca Con account page without signing in; restart Minecraft after changing the setting. The service receives the chosen Minecraft name, hashed server scope and visible TAB names; no skin is uploaded or fetched with guest tickets, and guest tickets cannot access account/friend APIs. Tickets expire after 12 hours; presence expires after 65 seconds without refresh. Network metadata is used for rate limiting. This cosmetic signal is not proof of identity or unforgeable launcher attestation. This changes the previous review-only network restriction: installer-level disable controls and SignPath approval for the revised behavior have not been established. Shared skins remain separately opt-in and require Ca Con sign-in.

Relaunch/Discord update: the internal client retains a non-secret per-launch bootstrap, retries missing handoffs and renews expired guest TAB sessions while connected. Your own logo renders locally while enabled; peer logos still require live presence. Discord Rich Presence is restored according to the existing Discord activity setting, reconnects every 15 seconds when needed, and publishes the launcher/current-instance activity to the local Discord client as Ca Con Launcher. Automatic upstream analytics and crash uploads remain disabled in Review builds. This behavior is not yet approved by SignPath.

Yuno 14 starter pack: on first initialization the launcher automatically downloads the pinned, checksum-verified Ca Con Tay Du 1.0.0 .mrpack from the project GitHub release and creates a separate Minecraft 1.21.4 / Fabric 0.20.1 instance. The import then downloads game/loader files and 38 mod files from their declared hosts; two community mods and a resource pack are contained in the archive. Existing user instances are not modified. Installation progress, pause/cancel and retry use the normal install manager. A completed/canceled import is remembered and not automatically recreated, even if the user later removes the instance. This user-provided content is not represented as all-OSI or SignPath-approved; the previous signing review candidate did not include automatic starter pack installation.

Yuno 15 rendering budget: the desktop skin preview requests a low-power WebGL context, disables multisample antialiasing, caps pixel density at 1 and animation drawing at 30 FPS. It stops scheduled preview frames when the launcher is unfocused/hidden or the preview is outside the visible viewport. Blur effects and forced compositor hints are removed; CSS animations pause in the background. This changes presentation only, not Minecraft graphics settings. Actual GPU reduction depends on the machine and has not been benchmarked on the user's hardware.
