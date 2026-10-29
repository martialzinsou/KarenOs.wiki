# macOS 11 (Big Sur) compatibility

<!--
    SEO — KarenOS · Project reference: https://github.com/martialzinsou/KarenOs
    Author   : Martial Zinsou
    Role     : IT Director (DSI)
    Title    : macOS 11 (Big Sur) compatibility
    Description : How KarenOS runs from macOS 11 onwards: the four blockers (SwiftUI APIs, Swift concurrency runtime, llama.cpp engine, code relocation), the substitutions used, the engine rebuild recipe and measured performance.
    Keywords : karenos, big sur, macos 11, swiftui, compatibility, deployment target, llama.cpp, concurrency, dsi, it director, IT management, governance, AI infrastructure
    Language : en
-->

> 🇫🇷 Version française : [Compatibilité macOS 11 (Big Sur)](Compatibilite-Big-Sur)

KarenOS runs on **macOS 11.0 (Big Sur) and later**. That was not a one-line setting: four independent blockers stood in the way, and each needed its own work.

## 1. The four blockers

| Blocker | Why it stops you | Chosen solution |
|---|---|---|
| **Recent SwiftUI APIs** | Half of the design-system components only exist from macOS 12 or 13. | Mechanical substitutions, listed below. |
| **Swift concurrency runtime** | `libswift_Concurrency.dylib` only ships with the OS from macOS 12, while the app uses `async/await` and `AsyncThrowingStream`. | The toolchain's dylib (the `swift-5.5` variant, `minos 10.9`) is copied into `Contents/Frameworks` and linked **weakly** through `@rpath`: on macOS 12+ the system copy wins. |
| **Official llama.cpp engine** | The `llama-b8967-bin-macos-x64` archive is built for macOS 13. | Rebuilt from sources with `CMAKE_OSX_DEPLOYMENT_TARGET=11.0`, embedded in the bundle. |
| **Binary relocation** | The produced dylibs carry absolute `install_name` and `rpath` values pointing at the build tree. | `install_name_tool`: `@executable_path` for the executable, `@loader_path` for the dylibs, then ad-hoc signing. |

## 2. API substitutions applied to the interface

| macOS 12/13 API | macOS 11 equivalent |
|---|---|
| `.foregroundStyle(...)` / `AnyShapeStyle` | `.foregroundColor(...)` and a `LinearGradient` of the same colour twice |
| `Color(nsColor:)` | `Color(NSColor.…)` |
| `.overlay { }` with `alignment:` | `.overlay(view, alignment:)` |
| `Grid` / `GridRow` | `VStack` + `HStack` with a fixed-width label column |
| `.task` / `.task(id:)` | `.onAppear { Task { … } }` and `.onChange(of:)` |
| `@Environment(\.dismiss)` | `@Environment(\.presentationMode).wrappedValue.dismiss()` |
| `Window(id:)` / `openWindow` | `.sheet(item:)` presenting sheets |
| `TimelineView` | `Timer.publish(...).autoconnect()` + `.onReceive` |
| `Button(role: .destructive)` | `Button("…")` with an explicit colour |
| `TextField(axis: .vertical)` / `.onSubmit` | single-line `TextField` + `.lineLimit(1)`, sending via button or `⌘↩` |
| `.textSelection(.enabled)` | not available (bubble text is not selectable) |
| `.menuIndicator(.hidden)` | not available |
| `.scrollContentBackground(.hidden)` | not available — backgrounds handled by containers |
| `.tint(...)` | `.accentColor(...)` |
| `URLSession.download(from:)` (12) | `downloadTask(with:)` + `withCheckedThrowingContinuation`, temporary file stabilised then moved |
| `URLSession.bytes(for:)` (12) | hand-written `URLSessionDataDelegate` (`SSEClient`) with a byte buffer and line-by-line splitting |

## 3. Engine rebuild

The engine embedded in `Packaging/engine/` comes from llama.cpp **b8967**, rebuilt like this:

```bash
git clone --depth 1 --branch b8967 https://github.com/ggml-org/llama.cpp.git
cd llama.cpp
cmake -B build-bigsur \
  -DCMAKE_OSX_ARCHITECTURES=x86_64 \
  -DCMAKE_OSX_DEPLOYMENT_TARGET=11.0 \
  -DGGML_METAL=OFF \
  -DGGML_ACCELERATE=ON \
  -DGGML_BLAS=ON -DGGML_BLAS_VENDOR=Apple \
  -DGGML_NATIVE=OFF
cmake --build build-bigsur --config Release -j 4 --target llama-server
```

Two decisions matter more than the rest:

- **`GGML_NATIVE=OFF`**: `-march=native` would bake AVX2/FMA instructions into the binary, which then dies with `SIGILL` on an older Mac lacking them. The **portable** build selects kernels at runtime (llamafile/sgemm) and turned out **faster** on the reference machine.
- **`GGML_METAL=OFF`**: llama.cpp's Metal backend does not support the Intel GPUs (Iris Pro, GeForce 700M series) of that generation, so **CPU + BLAS/Accelerate** remains the production path.

## 4. Checks to run after a build

```bash
# Deployment target of app and engine: both must report "minos 11.0"
otool -l build/KarenOS.app/Contents/MacOS/KarenOS | grep -A2 LC_BUILD_VERSION | grep minos
otool -l build/KarenOS.app/Contents/Resources/Engine/llama-server | grep -A2 LC_BUILD_VERSION | grep minos

# Concurrency runtime linked weakly and present in the bundle
otool -L build/KarenOS.app/Contents/MacOS/KarenOS | grep Concurrency
ls build/KarenOS.app/Contents/Frameworks/

# Relocation: no absolute build path may remain
otool -l build/KarenOS.app/Contents/Resources/Engine/llama-server | grep -A2 LC_RPATH
otool -L build/KarenOS.app/Contents/Resources/Engine/*.dylib | grep -v '@rpath\|/System\|/usr/lib'
codesign --verify --deep --strict build/KarenOS.app && echo "signature OK"
```

## 5. Measured performance

Reference machine: MacBookPro11,3 — Intel i7-4850HQ (4 cores / 8 threads, Haswell, AVX2 + FMA), 16 GB DDR3, embedded engine `minos 11.0`.

| Model | Throughput |
|---|---|
| SmolLM2-360M **Q8_0** | 43.8 – 46.3 tokens/s |
| Gemma 4 E4B **Q4_K_M** (≈ 5 GB) | 4.9 – 5.1 tokens/s |

Load time and time-to-first-token measured by the app's smoke test: SmolLM2 1.9 s load / 1.01 s TTFT; Gemma 4 E4B 8.6 s / 5.73 s. These are **ranges observed on that machine**, not guarantees: a newer Mac with more cores or more memory is considerably faster.

## 6. Accepted limits on macOS 11

- The app and the engine are **x86_64**: on Apple Silicon they run through Rosetta 2.
- About and Help are **sheets**, not free-standing windows.
- The chat input field is **single-line**.
- Bubble text is not selectable with the mouse.
- If the embedded engine is missing (a bundle rebuilt without `Packaging/engine/`), the app **refuses the download fallback on macOS 11** — the official archive requires macOS 13 — and shows an explicit message.

> See also: [Build & launch](Construction-EN), [Architecture](Architecture-EN), [Troubleshooting](Depannage-EN).
