# Architecture

<!--
    SEO — KarenOS · Project reference: https://github.com/martialzinsou/KarenOs
    Author   : Martial Zinsou
    Role     : IT Director (DSI)
    Title    : Architecture
    Description : Technical architecture of KarenOS: local llama.cpp engine, OpenAI-compatible API, Swift / SwiftUI engineering, model and skills management.
    Keywords : karenos, architecture, swift, swiftui, llama.cpp, local engine, openai api, macos, dsi, it director, IT management, digital transformation, governance, AI infrastructure
    Language : en
-->


> 🇫🇷 French version: [Architecture](Architecture)

## Functional blocks

KarenOS is split into four zones that talk to each other locally:

```
┌─────────────────────────────────────────────────────────────┐
│                     SWIFTUI  INTERFACE                      │
│                                                             │
│  My Models       Store        Skills                 Chat   │
│  (library)   (search/dwl)   (instructions)      (stream)   │
└──────┬────────────────┬────────────────┬─────────────┬──────┘
       │                │                │             │
       └── ModelStores ├── ModelStore   │             │
                        └── SkillStore   │             │
                                         ▼             ▼
                        ┌────────────────────────────────────┐
                        │          ChatService              │
                        │  compiles the history            │
                        │  injects the active skill        │
                        └──────────────┬─────────────────────┘
                                       │ HTTP loopback, SSE streaming
                        ┌──────────────▼─────────────────────┐
                        │   llama-server (llama.cpp b8967)    │
                        │   child process (in bundle)         │
                        │   OpenAI-compatible API            │
                        └──────────────┬─────────────────────┘
                                       │ GGUF file
                        ┌──────────────▼─────────────────────┐
                        │   ~/Library/Application Support/   │
                        │   KarenOS/  (disk)                 │
                        └─────────────────────────────────────┘
```

## Detailed diagram

![Components and flows architecture](assets/architecture.png)

| Block | Precise role |
|---|---|
| **SwiftUI UI** | Interface state, lists, forms, live token display. |
| **ModelStore** | Registry of installed models (`models.json`): dedup, active version, files of a model. Reads the disk state at startup. |
| **StoreView + HuggingFaceClient** | Queries the Hugging Face API (search, details, gated filtering), resolves details on demand. |
| **DownloadManager** | Downloads `.gguf` files from the HF CDN `resolve/main`, exposes progress. Writes into `Models/`. |
| **SkillStore** | `skills.json`: skill list, active skill, assembled system prompt. |
| **ChatService** | Builds the message list, adds the system message, calls `llama-server`, parses the SSE stream. |
| **EngineManager** | Downloads/installs `llama-server` (pinned version), finds a free port, launches the subprocess, monitors `/health`. |

## Main data flows

**1. Downloading a model (Store)**
Store → Hugging Face (`api/models`) → list/details → click **Install** → fetch `resolve/main/<file>.gguf` → write into `Models/` → update `models.json`.

**2. Loading a model for chat**
`My Models` → press **Open** → EngineManager → starts `llama-server -m <file> --port <free> -c 8192` → waits for `/health = 200` → Chat tab active and ready.

**3. Sending a message**
ChatView → history + active skill injected at the top → `POST /v1/chat/completions` (`stream=true`) → reads the SSE events → tokens added one by one to the interface.

## The inference engine

| Setting | Value |
|---|---|
| Binary | llama.cpp **`b8967` rebuilt for macOS 11** (CMake, `GGML_NATIVE=OFF`, `GGML_ACCELERATE=ON`, `GGML_BLAS=Apple`, `GGML_METAL=OFF`) |
| Directory | The bundle's `Contents/Resources/Engine/` (7 dylibs alongside, all `minos 11.0`, rpaths `@executable_path` / `@loader_path`). `~/…/KarenOS/Engine/` only holds the downloaded fallback on macOS 12+ |
| Context | `-c 8192` |
| Slots | `-np 1`: a single conversational slot owning the whole window |
| Threads | `-t` / `-tb` = **physical cores** (`hw.physicalcpu`, capped at 8) — 4 on a quad-core i7 with 8 threads |
| Priority | `--prio 2` plus `Process.qualityOfService = .userInteractive` |
| Attention | `--flash-attn on` |
| Reasoning | `--reasoning off` (otherwise thinking models spend the whole token budget before answering) |
| KV cache | `-ctk q8_0 -ctv q8_0` (memory roughly divided by 2) |
| Memory | `--mlock` and `--no-mmap`: the model is fully read and locked in RAM |
| GPU | `-ngl all` only when `--list-devices` reports a device (x64 builds without Metal fall back to BLAS/Accelerate) |
| Decoding | `max_tokens = 512`, `temperature = 0.7` |
| Address | `127.0.0.1`, port allocated by the kernel (fallback 8391) |
| Readiness | `GET /health` every 0.8 s, up to 120 s |
| Shutdown | SIGTERM, 1.5 s grace, then SIGKILL (root view **and** a `willTerminateNotification` observer) |
| Security | Loopback interface only: the engine is never exposed on the network. |

## Engine optimization (measured)

The engine is launched by `EngineManager` with a flag set measured on the reference machine (Intel Haswell, DDR3 RAM) instead of a from-scratch rewrite of llama.cpp — the core is not rewritten because its optimized kernels (AVX2, BLAS) would be lost:

| Configuration | Model | Measured throughput |
|---|---|---|
| `b8967`, `-t 8`, no flash-attn (original reference) | SmolLM2-360M / GLM-4-9B | ~17 tok/s / ~0.35 tok/s |
| Hand-built `b10025`, `-t 4`, flash-attn, q8 KV, mlock | SmolLM2-360M / GLM-4-9B | ~24 tok/s / ~0.73 tok/s |
| **Current embedded engine** (`b8967` rebuilt portable, `-t 4`, flash-attn, KV q8, mlock, `--no-mmap`) | SmolLM2-360M **Q8_0** | **43.8 – 46.3 tok/s** |
| same | Gemma 4 E4B **Q4_K_M** (≈ 5 GB) | **4.9 – 5.1 tok/s** |

> Ranges measured on the reference machine (MacBookPro11,3, i7-4850HQ 4C/8T, 16 GB, macOS 13.7) through the app's smoke test; the last two lines come from the engine shipped in the bundle today, the historical lines from a hand-built binary. The **portable** build (`GGML_NATIVE=OFF`) turned out faster than `-march=native` on this machine: llamafile/sgemm's runtime dispatch beats a native recompile, and above all it avoids SIGILL on Macs without AVX2.

> `-t 4` (physical cores) beats `-t 8` (logical threads) on both models: HyperThreading threads contend for memory bandwidth. On 9B models, shrinking the KV cache (q8 + flash attention) also avoids memory pressure on 16 GB machines.

## Why this isolation?

The HTTP server only answers to the app's interface, while the app is open. No real shared server is started: as soon as you close the app, the child process is terminated (SIGTERM, then SIGKILL after 1.5 s) and the port released. That escalation exists because `llama-server` could announce its shutdown and still stay alive holding several GB of RAM.

> See also: [Inference of a message](Inference-EN), [Models and Store](Modeles-EN).