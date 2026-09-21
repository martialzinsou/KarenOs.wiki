# Models and Store

<!--
    SEO — KarenOS · Project reference: https://github.com/martialzinsou/KarenOs
    Author   : Martial Zinsou
    Role     : IT Director (DSI)
    Title    : Models and Store
    Description : Download and manage AI models (GGUF format) from the KarenOS Store: Qwen, GLM, SmolLM and Hugging Face compatibility.
    Keywords : karenos, models, store, gguf, hugging face, qwen, glm, smollm, download, local ai, dsi, it director, IT management, digital transformation, governance, AI infrastructure
    Language : en
-->


> 🇫🇷 French version: [Modèles et Boutique](Modeles)

## The Store

The Store is the entry point to discover and install GGUF models.

![Store: search and install](assets/2_boutique.png)

### Featured model selection

An « editorial » list is pinned at the top of the Store (models known to work locally / on CPU):

| Model | Offered sizes | Family |
|---|---|---|
| **Qwen2.5** | 0.5 B, 1.5 B, 3 B (Instruct, GGUF) | Generic |
| **SmolLM2** | 360 M, 1.7 B (Instruct, GGUF) | HuggingFaceTB |
| **Phi-3 mini** | 3.8 B (4k instruct, gguf) | Microsoft |
| … | `q4_k_m` files by default | — |

On an **Intel** machine (like many Macs), models in the 0.5–3 billion range stay responsive.

### Hugging Face search

- From 3 characters, the search queries `https://huggingface.co/api/models`.
- A **450 ms debounce** avoids sending a request on every keystroke.
- Results are **capped at 12 models** to stay responsive and not exhaust the API quota.
- Applied filter: `filter=gguf` (intended quantizations) + exclusion of **gated** models.

### Model details

Each model shows:

- the **description**,
- the **license**,
- the available **sizes** and **quantizations** (`q4_k_m`, `q8_0`…),
- the supported **context**,
- the number of **downloads**,
- the possible **gated** status.

Details are resolved **on demand** (only visible items cost a request).

### Default file choice

When a model doesn't specify which file to install, the app picks in this order:
`q4_k_m` → `q4_0` → `q4` → `q5_k_m` → `q3_k_m` → `q8_0` → otherwise the smallest available file.

## Downloading

![Download sequence](assets/telechargement.png)

| Step | Detail |
|---|---|
| Request | Click **Install** on the card or in the detail sheet. |
| File | The « default » `.gguf` file or the one specified in the detail sheet. |
| Download | From `https://huggingface.co/<id>/resolve/main/<file>` via the CDN (never the API). |
| Progress | 0 → 100% bar shown in the interface. |
| Storage | Written into `~/Library/Application Support/KarenOS/Models/`. |
| Registry | `LocalModel` record added to `models.json`. |
| Quotas | `URLSession` + `delegate` pipeline: network retries, progress, and errors (429 quota, offline) are captured. |

## Installed-model registry

`~/Library/Application Support/KarenOS/models.json` describes the models on disk:

| Field | Role |
|---|---|
| `id` | Hugging Face identifier (`Author/Model`). |
| `fileName` | Name of the downloaded `.gguf` file. |
| `fileSize` | File size on disk. |
| `quant` | Detected quantization (`q4_k_m`, `q8_0`…). |
| `installedAt` | Installation date. |

### Registry guarantees

- **Deduplication**: on read, duplicates of the same id are merged (old bug fixed: Qwen could be registered 3 times).
- **Single registration**: « Install » never installs twice an already-present model.
- Special **« SmolLM2-360M »** interface: after install, direct access to its card with an integrated store.

## Equivalent CLI examples (to understand)

What the app really does, transposable to the command line:

```bash
# Search
curl "https://huggingface.co/api/models?search=smollm&filter=gguf"

# Details and files
curl "https://huggingface.co/api/models/HuggingFaceTB/SmolLM2-360M-Instruct-GGUF/blobs?recursive=1"

# Downloading a file
curl -L -o SmolLM2-360M-Instruct-Q4_K_M.gguf \
  "https://huggingface.co/HuggingFaceTB/SmolLM2-360M-Instruct-GGUF/resolve/main/SmolLM2-360M-Instruct-Q4_K_M.gguf"

# Launching the engine manually (internal equivalent)
llama-server -m SmolLM2-360M-Instruct-Q4_K_M.gguf --host 127.0.0.1 --port 11000 -c 2048
```

> See also: [Persistence](Persistance-EN), [Troubleshooting](Depannage-EN).