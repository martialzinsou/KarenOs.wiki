# Autonomous agents

<!--
    SEO — KarenOS · Project reference: https://github.com/martialzinsou/KarenOs
    Author   : Martial Zinsou
    Role     : IT Director (DSI)
    Title    : Autonomous agents
    Description : Autonomous AI agents in KarenOS: missions, loops, triggers, end conditions and launching software and commands on your Mac.
    Keywords : karenos, agents, autonomous ai, mission, automation, macos, launch software, commands, loop, dsi, it director, IT management, digital transformation, governance, AI infrastructure
    Language : en
-->


> 🇫🇷 French version: [Agents autonomes](Agents)

An **agent** is a mission that runs **on its own**: you describe the **mission**, choose the **model**, the **trigger**, a **loop**, and **end conditions**. KarenOS loads the model, runs the mission continuously, and restores the previous model when done.

![Agents tab](assets/4_agents.png)

## An agent's settings

| Setting | Role |
|---|---|
| **Name / icon** | Agent identifier (any SF Symbol icons). |
| **The mission** | The system prompt given to the agent: goal, method, deliverables, forbidden things. |
| **Model used** | The model the mission runs on. It is **loaded automatically**, even if another model is active in the chat. |
| **Trigger** | **Manual** (Run button), **on app launch**, or **every X seconds**. |
| **Infinite loop** | `Single` = one run. `Infinite` = the agent keeps restarting, with its own previous result as context. |
| **End conditions** | Stop after **N iterations**, after a **maximum duration** (minutes), or when the answer contains a **keyword** (e.g. `DONE`). |

## Execution flow

1. **Loading the agent's model** (if different from the active one).
2. **Call** `POST /v1/chat/completions` with the mission as the system prompt.
3. In a loop: the **previous result** is re-injected → « Continue your mission. Your latest result: … ».
4. The result is **logged** (iteration, timestamp, text).
5. **End-condition check** → iterate again or stop.
6. When done: **restore the previous model** (or stop the engine if no model was active).

## Triggers

- **Manual**: the agent only runs on the **Run the mission** button.
- **On launch**: at app startup, all ready « on launch » agents start automatically.
- **Every X seconds**: between two iterations, the agent waits the chosen period (5 s to 3600 s), useful to periodically watch a folder, a text, etc.

## End conditions

Three cumulative conditions (each can be toggled in the editor):

| Condition | Semantics |
|---|---|
| `maxIterations(n)` | Stop after n iterations (1 to 1000). |
| `maxDuration(min)` | Stop if total duration exceeds n minutes (1 to 1440). |
| `successKeyword("DONE")` | Stop as soon as the agent's answer contains the keyword (case-insensitive). |

## Runtime controls

- **Pause / Resume** — suspends and restarts the agent.
- **Stop** — ends the mission, restores the previous model.
- **Execution log** — each iteration, with a timestamp; « Clear log » button.

## One agent at a time

The engine loads a **single model**: only one mission can run at a time. Launching an agent while another runs is not possible until the first one finishes/is stopped.

## Persistence file

`~/Library/Application Support/KarenOS/agents.json`:

```json
{
  "agents": [
    {
      "id": "11111111-2222-3333-4444-555555555555",
      "name": "Code reviewer",
      "icon": "hammer",
      "mission": "Role: senior software engineer specialized in code review…",
      "modelID": "Qwen/Qwen2.5-0.5B-Instruct-GGUF",
      "trigger": {"kind": "manual"},
      "loopForever": false,
      "endConditions": [{"kind": "maxIterations", "value": 3}],
      "createdAt": 811610000.5
    }
  ]
}
```

`trigger.kind` is `manual`, `onLaunch`, or `interval` (with `seconds`). `endConditions` may contain `maxIterations`, `maxDuration` (value in minutes), and `successKeyword`.

## Agent ideas

- **Daily watch**: « On launch, summarize the information uploaded into a folder at each new version, every 60 s, stop once you've processed 5 files. »
- **Code reviewer**: manual, single run, keyword `OK`.
- **Content generator**: infinite loop, 10 max iterations, 30 min max, keyword `FIN`.

> See also: [Multimodal](Multimodal-EN), [Inference of a message](Inference-EN), [Limits & roadmap](Limites-EN).