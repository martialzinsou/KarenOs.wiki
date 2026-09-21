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
                        │   llama-server (llama.cpp b10025)   │
                        │   processus enfant, port libre     │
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
`Mes modèles` → appui sur **Ouvrir** → EngineManager → démarre `llama-server -m <fichier> --port <libre> -c 2048` → attente `/health = 200` → onglet Chat actif et prêt.

**3. Envoi d'un message**
ChatView → historique + compétence active injectée en tête → `POST /v1/chat/completions` (`stream=true`) → lecture des événements SSE → tokens ajoutés un à un à l'interface.

## Le moteur d'inférence

| Réglage | Valeur |
|---|---|
| Binaire | `llama-server` de llama.cpp, compilé localement (AVX2 + BLAS Apple), version **`b10025`** |
| Répertoire | `Engine/llama-b8967/` (le binaire d'origine `b8967` est conservé en `.sauv`) |
| Contexte | `-c 2048` |
| Threads | `-t = cœurs logiques / 2` (4 sur un i7 quadricœur 8 threads) |
| Attention | `--flash-attn on` |
| Cache KV | `-ctk q8_0 -ctv q8_0` (mémoire divisée par ~2) |
| Mémoire | `--mlock` (modèle maintenu en RAM) |
| Décodage | `max_tokens = 512`, `temperature = 0.7` |
| Adresse | `127.0.0.1`, port libre (entre 11000 et 16000) |
| Sécurité | Interface loopback uniquement : le moteur n'est jamais exposé sur le réseau. |

## Optimisation du moteur (mesures enregistrées)

Le moteur est lancé par `EngineManager` avec un jeu de flags mesuré sur la machine de référence (Intel Haswell, mémoire DDR3) plutôt qu'une réécriture du code llama.cpp — le cœur n'est pas réécrit car ses kernels optimisés (AVX2, BLAS) seraient perdus :

| Configuration | SmolLM2-360M | GLM-4-9B |
|---|---|---|
| Ancienne (`b8967`, `-t 8`, sans flash-attn) | ~17 tok/s | ~0,35 tok/s |
| Optimisée (`b10025`, `-t 4`, flash-attn, KV q8, mlock) | **~24 tok/s** | **~0,73 tok/s** |

> Le `-t 4` (cœurs physiques) bat `-t 8` (threads logiques) sur les deux modèles : les threads logiques HyperThreading se disputent la bande passante mémoire. Sur les 9B, réduire la mémoire du cache KV (q8 + flash attention) évite aussi la pression mémoire sur les machines à 16 Go.

## Pourquoi cet isolement ?

Le serveur HTTP ne répond qu'à l'interface de l'app, pendant que l'app est ouverte. Aucun vrai serveur partagé n'est démarré : dès que tu fermes l'app, le processus enfant est terminé et le port libéré.

> Voir aussi : [Inférence d'un message](Inference), [Modèles et Boutique](Modeles).