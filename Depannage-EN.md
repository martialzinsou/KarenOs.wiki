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

## "Model not found" or missing engine binary

The engine is **embedded in the bundle**, and that is the binary that runs:

```bash
ls -l build/KarenOS.app/Contents/Resources/Engine/llama-server
otool -l build/KarenOS.app/Contents/Resources/Engine/llama-server | grep -A2 LC_BUILD_VERSION | grep minos   # expects 11.0
```

`~/Library/Application Support/KarenOS/Engine/` only holds the downloaded fallback (macOS 12+). The path actually used appears in the smoke-test report, and the engine runs from its own folder (`currentDirectoryURL`) so its dylibs resolve.

If `llama-server` refuses to start with a symbol/version error: the embedded engine was replaced by an official archive built for macOS 13. Rebuild it (repo's `docs/BIG-SUR.md`) or re-run `Scripts/make-app.sh`. See [Big Sur compatibility](Compatibilite-Big-Sur-EN).

## The chat stays empty or shows « (Error …) »

1. The model must be **loaded** (« Ready » state).
2. Look at the engine log:
   ```bash
   tail -50 "$HOME/Library/Application Support/KarenOS/server.log"
   ```
3. If the process stopped (OOM, corrupted file), try again with another model.
4. On a very old machine, prefer **0.5–1.5 B** to stay responsive.
5. An empty answer after a long spinner usually means an interrupted call: `SSEClient` finishes its stream when the `URLSessionTask` is cancelled or the HTTP status is not 2xx (`ChatError.badStatus`), and the status code then appears in the message.

## The answer stops at "C'est" (thinking models)

**Symptom**: the spinner runs for a long time, then three characters stay on screen.

**Cause**: Gemma 4-style models stream their reasoning through `delta.reasoning_content`. Listening only to `delta.content` let the reasoning drain all 512 tokens before a single visible word.

**Fixed by**: `--reasoning off` at launch **and** reading `reasoning_content`/`reasoning` in `ChatService`, switching to `content` with a « Réponse : » separator. Check without the UI:

```bash
KARENOS_SMOKE_MODEL="unsloth/gemma-4-E4B-it-GGUF" KARENOS_SMOKE_OUT=/tmp/smoke.txt \
  build/KarenOS.app/Contents/MacOS/KarenOS
grep -E "réponse|RÉSULTAT" /tmp/smoke.txt   # "RÉSULTAT : OK" and a full sentence
```

## A `llama-server` stays in memory after quitting the app

**Symptom**: the app is closed, yet `pgrep -fl llama-server` shows a process holding several GB of RAM, and its log ends with "Received second interrupt, terminating immediately".

**Cause**: the server hangs inside its own graceful shutdown after a signal.

**Fixed by**: `EngineManager` sends SIGTERM, waits 1.5 s, then SIGKILL, and shutdown is also wired to `NSApplication.willTerminateNotification`. Check after a smoke test:

```bash
pgrep -fl llama-server   # no output = nothing orphaned
```

## The first response is slow

- That's normal: the model must first be **loaded into memory** (several seconds for large files).
- The following responses are faster thanks to the **context cache** (`-c 8192`).

## HF API usage frequency

KarenOS sends `api/models` requests: search + occasional details. `429` errors disappear with the debounce. If you regularly exceed the quotas, space your searches a few seconds apart.

## Resetting the app completely

Quit the app, then:

```bash
rm -rf "$HOME/Library/Application Support/KarenOS/"
```

At the next launch, everything is recreated (engine re-downloaded, models to reinstall).

## GitHub-side push/development

- The repository is pushed over **SSH** (`git@github.com:martialzinsou/KarenOs.git`) with an ed25519 key registered on the account; the wiki is a separate repository (`KarenOs.wiki.git`).
- Over HTTPS a password is no longer accepted: use a *fine-grained* token with `Contents: Read and write`.
- First clone:
  ```bash
  git clone git@github.com:martialzinsou/KarenOs.git
  git clone git@github.com:martialzinsou/KarenOs.wiki.git
  ```

## Full diagnostic log

| Ref | File | Content |
|---|---|---|
| Installed models | `models.json` | registry state |
| Skills | `skills.json` | skills state |
| Engine | `server.log` | `llama-server` output |

> If you're persistently stuck: attach these files (removing any personal data) to an issue on the [martialzinsou/KarenOs](https://github.com/martialzinsou/KarenOs/issues) repository.

> See also: [Build & launch](Construction-EN), [Limits & roadmap](Limites-EN).