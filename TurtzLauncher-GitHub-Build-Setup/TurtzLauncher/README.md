# Turtz Launcher — Windows source project

Turtz Launcher is an early Windows Minecraft Java launcher built with Electron.

## Implemented in this branch

- Mojang Java version catalog (releases, snapshots, beta and alpha).
- Separate instance folders with isolated game files and saves.
- Offline username profiles and active-profile selection.
- Vanilla Minecraft launch/download integration through Minecraft Launcher Core.
- Modrinth search and one-click download of compatible mods, resource packs and shaders into the selected instance.
- Ely.by public skin lookup and preview by username.
- GitHub Releases auto-update support for packaged builds.

## Important limitations

- Offline profiles are not Microsoft/Minecraft accounts. They are for single-player or servers explicitly configured for offline mode; they cannot join online-mode servers.
- Microsoft account sign-in is not implemented.
- Fabric, Forge and NeoForge instance installation/launch are not yet implemented in this branch. Modrinth compatibility filtering is therefore limited to the selected instance's current loader value.
- Ely.by skin lookup/preview is implemented, but automatic in-game Ely.by skin rendering is not yet integrated. That requires a compatible skin-loader mod or Authlib integration in the Minecraft instance.
- The Built-in Client page currently saves module preferences only. The actual Lunar-style in-game HUD, zoom, keystrokes, CPS/FPS, coordinates, crosshair, freelook and other modules require a separate version-compatible Fabric/Forge client mod; they are not active in-game yet.
- Datapack installation and worlds/servers management are not yet implemented.
- Java runtime provisioning is not included; Minecraft requires a compatible Java runtime available to the launcher.
- This project is independent and is not affiliated with Mojang or Microsoft.

## Build a Windows installer

GitHub Actions builds the installer on a Windows runner.

1. Merge the launcher changes into `main`.
2. Open the repository's **Actions** tab and make sure Actions are enabled.
3. Push a version tag matching `package.json`, for example `v0.3.0`.
4. The workflow builds the Windows NSIS installer and publishes it, along with `latest.yml`, as a GitHub Release.
5. Download the installer from the repository's **Releases** page.

The workflow uses the built-in GitHub Actions token with `contents: write`. Do not create or share a personal access token.

## Automatic updates

Installed builds check GitHub Releases in the background. To publish an update, increment the `version` in `package.json`, commit the change, then push a matching tag such as `v0.3.1`. The release must contain the installer and `latest.yml` for electron-updater.

## Run from source

Install Node.js 20 or later, open PowerShell in this folder, then run:

```powershell
npm install
npm start
```

The first game launch downloads Minecraft files and requires an internet connection.
