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

- **macOS 13+** (the app and the engine run on Intel and Apple Silicon).
- **Xcode command line tools** installed (provides `swiftc`, `sips`, etc.).
  ```bash
  xcode-select --install
  ```
- **No full Xcode required**: the project compiles with plain `swiftc`.
- For the initial engine download: an **internet connection** (Hugging Face + GitHub for the llama.cpp binary). The app then works offline with installed models.

## Building the app

The single script, from the project root:

```bash
./Scripts/make-app.sh
```

What the script does:

1. **Compiles** all the Swift files in `Sources/KarenOS/`:
   ```bash
   swiftc -O -parse-as-library -emit-executable \
     Sources/KarenOS/*.swift \
     -o build/tmp_karenos \
     -framework AppKit -framework SwiftUI -framework UniformTypeIdentifiers
   ```
   (the frameworks differ slightly depending on the platform; the script detects them).
2. **Assembles** `build/KarenOS.app`:
   - `Contents/MacOS/KarenOS` (the produced binary),
   - `Contents/Resources/` (required files),
   - `Contents/Info.plist` (from `Packaging/Info.plist`).
3. **Signs** (ad-hoc if needed) so macOS accepts launching the app locally.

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
2. **Downloads the engine** `llama-server` (llama.cpp `b8967`, ~8 MB) into `Engine/llama-b8967/`.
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
ls -lh "$HOME/Library/Application Support/KarenOS/Engine/llama-b8967/llama-server"
```

Detected a problem? See [Troubleshooting](Depannage-EN).

## Project structure

```
KarenOs/
├── Sources/KarenOS/     ← all the Swift code
├── Scripts/make-app.sh  ← build + assembly
├── Packaging/Info.plist ← bundle properties
├── build/               ← output (ignored by git)
├── docs/                ← documentation
└── README.md
```

> See also: [Source code](Code-source-EN), [Troubleshooting](Depannage-EN).