# Source code

<!--
    SEO — KarenOS · Project reference: https://github.com/martialzinsou/KarenOs
    Author   : Martial Zinsou
    Role     : IT Director (DSI)
    Title    : Source code
    Description : Source code structure of KarenOS: GitHub repository, Sources folder organization, Swift files and build scripts.
    Keywords : karenos, source code, github, swift, swiftui, repository, dsi, it director, IT management, digital transformation, governance, AI infrastructure
    Language : en
-->


> 🇫🇷 French version: [Code source](Code-source)

## Repository overview

```
KarenOs/
├── Sources/
│   └── KarenOS/
│       ├── KarenOSApp.swift          ← entry point, tabs, environment
│       ├── ContentView.swift         ← tabs container
│       ├── ChatView.swift            ← chat UI + active skill
│       ├── ChatService.swift         ← history, SSE (URLSessionDataDelegate), local OpenAI call
│       ├── ModelStore.swift          ← registry of installed models
│       ├── LocalModel.swift          ← data model of an installed model
│       ├── StoreView.swift           ← Store (search, cards)
│       ├── StoreCard.swift           ← a model card in the Store
│       ├── StoreDetailSheet.swift    ← detail sheet (files, license, dialog)
│       ├── HuggingFaceClient.swift   ← Hugging Face API (search, details, CDN)
│       ├── DownloadManager.swift     ← download with progress
│       ├── StoreModel.swift          ← data model of a Store entry
│       ├── Skill.swift               ← Skill model + SkillStore
│       ├── SkillsView.swift          ← Skills tab (list, detail, editor)
│       ├── ModelListView.swift       ← « My Models » library
│       ├── EngineManager.swift       ← embedded engine: free port, launch, health, shutdown
│       ├── ResourceGovernor.swift    ← blocks sleep/App Nap during inference
│       ├── DesignSystem.swift        ← theme, fonts, cards, buttons, typing dots
│       ├── SupportViews.swift        ← « About » and « Help » sheets
│       ├── SnapshotHarness.swift     ← automatic screenshots (dev tool)
│       ├── SmokeHarness.swift        ← headless end-to-end test (dev tool)
│       ├── AppPaths.swift            ← paths to ~/Library/Application Support
│       └── ...
├── EngineCore/                       ← Swift engine on the llama.cpp C API (no server)
│   ├── LlamaEngine.swift             ← actor, preallocated buffers, sampler, rolling KV, UTF-8
│   ├── CLlama/                       ← llama.cpp b8967 headers + module.modulemap
│   └── EngineCLI/main.swift          ← smoke tests (streaming, cancellation, memory)
├── Scripts/
│   ├── make-app.sh                   ← compilation (macOS 11 target) + assembly
│   ├── build-engine-cli.sh           ← builds the EngineCore CLI against the embedded libllama
│   └── …                             ← other helper scripts (icon)
├── Packaging/
│   ├── Info.plist                    ← app properties (LSMinimumSystemVersion 11.0)
│   └── engine/                       ← llama-server rebuilt for macOS 11 + 7 dylibs
├── build/                            ← build output (ignored by git)
├── screenshots/                      ← screenshots for the README
├── docs/DOCUMENTATION.md             ← full documentation (Mermaid diagrams)
├── docs/BIG-SUR.md                   ← macOS 11 port recipe and constraints
└── README.md
```

## Responsibility map

