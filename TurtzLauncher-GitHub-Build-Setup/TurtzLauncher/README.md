# Turtz Launcher — Windows source project

This is an early Electron desktop launcher foundation. It is **not yet a complete Minecraft launcher** and this archive is source code, not an `.exe`.

## What currently works
- Dark Turtz Launcher desktop interface.
- Live Minecraft Java version catalog from Mojang (releases, snapshots, old beta and old alpha).
- Version search and type filters.
- Local offline-profile labels (no Microsoft authentication).
- Saved instance workspace entries (metadata only).
- Local client-module settings UI.
- Modrinth project search for mods, resource packs, shaders and data packs.
- Automatic update support for packaged builds published through GitHub Releases.

## What is not implemented yet
- Downloading Minecraft game files, Java runtime provisioning and launching the game.
- Microsoft OAuth / Xbox / Minecraft entitlement authentication.
- Fabric / Forge / NeoForge / Quilt installer integrations.
- Installing mods, resource packs, shaders or data packs into instances.
- Worlds and servers import/export/management.
- An actual in-game Turtz client mod. The client page currently saves module settings only.
- Code signing.

Offline profile labels do not bypass authentication on online-mode servers. Freecam and similar features may violate server rules.

## Get a Windows `.exe` using GitHub Actions

You do not need to install Node.js or compile anything on your PC. GitHub's Windows runner will build the installer.

1. Create a **new empty GitHub repository** named `TurtzLauncher` (or any name you prefer). Do not initialize it with a README or license.
2. Extract this ZIP on your PC.
3. Upload the **contents** of the extracted folder to the root of your new GitHub repository, including the hidden `.github` folder. Commit the files to the `main` branch.
4. In GitHub, open the repository's **Actions** tab and make sure Actions are enabled.
5. Open the repository's **Releases** or **Tags** page and create/push a tag named `v0.1.0` pointing to the `main` branch commit. This starts the Windows build automatically.
6. Open **Actions**, select the running/finished **Build Turtz Launcher for Windows** workflow, and wait for it to finish.
7. Download `Turtz-Launcher-Windows-Installer` from the workflow run's **Artifacts** section. The `.exe` is also published in the GitHub Release.

The workflow checks that the tag version matches `package.json` and automatically configures the publisher to your repository. It uses GitHub's temporary `GITHUB_TOKEN`; you do not need to create or share a personal access token.

### Publishing later updates
Change the `version` in `package.json` (for example, `0.1.1`), commit and push the change, then create a matching tag such as `v0.1.1`. The Windows installer is built and published as a new GitHub Release. Installed builds can check GitHub Releases and download updates in the background.

## Run from source (optional)
Install Node.js LTS, open PowerShell in this folder, then run:

```powershell
npm install
npm start
```

## Technical notes
- Electron main process owns filesystem and network requests.
- `preload.js` exposes a narrow IPC bridge.
- Mojang version manifest: https://piston-meta.mojang.com/mc/game/version_manifest_v2.json
- Modrinth API: https://docs.modrinth.com/
