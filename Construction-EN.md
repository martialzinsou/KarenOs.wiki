# Build & launch

<!--
    SEO — KarenOS · Project reference: https://github.com/martialzinsou/KarenOs
    Author   : Martial Zinsou
    Role     : IT Director (DSI)
    Title    : Build & launch
    Description : Build and launch KarenOS without Xcode: requirements, swiftc, make-app.sh script and release executable.
    Keywords : karenos, build, launch, compilation, swiftc, macos, release, dsi, it director, IT management, digital transformation, governance, AI infrastructure
    Language : en
-->


> 🇫🇷 French version: [Construction & lancement](Construction)

## Prerequisites

- **macOS 11+ (Big Sur)**. The app and the embedded engine are **x86_64** binaries: native on Intel, running through Rosetta 2 on Apple Silicon.
- **Xcode command line tools** installed (provides `swiftc`, `sips`, etc.).
  ```bash
  xcode-select --install
  ```
- **No full Xcode required**: the project compiles with plain `swiftc`.
- **No engine download is needed**: `llama-server` is **embedded in the bundle** (`Packaging/engine/`, copied to `Contents/Resources/Engine/`). Only **models** come from Hugging Face; afterwards the app works fully offline.

## Building the app

The single script, from the project root:

```bash
./Scripts/make-app.sh
```

What the script does:

1. **Compiles** all the Swift files in `Sources/KarenOS/`:
   ```bash
   swiftc -O -parse-as-library \
     -target x86_64-apple-macos11.0 \
     -sdk "$(xcrun --show-sdk-path)" \
     -Xlinker -rpath -Xlinker "@executable_path/../Frameworks" \
     Sources/KarenOS/*.swift -framework AppKit -framework SwiftUI ...
   ```
   The default target is **macOS 11.0**; `KARENOS_TARGET=arm64-apple-macos13.0 ./Scripts/make-app.sh` cross-builds for another platform. The `-rpath` points at `Contents/Frameworks`, where the script drops `libswift_Concurrency.dylib` (the concurrency runtime does not exist in macOS 11) and the binary links it **weakly**: on macOS 12+ the system copy is used instead.
2. **Assembles** `build/KarenOS.app`:
   - `Contents/MacOS/KarenOS` (the produced binary),
   - `Contents/Resources/` (icon, skill prompts),
   - `Contents/Resources/Engine/` (`llama-server` + its 7 dylibs, all `minos 11.0`, relocated to `@executable_path` / `@loader_path`),
   - `Contents/Frameworks/libswift_Concurrency.dylib`,
   - `Contents/Info.plist` (from `Packaging/Info.plist`, `LSMinimumSystemVersion = 11.0`).
3. **Signs** ad-hoc (`codesign --force --deep --sign -`) so macOS accepts launching the app locally.

## Launching the app

```bash
open build/KarenOS.app
```

Or:

```bash
build/KarenOS.app/Contents/MacOS/KarenOS
```

## First launch

On very first launch, the app:

1. Checks/creates the `~/Library/Application Support/KarenOS/` folder.
2. **Detects the embedded engine** (`Contents/Resources/Engine/llama-server`): that is the binary that gets launched, with no network access. The GitHub download is only a fallback, and only on macOS 12+ — on Big Sur the app shows an explicit message if the embedded engine is missing.
3. Cleans the temporary `build/` only when needed.

You can then go to the **Store** to install a model, and open it in **My Models**.

## Compiling in debug / fast mode

To iterate without assembling the app:

```bash
swiftc -O -parse-as-library Sources/KarenOS/*.swift \
  -framework AppKit -framework SwiftUI -o build/kar
./build/kar   # possibly a bundle-less version
```

## Checking the installed engine

```bash
# Binary actually used by the app (embedded engine)
ls -lh build/KarenOS.app/Contents/Resources/Engine/
# Deployment target of engine and app: both must report "minos 11.0"
otool -l build/KarenOS.app/Contents/Resources/Engine/llama-server | grep -A2 LC_BUILD_VERSION | grep minos
otool -l build/KarenOS.app/Contents/MacOS/KarenOS | grep -A2 LC_BUILD_VERSION | grep minos
# Library relocation
otool -l build/KarenOS.app/Contents/Resources/Engine/llama-server | grep -A2 LC_RPATH
```

Detected a problem? See [Troubleshooting](Depannage-EN).

## Project structure

```
KarenOs/
├── Sources/KarenOS/     ← all the app's Swift code
├── EngineCore/          ← Swift engine driving the llama.cpp C API + test CLI
├── Scripts/make-app.sh  ← build + assembly (macOS 11 target)
├── Scripts/build-engine-cli.sh ← builds the EngineCore CLI
├── Packaging/Info.plist ← bundle properties (LSMinimumSystemVersion 11.0)
├── Packaging/engine/    ← llama-server rebuilt for macOS 11 + dylibs (embedded)
├── build/               ← output (ignored by git)
├── docs/                ← DOCUMENTATION.md / _EN.md, BIG-SUR.md, WIKIPEDIA.md
└── README.md
```

## Verifying without clicking (development harnesses)

Two built-in tools, inert until their environment variables are set:

```bash
# 1. Real end-to-end run: loads a model through EngineManager, sends a prompt
#    through ChatService, writes a report, then quits.
KARENOS_SMOKE_MODEL="HuggingFaceTB/SmolLM2-360M-Instruct-GGUF" \
KARENOS_SMOKE_OUT=/tmp/karen_smoke.txt build/KarenOS.app/Contents/MacOS/KarenOS
cat /tmp/karen_smoke.txt      # engine path, load time, TTFT, answer, verdict
pgrep -fl llama-server        # must be empty: no orphaned engine

# 2. Screenshots of every tab plus the About / Help sheets.
KARENOS_SNAPSHOT_DIR=/tmp/karen_snap KARENOS_SNAPSHOT_MIN=1 \
  build/KarenOS.app/Contents/MacOS/KarenOS
```

> See also: [Big Sur compatibility](Compatibilite-Big-Sur-EN), [Source code](Code-source-EN), [Troubleshooting](Depannage-EN).