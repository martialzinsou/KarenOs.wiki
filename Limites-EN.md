# Limits & roadmap

<!--
    SEO — KarenOS · Project reference: https://github.com/martialzinsou/KarenOs
    Author   : Martial Zinsou
    Role     : IT Director (DSI)
    Title    : Limits & roadmap
    Description : Current limits and roadmap of KarenOS: text models, vision, memory and planned evolutions.
    Keywords : karenos, limits, roadmap, evolution, local ai, vision, memory, dsi, it director, IT management, digital transformation, governance, AI infrastructure
    Language : en
-->


> 🇫🇷 French version: [Limites & évolutions](Limites)

## Current limits

### On the agents side
- **One agent at a time**: the engine loads a single model; a mission can't run in parallel with the chat.
- Agents loop on the **previous result's context** (no external tools, no system actions): they are autonomous generators/reviewers.
- An agent whose model isn't installed stays **inactive** until the model is downloaded.

### On the multimodal side
- **Real vision is limited to vision models + `*.mmproj`**: the default text-only models don't understand image content.
- **Attached videos and audio** aren't analyzed by the model (no video/audio decoding on the engine side) — they remain message attachments.
- **Dictation** depends on macOS speech-recognition models (local when available).

### On the engine side
- **CPU/BLAS is the production path**: the embedded engine is compiled without a Metal backend because Metal does not cover the Intel GPUs (Iris Pro, GeForce 700M series) of the Big Sur generation, so the app runs on the processor through Apple's `Accelerate`/BLAS. Models above 3–4 billion parameters become slow, especially on Intel (Gemma 4 E4B ≈ 5 tok/s on a quad-core i7).
- **Fixed context**: `-c 8192` tokens. No context-length customization.
- **Fixed decoding**: `max_tokens = 512`, `temperature = 0.7`.
- **Single port**: only one engine at a time (one loaded model = one chat).
- **Single slot** (`-np 1`): the whole 8192-token window belongs to the current conversation.
- **Slow first load**: loading 3+ billion parameters takes several seconds (measured: 8.6 s for Gemma 4 E4B, 1.9 s for SmolLM2 360M on the reference machine).
- **x86_64 engine**: on Apple Silicon the embedded engine runs through Rosetta 2.
- **Reasoning disabled**: `--reasoning off`, so the token budget goes to the answer, which also means the model's internal explanation is not shown.

### On the app side (macOS 11)
- **About and Help are sheets**, not independent windows (macOS 11 has no `Window(id:)` or `openWindow`).
- **Single-line input field**: `TextField(axis:)` only exists from macOS 13; sending happens through the button or `⌘↩`.
- No mouse text selection inside chat bubbles (`textSelection` requires macOS 12).

### On the network side
- **Models** need internet; the **engine no longer does** (it ships inside the bundle).
- The Hugging Face API has **quotas** (hence the debounce and the result cap).
- **Gated** models are not accessible (treated as inaccessible by the filter).

### On the app side
- No persistent conversation history.
- No GPU/CPU choice.
- No multiple windows.
- No support for several simultaneous engines.

## Possible evolutions

### Short term
- [ ] **Temperature / max_tokens** settings in the interface.
- [ ] Quantization-file choice in the detail sheet before installing.
- [ ] **Generation speed** indicator (tokens/s).
- [ ] Conversation history (persistence + export).
- [ ] **Whisper** (transcription of audio files and mic recordings) to really process audio.
- [ ] Shareable **agent** presets (JSON export/import).

### Medium term
- [ ] Support for **multiple loaded models** (direct switch in the chat).
- [ ] Engine stop/restart without quitting the app.
- [ ] Richer progress bar (speed, remaining files).
- [ ] Signing and distribution (notarization) to release outside a local build.

### Bigger ideas
- [ ] Help for writing **more effective prompts** according to model size (small models prefer very short outcomes).
- [ ] Shared skill presets (JSON import/export).
- [ ] Local benchmarks between installed models.

## Skills: what you should know

Skills improve **the form** (structure, tone, output format) but not the model's **raw capabilities**: a 0.5 B model will stay limited on very complex tasks, while a 3 B one is clearly better. That's the right trade-off to keep in mind when comparing answers.

## Privacy — commitment

KarenOS never uploads: neither conversations, nor skills, nor model files. Only metadata requests (search/details) and downloads from Hugging Face leave the machine, and only when you browse the Store.

> See also: [Troubleshooting](Depannage-EN), [Skills](Competences-EN).