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
8. **`ChatService` parses each event** and yields the text token by token (generator function / `yield`).
9. **Accumulated display**: each token is appended to the « assistant » block, on screen, live.

## Loading the model beforehand

Before talking, the engine must have loaded the model into memory:

![Engine loading sequence](assets/chargement.png)

| Step | Detail |
|---|---|
| `load(model)` | Called by the view when you open a model. |
| Engine installed? | Otherwise automatic download and install (`Engine/`). |
| Free port | Search for an unused port (`127.0.0.1`). |
| Launch | `llama-server -m <file .gguf> --port <N> -c 2048` |
| Wait for readiness | Polling of `GET /health` every 0.8 s, up to 120 s max. |
| Ready | The state changes to « Ready » and the Chat tab becomes usable. |

## Error handling

- **Engine missing / crash**: the message shows a `— (Error …)` label instead of the answer.
- **Unreadable skill**: the system prompt is simply omitted; the conversation stays usable.
- **Offline**: the Store shows an explicit message; the app keeps working with already-installed models.

## The instant response

Streaming is the only way an answer is displayed: no « waiting » screen without feedback. Each generated token is rendered immediately, giving a continuous typing effect.

> See also: [Architecture](Architecture-EN), [Skills](Competences-EN).