# Code source

<!--
    SEO — KarenOS · Référence projet : https://github.com/martialzinsou/KarenOs
    Auteur   : Martial Zinsou
    Fonction : Directeur des Systèmes d'Information (DSI / IT Director)
    Titre    : Code source
    Description : Structure du code source de KarenOS : dépôt GitHub, organisation du dossier Sources, fichiers Swift et scripts de compilation.
    Mots-clés : karenos, code source, github, swift, swiftui, dépôt, source, dsi, directeur informatique, it director, gouvernance it, transformation digitale, infrastructure ia
    Langue   : fr
-->


## Vue d'ensemble du dépôt

```
KarenOs/
├── Sources/
│   └── KarenOS/
│       ├── KarenOSApp.swift          ← point d'entrée, onglets, environnement
│       ├── ContentView.swift         ← conteneur des onglets
│       ├── ChatView.swift            ← interface de discussion + compétence active
│       ├── ChatService.swift         ← historique, SSE (URLSessionDataDelegate), appel OpenAI local
│       ├── ModelStore.swift          ← registre des modèles installés
│       ├── LocalModel.swift          ← modèle de données d'un modèle installé
│       ├── StoreView.swift           ← Boutique (recherche, cartes)
│       ├── StoreCard.swift           ← carte d'un modèle dans la Boutique
│       ├── StoreDetailSheet.swift    ← fiche détail (fichiers, licence, dialogue)
│       ├── HuggingFaceClient.swift   ← API Hugging Face (recherche, détails, CDN)
│       ├── DownloadManager.swift     ← téléchargement avec progression
│       ├── StoreModel.swift          ← modèle de données d'une entrée Boutique
│       ├── Skill.swift               ← modèle Skill + SkillStore
│       ├── SkillsView.swift          ← onglet Compétences (liste, détail, éditeur)
│       ├── ModelListView.swift       ← bibliothèque « Mes modèles »
│       ├── EngineManager.swift       ← moteur embarqué : port libre, lancement, health, arrêt
│       ├── ResourceGovernor.swift    ← veille/App Nap bloqués pendant l'inférence
│       ├── DesignSystem.swift        ← thème, polices, cartes, boutons, dots de frappe
│       ├── SupportViews.swift        ← feuilles « À propos » et « Aide »
│       ├── SnapshotHarness.swift     ← captures d'écran automatiques (outil de dev)
│       ├── SmokeHarness.swift        ← test bout-en-bout sans interface (outil de dev)
│       ├── AppPaths.swift            ← chemins vers ~/Library/Application Support
│       └── ...
├── EngineCore/                       ← moteur Swift sur l'API C de llama.cpp (sans serveur)
│   ├── LlamaEngine.swift             ← actor, buffers préalloués, sampler, KV roulant, UTF-8
│   ├── CLlama/                       ← en-têtes llama.cpp b8967 + module.modulemap
│   └── EngineCLI/main.swift          ← smoke tests (streaming, annulation, mémoire)
├── Scripts/
│   ├── make-app.sh                   ← compilation (cible macOS 11) + assemblage de l'app
│   ├── build-engine-cli.sh           ← construit le CLI EngineCore contre libllama embarqué
│   └── …                             ← autres scripts d'aide (icône)
├── Packaging/
│   ├── Info.plist                    ← propriétés de l'app (LSMinimumSystemVersion 11.0)
│   └── engine/                       ← llama-server recompilé pour macOS 11 + 7 dylib
├── build/                            ← résultat de la compilation (ignoré par git)
├── screenshots/                      ← captures d'écran pour le README
├── docs/DOCUMENTATION.md             ← documentation complète (schémas Mermaid)
├── docs/BIG-SUR.md                   ← recette et contraintes du portage macOS 11
└── README.md
```

## Carte des responsabilités

