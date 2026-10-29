# Architecture

<!--
    SEO — KarenOS · Référence projet : https://github.com/martialzinsou/KarenOs
    Auteur   : Martial Zinsou
    Fonction : Directeur des Systèmes d'Information (DSI / IT Director)
    Titre    : Architecture
    Description : Architecture technique de KarenOS : moteur llama.cpp en local, API compatible OpenAI, ingénierie Swift / SwiftUI, gestion des modèles et des compétences.
    Mots-clés : karenos, architecture, swift, swiftui, llama.cpp, moteur local, api openai, macos, dsi, directeur informatique, it director, gouvernance it, transformation digitale, infrastructure ia
    Langue   : fr
-->


## Les blocs fonctionnels

KarenOS est divisée en quatre zones qui dialoguent en local :

```
┌─────────────────────────────────────────────────────────────┐
│                     INTERFACE  SWIFTUI                      │
│                                                             │
│  Mes modèles      Boutique        Compétences        Chat   │
│  (bibliothèque)   (recherche/dwl) (consignes)     (stream)  │
└──────┬────────────────┬────────────────┬─────────────┬──────┘
       │                │                │             │
       └── ModèleStores ├── ModelStore   │             │
                        └── SkillStore   │             │
                                         ▼             ▼
                        ┌────────────────────────────────────┐
                        │          ChatService              │
                        │  compile l'historique             │
                        │  injecte la compétence active     │
                        └──────────────┬─────────────────────┘
                                       │ HTTP loopback, streaming SSE
                        ┌──────────────▼─────────────────────┐
                        │   llama-server (llama.cpp b8967)    │
                        │   processus enfant (bundle)         │
                        │   API compatible OpenAI            │
                        └──────────────┬─────────────────────┘
                                       │ fichier GGUF
                        ┌──────────────▼─────────────────────┐
                        │   ~/Library/Application Support/   │
                        │   KarenOS/  (disque)               │
                        └─────────────────────────────────────┘
```

## Schéma détaillé

![Architecture des composants et flux](assets/architecture.png)

| Bloc | Rôle précis |
|---|---|
| **UI SwiftUI** | État de l'interface, listes, formulaires, affichage des tokens en direct. |
| **ModelStore** | Registre des modèles installés (`models.json`) : dédup, version active, fichiers d'un modèle. Lit l'état disque au démarrage. |
| **StoreView + HuggingFaceClient** | Interroge l'API Hugging Face (recherche, détails, filtrage gated), résout les détails à la demande. |
| **DownloadManager** | Télécharge les `.gguf` depuis le CDN HF `resolve/main`, expose la progression. Écrit dans `Models/`. |
| **SkillStore** | `skills.json` : liste des compétences, compétence active, prompt système assemblé. |
| **ChatService** | Construit la liste de messages, ajoute le message système, appelle `llama-server`, parse le streaming SSE. |
| **EngineManager** | Télécharge/installe `llama-server` (version épinglée), trouve un port libre, lance le sous-processus, surveille `/health`. |

## Flux de données principaux

**1. Téléchargement d'un modèle (Boutique)**
Boutique → Hugging Face (`api/models`) → liste/détails → clic **Installer** → récupération `resolve/main/<file>.gguf` → écriture dans `Models/` → mise à jour de `models.json`.

**2. Chargement d'un modèle pour le chat**
`Mes modèles` → appui sur **Ouvrir** → EngineManager → démarre `llama-server -m <fichier> --port <libre> -c 8192` → attente `/health = 200` → onglet Chat actif et prêt.

**3. Envoi d'un message**
ChatView → historique + compétence active injectée en tête → `POST /v1/chat/completions` (`stream=true`) → lecture des événements SSE → tokens ajoutés un à un à l'interface.

## Le moteur d'inférence

