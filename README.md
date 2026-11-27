# XY Lab — Pokémon X/Y Randomizer

<p align="center">
  <img src="Assets/XYLab-icon-1024.png" width="128" alt="XY Lab icon">
</p>

<p align="center">
  <a href="https://github.com/moonleafmanga-svg/xy-lab/releases/latest"><img alt="Download" src="https://img.shields.io/github/v/release/moonleafmanga-svg/xy-lab?style=flat-square&label=download"></a>
  <img alt="Windows 10/11" src="https://img.shields.io/badge/Windows-10%2F11-0078D4?style=flat-square">
  <a href="LICENSE"><img alt="GPL-3.0" src="https://img.shields.io/badge/license-GPL--3.0-3DA639?style=flat-square"></a>
</p>

A focused Windows desktop front-end for the **Universal Pokémon Randomizer FVX** engine, built for
Pokémon X & Y. Point it at your own decrypted 3DS dump, tune the rules, and get a ready-to-copy
**LayeredFS** patch for Luma3DS or Citra.

> XY Lab ships no game code, ROMs or copyrighted Pokémon data. You need your own decrypted dump.

## Download

Download the latest **Windows x64** build from the
[Releases page](https://github.com/moonleafmanga-svg/xy-lab/releases/latest). Unzip it anywhere and
run `XYLab.exe`.

The release is self-contained: it includes the .NET runtime, the UPR-FVX engine and a Java runtime.
No installer or admin rights are required.

## What it does

- One-click **LayeredFS** output — no 1.7 GB rebuilt CXI required.
- Optional matching **game update** (`.cia`) support.
- Reproducible **seeds** and a written run log.
- Curated presets: **Balanced**, **Chaos**, **Type Themed**, **Nuzlocke**, **SoulLink**, **Minimal**.
- Simple mode for the settings that matter, plus an **All settings** view with every user-facing
  UPR-FVX option (183 fields), searchable and grouped.
- Import/export UPR `.rnqs` settings files, and save/load XY Lab presets.
- Detects the game name/code from the dump before you start.
- Custom XY Lab app icon and a focused, keyboard-friendly shell.
- Pinned engine (`UPR-FVX v1.6.3`) and a first-run download fallback if the bundled engine is missing.

## Quick start

1. Dump your own **decrypted** Pokémon X or Y as `.3ds`, `.cci`, `.cia`, `.cxi` or `.app`.
2. If your console/Citra has a game update installed, dump the matching update `.cia` as well.
3. Run `XYLab.exe`.
4. Choose the ROM, optionally the update, an output folder and a seed.
5. Pick a preset or fine-tune the settings.
6. Click **Randomize**.
7. Copy the generated **16-hex title folder** into `sd:/luma/titles/`.
8. In Luma3DS configuration, enable **Enable game patching**.
9. For Citra, add the same title folder as a LayeredFS mod.

The patch folder must match the game/update version installed on the console or emulator.

## SoulLink

The **SoulLink** preset is designed for two-player linked runs. Both players must use:

- the same decrypted dump and optional update,
- the same XY Lab version and settings,
- the **same fixed seed**.

The preset keeps encounters balanced and type-aware while using encounter-set distribution, so the
same area produces the same linked species on both machines. Copy the seed from the run result and
share it with your partner before they randomize.

## Requirements

- Windows 10/11 x64.
- Microsoft Edge **WebView2 Runtime** (preinstalled on most Windows 10/11 systems).
- The bundled `.NET` runtime (the release build is self-contained).
- A decrypted X/Y dump that you own.
- Roughly 4 GB of free RAM during randomization.

## Building from source

```powershell
.\tools\fetch_engine.ps1
.\tools\publish.ps1
```

`fetch_engine.ps1` pulls the pinned UPR-FVX release and verifies its SHA-256. `publish.ps1` creates
`dist\XYLab\` and `dist\XYLab-v1.0.1-win-x64.zip`.

For a plain developer build:

```powershell
dotnet build
```

The WPF shell lives at the repo root (`MainWindow.xaml`, `Services/`). The UI is plain HTML/CSS/JS in
`Web/` and is rendered by WebView2. Engine operations and settings serialization happen in C#.

### Bridge

The Java bridge lets the app use UPR-FVX's own `Settings` serializer instead of reimplementing its
versioned bit-packed format. `CliLauncher` also works around UPR-FVX 1.6.3's CLI refusing 3DS ROMs
with `EXTRA_MEMORY_NOT_AVAILABLE`. Both are compiled against the pinned engine:

```powershell
javac -cp engine\UPR-FVX.jar -d Bridge Bridge\UprBridge.java Bridge\CliLauncher.java
```

The compiled classes are checked in at `Bridge/app/UprBridge.class` and
`Bridge/app/CliLauncher.class`, so the app runs without a JDK. If you bump the UPR-FVX version,
recompile both and re-run `tools/build_schema.py` against a fresh `schema.tsv`.

## Project layout

```
.
├─ MainWindow.xaml(.cs)       WPF + WebView2 host
├─ Services/
│  ├─ EngineService.cs        engine detection, download, ROM inspection
│  └─ RandomizerService.cs    settings encode, CLI run, LayeredFS discovery, logging
├─ Web/
│  ├─ index.html              UI shell
│  ├─ styles.css              design system
│  ├─ app.js                  state, presets, settings rendering, host messaging
│  └─ schema.js               generated settings schema (183 fields)
├─ Bridge/
│  ├─ UprBridge.java          settings encode/decode/inspect bridge
│  └─ CliLauncher.java        fixes the 3DS extra-memory CLI flag
├─ tools/
│  ├─ fetch_engine.ps1        downloads and verifies the pinned engine
│  ├─ publish.ps1             builds the self-contained release zip
│  ├─ build_schema.py         regenerates Web/schema.js
│  └─ make_icon.ps1           generates the app icon
└─ engine/                    created by fetch_engine.ps1 (not committed)
```

## Notes and limits

- **Only use decrypted dumps.** Encrypted CIAs/CCIs cannot be read by UPR-FVX.
- Always randomize from a **clean** dump. Re-randomizing an already modified ROM stacks changes.
- X/Y has no built-in randomizer of its own; the app uses UPR-FVX's battle-tested engine under the hood.
- Some UPR options are game-specific. The Sun/Moon-only totem section is shown for completeness but is
  ignored for X/Y.
- UPR-FVX 1.6.3 can hang when **Evolutions → Random every level** is combined with evolution-copying
  randomizers such as BST changes. XY Lab blocks that combination before starting and asks you to use
  **Random** instead. The Chaos preset uses **Random** for this reason.
- The app is not affiliated with Nintendo, Game Freak, Creatures or The Pokémon Company.

## Credits and license

- **XY Lab** — GPL-3.0. See `LICENSE`.
- **Universal Pokémon Randomizer FVX** — GPL-3.0, by the UPR-FVX contributors.
  Source: https://github.com/upr-fvx/universal-pokemon-randomizer-fvx (tag `vFVX1.6.3`).
- **Microsoft.Web.WebView2**, **.NET**, and the OpenJDK runtime bundled with UPR-FVX retain their
  respective licenses. See `THIRD_PARTY_NOTICES.md`.