| Fichier | Responsabilité clé |
|---|---|
| `KarenOSApp.swift` | `@main` ; construit le `SkillStore` et l'`AgentStore` en `environmentObject` ; configure les 4 onglets. |
| `Agent.swift` | Modèles `Agent`, `AgentTrigger` (manuel/lancement/intervalle), `AgentEndCondition` (itérations, durée, mot-clé), `AgentStore` persisté. |
| `AgentRunner.swift` | Boucle de mission : chargement du modèle de l'agent, itérations en streaming, pause/reprise/arrêt, conditions de fin, restauration du modèle précédent, journal. |
| `AgentsView.swift` | Onglet **Agents** : liste, fiche (mission, exécution, journal), éditeur (modèle, déclencheur, boucle, conditions de fin). |
| `Multimodal.swift` | `ChatAttachment` (image/vidéo/audio/fichier), panneau de sélection, `SpeechInputController` (dictée locale `SFSpeechRecognizer`). |
| `ContentView.swift` | Le `TabView` : **Mes modèles / Boutique / Agents / Compétences**. |
| `ChatView.swift` | Saisie, envoi, affichage streaming ; menu « Compétence » ; badge de statut ; pièces jointes et micro (multimodal). |
| `ChatService.swift` | Compile l'historique, insère le prompt système, appelle le moteur, parse les événements SSE (`content` **et** `reasoning_content`), génère le texte ; support vision (contenu multi-part). Le lecteur est un `URLSessionDataDelegate` (`SSEClient`) compatible macOS 11, avec annulation immédiate du flux. |
| `ModelStore.swift` | Charge `models.json`, déduplique, résout la liste/fichiers, mémorise l'installation. |
| `StoreView.swift` | Recherche (débounce 450 ms), 12 résultats max, cartes, gestion d'état de la Boutique. |
| `HuggingFaceClient.swift` | Catégorié par modèle : `search`, `details`, `resolve` (URL CDN d'un fichier). Détecte les modèles gated. |
| `DownloadManager.swift` | Session de téléchargement avec progrès, reprend/annule proprement, écrit dans `Models/`. |
| `EngineManager.swift` | Préférence pour le moteur **embarqué** (`Contents/Resources/Engine`), repli téléchargé sur macOS 12+ seulement, détection des backends par `--list-devices`, port libre choisi par le noyau, `launch` avec le profil pleine puissance, poll `/health` (max 120 s), arrêt SIGTERM → 1,5 s → SIGKILL (vue racine + observateur `willTerminateNotification`). |
| `ResourceGovernor.swift` | Verrou de ressources : ni veille système ni veille d'écran, App Nap désactivé, activité utilisateur critique, compteur des générations simultanées. |
| `DesignSystem.swift` | Fondations visuelles (couleurs, dégradés, cartes, boutons, indicateur de frappe) et crédit auteur. |
| `SupportViews.swift` | Feuilles « À propos » (auteur, version, matériel) et « Aide ». |
| `SmokeHarness.swift` | Test de bout en bout piloté par `KARENOS_SMOKE_MODEL` : charge un modèle, envoie un prompt, écrit un rapport (chemin du moteur, chargement, TTFT, réponse, verdict) puis quitte. Inactif sans variable d'environnement. |
| `SnapshotHarness.swift` | Captures des onglets et des feuilles (`KARENOS_SNAPSHOT_DIR`) pour les captures d'écran du dépôt. |
| `Skill.swift` | Décodage/encodage persistant + `systemPrompt` (Rôle / Contexte / Obligations). |
| `SkillsView.swift` | Liste, fiche détail (aperçu du prompt), éditeur avec modèles d'exemples, activation. |

## Conventions

- **Swift strict** : typage explicite des modèles de données (`LocalModel`, `StoreModel`, `Skill`), pas de dépendances externes (pas de CocoaPods / SPM utilisable — build `swiftc` nu).
- **Pas de commentaires superflus** : code lisible par lui-même.
- **En-têtes uniformes** : `//  KarenOS` + `//  Par Martial Zinsou` sur chaque source.
- **UI en SwiftUI** : `TabView`, `List`, `Sheet`, `Menu`, `AsyncImage`, `Task {}` / `@State` / `@EnvironmentObject`.

## Exemple : le cœur du streaming (ChatService)

```swift
// (pseudo-structure)
func streamReply(messages: [String], baseURL: URL) -> AsyncThrowingStream<String, Error> {
    AsyncThrowingStream { continuation in
        // 1. build de l'URL /v1/chat/completions
        // 2. request POST { messages, stream: true, max_tokens: 512, temperature: 0.7 }
        // 3. for try await line in lines { 
        //      parse SSE "data: {delta.content}" → continuation.yield(token)
        //    }
        // 4. "[DONE]" → continuation.finish()
    }
}
```

## Compiler et lancer

Raccourci : `Scripts/make-app.sh` puis ouverture de `build/KarenOS.app`. Voir la page [Construction & lancement](Construction) pour le détail complet.

> Voir aussi : [Architecture](Architecture), [Persistance](Persistance).