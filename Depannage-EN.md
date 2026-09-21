# Troubleshooting

<!--
    SEO — KarenOS · Project reference: https://github.com/martialzinsou/KarenOs
    Author   : Martial Zinsou
    Role     : IT Director (DSI)
    Title    : Troubleshooting
    Description : Fix KarenOS issues: failing engine, empty store, heavy models, permissions and common errors.
    Keywords : karenos, troubleshooting, errors, issues, fixes, faq, engine, dsi, it director, IT management, digital transformation, governance, AI infrastructure
    Language : en
-->


> 🇫🇷 French version: [Dépannage](Depannage)

## The Store returns no results (or fails)

**Symptoms**: empty search, « error », no model shown.

**Possible causes and solutions**

1. **Hugging Face quota exhausted (HTTP 429)** — the HF API is rate-limited. The search is now **debounced (450 ms)** and **capped at 12 results**: wait a few moments and retry.
2. **Offline / DNS** — check your connection; the Store shows the corresponding error message.
3. **Gated model** — restricted-access models are hidden by design (`gated` filter).

## The download hangs or fails

- The download goes through the **CDN** (`resolve/main`), not the API: quotas don't apply.
- Check the disk space in `~/Library/Application Support/KarenOS/Models/`.
- The app **never registers a model twice**: if the install already happened, check « My Models » first.

## « Model not found » or engine binary missing

```bash
ls -la "$HOME/Library/Application Support/KarenOS/Engine/llama-b8967/"
```

If missing, relaunch the app: the engine is downloaded and installed automatically on first launch (requires internet).

## The chat stays empty or shows « (Error …) »

1. The model must be **loaded** (« Ready » state).
2. Look at the engine log:
   ```bash
   tail -50 "$HOME/Library/Application Support/KarenOS/server.log"
   ```
3. If the process stopped (OOM, corrupted file), try again with another model.
4. On a very old machine, prefer **0.5–1.5 B** to stay responsive.

## The first response is slow

- That's normal: the model must first be **loaded into memory** (several seconds for large files).
- The following responses are faster thanks to the **context cache** (`-c 2048`).

## HF API usage frequency

KarenOS sends `api/models` requests: search + occasional details. `429` errors disappear with the debounce. If you regularly exceed the quotas, space your searches a few seconds apart.

## Resetting the app completely

Quit the app, then:

```bash
rm -rf "$HOME/Library/Application Support/KarenOS/"
```

At the next launch, everything is recreated (engine re-downloaded, models to reinstall).

## GitHub-side push/development

- **SSH is not used for this repository**: pushing is done over HTTPS (GitHub CLI `gh` token).
- First clone:
  ```bash
  git clone https://github.com/martialzinsou/KarenOs.git
  ```

## Full diagnostic log

| Ref | File | Content |
|---|---|---|
| Installed models | `models.json` | registry state |
| Skills | `skills.json` | skills state |
| Engine | `server.log` | `llama-server` output |

> If you're persistently stuck: attach these files (removing any personal data) to an issue on the [martialzinsou/KarenOs](https://github.com/martialzinsou/KarenOs/issues) repository.

> See also: [Build & launch](Construction-EN), [Limits & roadmap](Limites-EN).