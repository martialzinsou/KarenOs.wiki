# Architecture

<!--
    SEO — KarenOS · Référence projet : https://github.com/martialzinsou/KarenOs
    Auteur   : Martial Zinsou
    Titre    : Architecture
    Description : Architecture technique de KarenOS : moteur llama.cpp en local, API compatible OpenAI, ingénierie Swift / SwiftUI, gestion des modèles et des compétences.
    Mots-clés : karenos, architecture, swift, swiftui, llama.cpp, moteur local, api openai, macos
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
                        │   llama-server (llama.cpp b8967)   │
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
| Binaire | `llama-server` de llama.cpp, version **épinglée `b8967`** |
| Répertoire | `Engine/llama-b8967/` |
| Contexte | `-c 2048` |
| Décodage | `max_tokens = 512`, `temperature = 0.7` |
| Adresse | `127.0.0.1`, port libre (entre 11000 et 16000) |
| Sécurité | Interface loopback uniquement : le moteur n'est jamais exposé sur le réseau. |

## Pourquoi cet isolement ?

Le serveur HTTP ne répond qu'à l'interface de l'app, pendant que l'app est ouverte. Aucun vrai serveur partagé n'est démarré : dès que tu fermes l'app, le processus enfant est terminé et le port libéré.

> Voir aussi : [Inférence d'un message](Inference), [Modèles et Boutique](Modeles).