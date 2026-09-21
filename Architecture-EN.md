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
                        │   llama-server (llama.cpp b10025)   │
                        │   child process, free port         │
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
`My Models` → press **Open** → EngineManager → starts `llama-server -m <file> --port <free> -c 2048` → waits for `/health = 200` → Chat tab active and ready.

**3. Sending a message**
ChatView → history + active skill injected at the top → `POST /v1/chat/completions` (`stream=true`) → reads the SSE events → tokens added one by one to the interface.

## The inference engine

| Setting | Value |
|---|---|
| Binary | `llama-server` from llama.cpp, compiled locally (AVX2 + Apple BLAS), version **`b10025`** |
| Directory | `Engine/llama-b8967/` (the original `b8967` binary is kept as `.sauv`) |
| Context | `-c 2048` |
| Threads | `-t = logical cores / 2` (4 on a quad-core i7 with 8 threads) |
| Attention | `--flash-attn on` |
| KV cache | `-ctk q8_0 -ctv q8_0` (memory roughly divided by 2) |
| Memory | `--mlock` (model kept resident in RAM) |
| Decoding | `max_tokens = 512`, `temperature = 0.7` |
| Address | `127.0.0.1`, free port (between 11000 and 16000) |
| Security | Loopback interface only: the engine is never exposed on the network. |

## Engine optimization (measured)

The engine is launched by `EngineManager` with a flag set measured on the reference machine (Intel Haswell, DDR3 RAM) instead of a from-scratch rewrite of llama.cpp — the core is not rewritten because its optimized kernels (AVX2, BLAS) would be lost:

| Configuration | SmolLM2-360M | GLM-4-9B |
|---|---|---|
| Old (`b8967`, `-t 8`, no flash-attn) | ~17 tok/s | ~0.35 tok/s |
| Optimized (`b10025`, `-t 4`, flash-attn, q8 KV, mlock) | **~24 tok/s** | **~0.73 tok/s** |

> `-t 4` (physical cores) beats `-t 8` (logical threads) on both models: HyperThreading threads contend for memory bandwidth. On 9B models, shrinking the KV cache (q8 + flash attention) also avoids memory pressure on 16 GB machines.

## Why this isolation?

The HTTP server only answers to the app's interface, while the app is open. No real shared server is started: as soon as you close the app, the child process is terminated and the port released.

> See also: [Inference of a message](Inference-EN), [Models and Store](Modeles-EN).