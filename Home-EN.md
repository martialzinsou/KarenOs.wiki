# KarenOS — Welcome

<!--
    SEO — KarenOS · Project reference: https://github.com/martialzinsou/KarenOs
    Author   : Martial Zinsou
    Role     : IT Director (DSI)
    Title    : KarenOS — Welcome
    Description : KarenOS turns your Mac into a 100% local generative-AI station: GGUF models from Hugging Face, streaming chat, autonomous agents and multimodal. Nothing leaves your machine.
    Keywords : karenos, welcome, local ai, macos, local chatbot, gguf, hugging face, llama.cpp, ai agents, multimodal, dsi, it director, IT management, digital transformation, governance, AI infrastructure
    Language : en
-->


**KarenOS** is a native macOS app that turns your Mac into a **100% local generative-AI station**: it downloads language models (GGUF format) from Hugging Face, installs them on your disk, and lets you **chat with them, in streaming, without a single byte leaving your machine**.

> 100% Swift / SwiftUI project, no external dependencies, no Xcode (`swiftc` build).
> **Author: Martial Zinsou**
>
> 🇫🇷 French version: [Home](Home)

---

## The concept in one minute

Generative AIs work with two ingredients: a **model** (billions of pre-trained parameters) and an **engine** able to run it. KarenOS manages both:

1. **It finds models** → a curated store of GGUF models + a Hugging Face search.
2. **It downloads them** → installation at a precise quantization (Q4_K_M by default) with a progress bar.
3. **It runs them** → the `llama-server` engine (llama.cpp) is downloaded automatically and launched as a local subprocess.
4. **It lets you chat** → streaming chat, like the online services, but on `127.0.0.1`.

On top of that, two layers make it a real **system**, not just a chat:

- **Skills**: reusable instructions (role, context, required outcomes) injected into any model;
- **Agents**: autonomous missions that run on their own on a chosen model.

| Point | Answer |
|---|---|
| **What does the app do?** | Downloads, installs, and runs GGUF models, then lets you chat locally in streaming. |
| **Inference engine** | `llama-server` (llama.cpp `b8967` rebuilt for macOS 11), **embedded in the bundle** (`Contents/Resources/Engine/`), launched as a subprocess. |
| **Local API** | OpenAI compatible: `POST /v1/chat/completions` on `127.0.0.1` (free port), SSE streaming. |
| **Privacy** | No misunderstanding possible: no input ever leaves your machine once a model is loaded. |
| **Target system** | macOS 11+ (Big Sur), x86_64 binary — native on Intel, via Rosetta 2 on Apple Silicon. |

![My Models: library and local chat](assets/1_modelles.png)

![Store: downloading GGUF models](assets/2_boutique.png)

![Skills: role, context and required outcomes](assets/3_competences.png)

![Agents: autonomous missions with trigger and end conditions](assets/4_agents.png)

---

## The four panes of the app

The interface is a `TabView` with **four panes**, each backed by a SwiftUI « Store » (single source of state, persisted).

| Pane | Role | Store |
|---|---|---|
| **My Models** | Library of installed models + local chat (auto-loaded on click). | `ModelStore` |
| **Store** | Curated GGUF models + Hugging Face search, install with progress. | `ModelStore` |
| **Agents** | Autonomous missions: mission, model, trigger, loop, end conditions. | `AgentStore` + `AgentRunner` |
| **Skills** | Structured instructions (role / context / outcomes) reusable on any model. | `SkillStore` |

## Philosophy: why « OS »?

The name **KarenOS** points to the idea of a **miniature operating system around AI**:

- **Tailored software units**: each pane is an independent, testable, replaceable module (swapping the engine, the model source, or the UI breaks nothing else).
- **Programmability**: **Skills** standardize how to steer the model; **Agents** introduce autonomous execution, like scripts or « daemons » running in the background.
- **Total control**: everything lives on your disk (models, engine, JSON registries). Nothing is hidden on a server.
- **Pedagogy**: a project that shows, piece by piece, how a local AI works end to end — from the keyboard to token generation.

## How a question becomes an answer

1. You type your message in `ChatView` (optionally with **attachments**).
2. The history is compiled; the **active skill**, if any, is prepended as a `system` message.
3. `ChatService` sends `POST /v1/chat/completions` to `127.0.0.1:<port>` with `stream=true`, `max_tokens=512`, `temperature=0.7`.
4. `llama-server` loads the model into memory (context `-c 8192`) and generates.
5. The answer arrives **token by token** (SSE) and displays live, the assistant bubble updating continuously.

