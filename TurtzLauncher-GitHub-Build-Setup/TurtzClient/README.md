# Turtz Client

The in-game Fabric mod powering Turtz Launcher's client features.

## Initial supported version
- Minecraft Java 1.21.1
- Fabric Loader 0.16+
- Fabric API
- Java 21+

## Features
- FPS and local clock HUD
- XYZ coordinates and compass direction
- W/A/S/D and jump keystrokes overlay
- Hold-to-zoom (C)
- Toggle sprint (V)
- HUD visibility (F6), coordinates (F7), and keystrokes (F8) toggles

Keybinds can be changed in Options → Controls → Turtz Client.

This is an initial version-specific client foundation. It does not yet provide Microsoft authentication, Ely.by in-game skin rendering, freecam, or server-side features. Movement and camera features are client-side and should only be used where server rules permit them.

## Build
Use Java 21 and Gradle 8.12: `gradle build`. The mod jar is written to `build/libs/`.
