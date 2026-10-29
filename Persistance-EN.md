# Persistence

<!--
    SEO — KarenOS · Project reference: https://github.com/martialzinsou/KarenOs
    Author   : Martial Zinsou
    Role     : IT Director (DSI)
    Title    : Persistence
    Description : Where KarenOS stores its data: models, conversations, agents and skills on your Mac (Application Support folder).
    Keywords : karenos, persistence, data, application support, backup, json, macos, dsi, it director, IT management, digital transformation, governance, AI infrastructure
    Language : en
-->


> 🇫🇷 French version: [Persistance](Persistance)

## Root location

All data is stored in the app's standard support folder:

```
~/Library/Application Support/KarenOS/
├── Engine/                         ← downloaded fallback only (macOS 12+)
│   └── llama-b8967/
│       └── llama-server            ← engine copy outside the bundle
│
│   (the engine actually used lives in the app:
│    KarenOS.app/Contents/Resources/Engine/llama-server + 7 dylibs)
├── Models/
│   ├── Qwen2.5-1.5B-Instruct-Q4_K_M.gguf
│   ├── SmolLM2-360M-Instruct-Q4_K_M.gguf
│   └── …                           ← all installed models
├── models.json                     ← installed-model registry
├── skills.json                     ← skills + active skill
└── server.log                      ← llama-server engine logs
```

## Role of each file

| File / folder | Type | Content | Managed by |
|---|---|---|---|
| `Engine/` | Binary | Downloaded fallback of the `llama-server` engine (llama.cpp `b8967`), macOS 12+ only. The regular engine comes from the bundle (`Contents/Resources/Engine/`). | `EngineManager` |
| `Models/` | Binary | The downloaded `.gguf` files (one file per model). | `DownloadManager` |
| `models.json` | JSON | List of `LocalModel` (id, fileName, fileSize, quant, installedAt). | `ModelStore` |
| `skills.json` | JSON | List of `Skill` + `activeSkillID`. | `SkillStore` |
| `server.log` | Text | `llama-server` process output (diagnostics). | `EngineManager` |

## Example of `models.json`

```json
[
  {
    "id": "HuggingFaceTB/SmolLM2-360M-Instruct-GGUF",
    "fileName": "SmolLM2-360M-Instruct-Q4_K_M.gguf",
    "fileSize": 250830720,
    "quant": "q4_k_m",
    "installedAt": 739247681.25
  }
]
```

## Example of `skills.json`

```json
{
  "skills": [
    {
      "id": "2F51BB0B-9E32-4C64-8F9B-2A0C0D1B0A10",
      "name": "Code reviewer",
      "icon": "wrench.adjustable",
      "role": "Senior software engineer specialized in code review",
      "context": "The user submits Swift or other language code and wants it improved.",
      "obligation": "Provide each fix as complete code, explain each error in one sentence, and suggest a test.",
      "createdAt": 739247681.25
    }
  ],
  "activeSkillID": "2F51BB0B-9E32-4C64-8F9B-2A0C0D1B0A10"
}
```

## Persistence rules

- **Deduplication**: model-registry duplicates are merged on read (no ghost records).
- **Migration**: `instructions` (old name) → `context` automatically.
- **Atomicity**: registry writes go through the Swift `JSONEncoder`/`JSONDecoder`.
- **Weight**: only the `.gguf` file is « big »; the JSON files are light and reloaded at startup.

## Who owns the data?

100% local, in the support folder — never synced to iCloud, never uploaded. Only the app itself (and the embedded `llama-server` binary) touches these files. Deleting `KarenOS/` in Application Support completely resets the app (models to re-download, skills lost).

> See also: [Source code](Code-source-EN), [Build & launch](Construction-EN).