> Full detail in [Inference of a message](Inference-EN).

## Multimodal: sending more than text

- **Attachments**: image, video, audio, or any file (paperclip → NSOpenPanel). Thumbnails before sending, shown in the bubble, right-click → reveal in Finder.
- **Voice dictation**: mic button → **local** speech recognition (Speech framework, on-device), live transcription inserted into the field.
- **Vision**: if a `*.mmproj` file accompanies the model, images are truly analyzed (OpenAI vision format, base64). Otherwise the image stays an attachment.

> Full detail in [Multimodal](Multimodal-EN).

## Autonomous agents

An agent combines six settings: **mission** (the system prompt), **model** consumed, **trigger** (manual / on launch / every X seconds), **infinite loop**, and **end conditions** (iteration count, maximum duration, success keyword).

At runtime, `AgentRunner` loads the agent's model (then **restores the previous model** when done), runs the mission in streaming while re-injecting the previous result, and logs every iteration.

> Full detail in [Autonomous agents](Agents-EN).

---

## The ecosystem: data and engine

| Component | Role |
|---|---|
| **SwiftUI interface** | The 4 tabs, the chat, the streaming display. |
| **Hugging Face** | Source of metadata (search, model cards) and `.gguf` files. |
| **Support folder** | `~/Library/Application Support/KarenOS/`: engine, models, JSON registries. |
| **`llama-server` engine** | Subprocess that loads the model into memory and exposes the OpenAI API on loopback. |

![KarenOS general architecture](assets/architecture.png)

The support folder contains:
- `Engine/` — holds the downloaded engine (macOS 12+ only); on macOS 11 the engine actually used lives in the bundle, `Contents/Resources/Engine/`;
- `Models/<author>__<name>/…gguf` — one subfolder per installed model;
- `models.json` — registry of installed models;
- `skills.json` and `agents.json` — skills and agents created by the user;
- `server.log` — inference-process log.

> File by file in [Persistence](Persistance-EN).

## Usage examples

- **Code review**: create a « Code reviewer » skill (role, context, outcomes), activate it, paste your code into the chat.
- **Silent watch**: a « summarizer » agent triggered **on launch**, that processes files dropped into a folder and stops on the `DONE` keyword.
- **Content generation**: an **infinite-loop** agent capped at 10 iterations and 30 min that iteratively improves a text.
- **Offline research**: search models in the Store, install a small Qwen 0.5 B, and chat without a connection.

## Inference-window philosophy

KarenOS fixes the context window at `8192` tokens. The reply is capped at `512` tokens per call, temperature at `0.7` — sensible defaults that reduce latency on small machines.

---

## Recommended journey

1. Launch the app: the **engine** is already there, embedded in the bundle (`Contents/Resources/Engine/`) — no download at all, even on macOS 11.
2. **Store** → install a small model (0.5 – 3 B recommended on Intel).
3. **My Models** → open the model, write a message, watch the **streaming**.
4. **Skills** → create « Translator » or « Code reviewer », activate it, chat again.
5. **Agents** → give a model a **mission** (e.g. « Fix this text », loop disabled, 3 max iterations).

## Wiki pages

| Page | Content |
|---|---|
| [Architecture](Architecture-EN) | The blocks, the detailed diagram, the flows between components. |
| [Inference of a message](Inference-EN) | The full cycle of an exchange: from the keyboard to streaming. |
| [Models and Store](Modeles-EN) | Search, HF details, download, installed-model registry. |
| [Autonomous agents](Agents-EN) | Autonomous missions: mission, model, trigger, loop, end conditions. |
| [Multimodal](Multimodal-EN) | Attachments (image, video, audio) and voice input. |
| [Skills](Competences-EN) | The Role / Context / Required-outcomes system. |
| [Persistence](Persistance-EN) | Files and structure of the support folder. |
| [Source code](Code-source-EN) | Swift file organization of the project. |
| [Build & launch](Construction-EN) | No-Xcode compilation, prerequisites, scripts. |
| [Big Sur compatibility](Compatibilite-Big-Sur-EN) | What makes the app and engine work from macOS 11: API substitutions, concurrency runtime, engine rebuild, measurements. |
| [Troubleshooting](Depannage-EN) | Frequent issues and fixes. |
| [Limits & roadmap](Limites-EN) | Current constraints and improvement ideas. |

---

_Customizable table of contents via the sidebar — see the main repository [martialzinsou/KarenOs](https://github.com/martialzinsou/KarenOs)._