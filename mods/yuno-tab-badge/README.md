# Yuno TAB Badge — Fabric 1.21.4

Client-only mod. Adds the Cá Con bitmap glyph after the original player-list display name without replacing server ranks, teams or formatting.

Yuno 8 loads its bundled component from .yuno/client-support.jar through a per-launch fabric.addMods JVM property, without adding a mod to the user-managed mods directory. The Fabric metadata marks it as a library. The launcher creates a scoped badge ticket for the selected Minecraft profile after the user signs in to the Cá Con account service. The mod reads .yuno/tab-badge.json once from the instance working directory, rejects old handoffs, and removes the file. The personal account session is never passed to Java.

Presence is scoped by the SHA-256 of the normalized multiplayer server address. A single background thread exchanges at most 256 TAB names with the badge service approximately every 20 seconds. Rendering only reads a cached set and never performs network I/O. Cached icons expire after 45 seconds on an outage; published presence expires after 65 seconds. Server address strings are not sent. Players must use the same address/alias to share the same scope. No server plugin is required; vanilla clients do not render these icons.

The scoped game ticket is valid up to 12 hours and only permits badge presence operations. It cannot read a community profile or modify friends. Presence is a client badge, not proof of ownership of a Minecraft name on an offline-mode server.

## Build

Use JDK 21. Supply a compile classpath containing Minecraft 1.21.4 intermediary client, Fabric Loader/Sponge Mixin, authlib and Minecraft runtime libraries. Compile all Java files in src with javac -proc:none --release 21 -encoding UTF-8 -cp <classpath> -d build/classes. Package build/classes plus resources into yuno-tab-badge-1.0.0.jar with jar --create. Mixins target intermediary names and require no remap step on a production Fabric client.

Sources and image are distributed with the Yuno Launcher source archive. License: GPL-3.0-only.

Yuno 7 migration removes only the exact original Yuno badge JAR by its known SHA-256 through the content-management API. Modified user files are preserved. The external-load property is scoped to one launch future, merges with existing fabric.addMods arguments, and is not saved into instance JVM settings.

## Clean build

Set JAVA21_HOME to JDK 21, then run `node scripts/yuno/build-client-support.mjs` from the repository root. Build-only Mojang and Fabric inputs are downloaded over HTTPS and checked against hashes. Only Yuno source classes and this component's resources are packaged; Minecraft binaries are not distributed.
