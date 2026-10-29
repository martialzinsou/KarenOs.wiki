# Inference of a message

<!--
    SEO — KarenOS · Project reference: https://github.com/martialzinsou/KarenOs
    Author   : Martial Zinsou
    Role     : IT Director (DSI)
    Title    : Inference of a message
    Description : How KarenOS performs message inference: local OpenAI API, SSE streaming, temperature and max_tokens settings.
    Keywords : karenos, inference, streaming, sse, openai api, llama.cpp, temperature, tokens, dsi, it director, IT management, digital transformation, governance, AI infrastructure
    Language : en
-->


> 🇫🇷 French version: [Inférence d'un message](Inference)

## The full cycle

![Inference sequence of a message](assets/inference.png)

Step by step:

1. **Before sending** — if a skill is active in the chat, its system prompt is inserted at the **top** of the message history.
2. **The user types** and submits their message in `ChatView`.
3. **The UI updates the list**: the user message is appended, then an empty « assistant » block is created (it will be filled in as the response arrives).
4. **`ChatService.streamReply(history, baseURL)`** is called with:
   - the full history (previous system / user / assistant messages),
   - the engine's local URL.
5. **HTTP request sent**:
   ```
   POST http://127.0.0.1:<port>/v1/chat/completions
   {
     "model": "<model name>",
     "messages": [ ... ],
     "stream": true,
     "max_tokens": 512,
     "temperature": 0.7
   }
   ```
6. **The engine generates** token by token (tokenization and inference run on the machine's CPU).
7. **SSE streaming response** — the server sends events of the form:
   ```
   data: {"choices":[{"delta":{"content":"Bon"}}]}
   data: {"choices":[{"delta":{"content":"jour"}}]}
   ...
   data: [DONE]
   ```
   "Thinking" models (Gemma 4 and friends) stream their reasoning in a separate field:
   ```
   data: {"choices":[{"delta":{"reasoning_content":"The user is asking…"}}]}
   ```
8. **`ChatService` parses each event** and yields the text token by token (generator function / `yield`). The SSE reader is a hand-written `URLSessionDataDelegate` (`SSEClient`): `URLSession.bytes` requires macOS 12, so the parsing works line by line over a byte buffer and falls back to `reasoning_content` / `reasoning` while `content` is still empty.
9. **Accumulated display**: each token is appended to the « assistant » block, on screen, live. If reasoning was shown, a « Réponse : » separator is inserted at the first real content token.

## Loading the model beforehand

Before talking, the engine must have loaded the model into memory:

![Engine loading sequence](assets/chargement.png)

| Step | Detail |
|---|---|
| `load(model)` | Called by the view when you open a model. |
| Engine | The **embedded** `Contents/Resources/Engine/llama-server` (rebuilt for macOS 11); the GitHub download is only a fallback, on macOS 12+ only. |
| Backends | Detected through `--list-devices`: GPU offload (`-ngl all`) is requested only when a device is actually exposed. |
| Free port | Port chosen by the kernel (bind, then read it back), else 8391; listens on `127.0.0.1`. |
| Launch | `llama-server -m <file> --port <N> -c 8192 -np 1 -t <physical cores ≤ 8> -tb <same> --prio 2 --flash-attn on --reasoning off -ctk q8_0 -ctv q8_0 --mlock --no-mmap` |
| Logging | Engine output goes to `server.log`; the process runs from the engine folder so its dylibs resolve. |
| Wait for readiness | Polling of `GET /health` every 0.8 s, up to 120 s max. |
| Ready | The state changes to « Ready » and the Chat tab becomes usable. |

## During generation: the resource governor

`ResourceGovernor` takes over from prompt submission to the last rendered fragment: system and display sleep are blocked, App Nap is disabled for the process, macOS is told the activity is user-critical, and a counter covers simultaneous generations (chat + agent). The engine itself runs on all **physical** cores, at `--prio 2`, with the model locked in RAM. Hardware limits (GPU, Neural Engine) depend on the backends actually compiled into llama.cpp — that library decides what is genuinely usable.

## Error handling

- **Engine missing / crash**: the message shows a `— (Error …)` label instead of the answer.
- **Unreadable skill**: the system prompt is simply omitted; the conversation stays usable.
- **Offline**: the Store shows an explicit message; the app keeps working with already-installed models.

## The instant response

Streaming is the only way an answer is displayed: no « waiting » screen without feedback. Each generated token is rendered immediately, giving a continuous typing effect. Cancelling (the Stop button) cuts the stream: `SSEClient.cancel()` cancels the `URLSessionTask` and finishes the stream at once.

## Why the answer no longer stops at "C'est"

The symptom (spinner, then three characters) came from thinking models: their reasoning is streamed through `reasoning_content` and consumed all 512 tokens before any visible answer. Two complementary fixes:

1. `--reasoning off` when launching the engine: reasoning is no longer requested;
2. `ChatService` reads `reasoning_content`/`reasoning` and switches to `content` as soon as it arrives, which guarantees visible text even on a reasoning model.

The smoke-test harness (`SmokeHarness`) also refuses an `OK` verdict when the answer is empty, three characters long, or ends with « C'est ».

## Engine shutdown

`EngineManager` sends **SIGTERM**, waits **1.5 s**, then **SIGKILL**. Without that escalation, `llama-server` can hang in its own graceful shutdown ("Received second interrupt, terminating immediately") and keep several GB of RAM alive after the app quits. Shutdown is triggered both by the root view and by an `NSApplication.willTerminateNotification` observer registered inside `EngineManager` through a non-isolated PID relay, so the engine dies even when the UI is no longer alive.

> See also: [Architecture](Architecture-EN), [Skills](Competences-EN), [Big Sur compatibility](Compatibilite-Big-Sur-EN).