| File | Key responsibility |
|---|---|
| `KarenOSApp.swift` | `@main`; builds the `SkillStore` and `AgentStore` as `environmentObject`; sets up the 4 tabs. |
| `Agent.swift` | `Agent`, `AgentTrigger` (manual/launch/interval), `AgentEndCondition` (iterations, duration, keyword), persisted `AgentStore`. |
| `AgentRunner.swift` | Mission loop: loads the agent's model, streaming iterations, pause/resume/stop, end conditions, restore previous model, log. |
| `AgentsView.swift` | **Agents** tab: list, card (mission, execution, log), editor (model, trigger, loop, end conditions). |
| `Multimodal.swift` | `ChatAttachment` (image/video/audio/file), selection panel, `SpeechInputController` (local dictation `SFSpeechRecognizer`). |
| `ContentView.swift` | The `TabView`: **My Models / Store / Agents / Skills**. |
| `ChatView.swift` | Input, send, streaming display; « Skill » menu; status badge; attachments and mic (multimodal). |
| `ChatService.swift` | Compiles history, inserts the system prompt, calls the engine, parses SSE events (`content` **and** `reasoning_content`), yields text; vision support (multi-part content). The reader is a macOS 11-compatible `URLSessionDataDelegate` (`SSEClient`) with immediate stream cancellation. |
| `ModelStore.swift` | Loads `models.json`, dedupes, resolves list/files, remembers installations. |
| `StoreView.swift` | Search (450 ms debounce), 12-result cap, cards, Store state handling. |
| `HuggingFaceClient.swift` | Per-model categories: `search`, `details`, `resolve` (CDN URL of a file). Detects gated models. |
| `DownloadManager.swift` | Download session with progress, clean resume/cancel, writes into `Models/`. |
| `EngineManager.swift` | Prefers the **embedded** engine (`Contents/Resources/Engine`), downloaded fallback on macOS 12+ only, backend detection through `--list-devices`, kernel-allocated free port, `launch` with the full-power profile, `/health` polling (max 120 s), SIGTERM → 1.5 s → SIGKILL shutdown (root view + `willTerminateNotification` observer). |
| `ResourceGovernor.swift` | Resource lock: no system or display sleep, App Nap disabled, user-critical activity asserted, counter for concurrent generations. |
| `DesignSystem.swift` | Visual foundations (colors, gradients, cards, buttons, typing indicator) and author credit. |
| `SupportViews.swift` | « About » (author, version, hardware) and « Help » sheets. |
| `SmokeHarness.swift` | `KARENOS_SMOKE_MODEL`-driven end-to-end test: loads a model, sends a prompt, writes a report (engine path, load time, TTFT, answer, verdict), then quits. Inactive without the environment variable. |
| `SnapshotHarness.swift` | Screenshots of the tabs and sheets (`KARENOS_SNAPSHOT_DIR`) for the repository images. |
| `Skill.swift` | Persistent encode/decode + `systemPrompt` (Role / Context / Outcomes). |
| `SkillsView.swift` | List, detail sheet (prompt preview), editor with example templates, activation. |

## Conventions

- **Strict Swift**: explicitly typed data models (`LocalModel`, `StoreModel`, `Skill`), no external dependencies (no CocoaPods / usable SPM — bare `swiftc` build).
- **No superfluous comments**: self-explanatory code.
- **Uniform headers**: `//  KarenOS` + `//  By Martial Zinsou` on every source.
- **SwiftUI UI**: `TabView`, `List`, `Sheet`, `Menu`, `AsyncImage`, `Task {}` / `@State` / `@EnvironmentObject`.

## Example: the streaming core (ChatService)

```swift
// (pseudo-structure)
func streamReply(messages: [String], baseURL: URL) -> AsyncThrowingStream<String, Error> {
    AsyncThrowingStream { continuation in
        // 1. build the /v1/chat/completions URL
        // 2. POST request { messages, stream: true, max_tokens: 512, temperature: 0.7 }
        // 3. for try await line in lines {
        //      parse SSE "data: {delta.content}" → continuation.yield(token)
        //    }
        // 4. "[DONE]" → continuation.finish()
    }
}
```

## Compile and run

Shortcut: `Scripts/make-app.sh` then open `build/KarenOS.app`. See the [Build & launch](Construction-EN) page for the full details.

> See also: [Architecture](Architecture-EN), [Persistence](Persistance-EN).