| Réglage | Valeur |
|---|---|
| Binaire | `llama-server` llama.cpp **`b8967` recompilé pour macOS 11** (CMake, `GGML_NATIVE=OFF`, `GGML_ACCELERATE=ON`, `GGML_BLAS=Apple`, `GGML_METAL=OFF`) |
| Répertoire | `Contents/Resources/Engine/` du bundle (7 dylib à côté, `minos 11.0`, rpaths `@executable_path` / `@loader_path`). `~/…/KarenOS/Engine/` n'accueille que le repli téléchargé sur macOS 12+ |
| Contexte | `-c 8192` |
| Slots | `-np 1` : un seul slot conversationnel, toute la fenêtre lui est dédiée |
| Threads | `-t` / `-tb` = **cœurs physiques** (`hw.physicalcpu`, plafonné à 8) — 4 sur un i7 quadricœur 8 threads |
| Priorité | `--prio 2` + `Process.qualityOfService = .userInteractive` |
| Attention | `--flash-attn on` |
| Réflexion | `--reasoning off` (les modèles *thinking* sinon consomment tout le budget de tokens avant la réponse) |
| Cache KV | `-ctk q8_0 -ctv q8_0` (mémoire divisée par ~2) |
| Mémoire | `--mlock` et `--no-mmap` : modèle lu entièrement et verrouillé en RAM |
| GPU | `-ngl all` seulement si `--list-devices` expose un périphérique (sur les builds x64 sans Metal, seul BLAS/Accelerate répond) |
| Décodage | `max_tokens = 512`, `temperature = 0.7` |
| Adresse | `127.0.0.1`, port choisi par le noyau (repli 8391) |
| Disponibilité | `GET /health` toutes les 0,8 s, jusqu'à 120 s |
| Arrêt | SIGTERM, 1,5 s d'attente, puis SIGKILL (vue racine **et** observateur `willTerminateNotification`) |
| Sécurité | Interface loopback uniquement : le moteur n'est jamais exposé sur le réseau. |

## Optimisation du moteur (mesures enregistrées)

Le moteur est lancé par `EngineManager` avec un jeu de flags mesuré sur la machine de référence (Intel Haswell, mémoire DDR3) plutôt qu'une réécriture du code llama.cpp — le cœur n'est pas réécrit car ses kernels optimisés (AVX2, BLAS) seraient perdus :

| Configuration | Modèle | Débit mesuré |
|---|---|---|
| `b8967`, `-t 8`, sans flash-attn (référence d'origine) | SmolLM2-360M / GLM-4-9B | ~17 tok/s / ~0,35 tok/s |
| `b10025` compilé à la main, `-t 4`, flash-attn, KV q8, mlock | SmolLM2-360M / GLM-4-9B | ~24 tok/s / ~0,73 tok/s |
| **Moteur embarqué actuel** (`b8967` recompilé portable, `-t 4`, flash-attn, KV q8, mlock, `--no-mmap`) | SmolLM2-360M **Q8_0** | **43,8 – 46,3 tok/s** |
| idem | Gemma 4 E4B **Q4_K_M** (≈ 5 Go) | **4,9 – 5,1 tok/s** |

> Plages mesurées sur la machine de référence (MacBookPro11,3, i7-4850HQ 4C/8T, 16 Go, macOS 13.7) avec le smoke test de l'app ; les deux dernières lignes proviennent du moteur aujourd'hui distribué dans le bundle, les lignes historiques d'un binaire compilé à la main. Le build **portable** (`GGML_NATIVE=OFF`) s'est révélé plus rapide que le build `-march=native` sur cette machine : la recompilation par défaut de llamafile/sgemm fait mieux que `-march=native`, et elle évite surtout un SIGILL sur les Mac dépourvus d'AVX2.

> Le `-t 4` (cœurs physiques) bat `-t 8` (threads logiques) sur les deux modèles : les threads logiques HyperThreading se disputent la bande passante mémoire. Sur les 9B, réduire la mémoire du cache KV (q8 + flash attention) évite aussi la pression mémoire sur les machines à 16 Go.

## Pourquoi cet isolement ?

Le serveur HTTP ne répond qu'à l'interface de l'app, pendant que l'app est ouverte. Aucun vrai serveur partagé n'est démarré : dès que tu fermes l'app, le processus enfant est terminé (SIGTERM, puis SIGKILL au bout de 1,5 s) et le port libéré. Cette escalade est intervenue parce que `llama-server` pouvait annoncer son arrêt puis rester vivant avec plusieurs Go de RAM.

> Voir aussi : [Inférence d'un message](Inference), [Modèles et Boutique](Modeles).