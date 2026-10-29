# Persistance

<!--
    SEO — KarenOS · Référence projet : https://github.com/martialzinsou/KarenOs
    Auteur   : Martial Zinsou
    Fonction : Directeur des Systèmes d'Information (DSI / IT Director)
    Titre    : Persistance
    Description : Où KarenOS stocke ses données : modèles, conversations, agents et compétences sur votre Mac (dossier Application Support).
    Mots-clés : karenos, persistance, données, application support, sauvegarde, json, macos, dsi, directeur informatique, it director, gouvernance it, transformation digitale, infrastructure ia
    Langue   : fr
-->


## Emplacement racine

Toutes les données sont stockées dans le dossier de support standard de l'app :

```
~/Library/Application Support/KarenOS/
├── Engine/                         ← uniquement le repli téléchargé (macOS 12+)
│   └── llama-b8967/
│       └── llama-server            ← copie hors bundle du moteur
│
│   (le moteur réellement utilisé est dans l'app :
│    KarenOS.app/Contents/Resources/Engine/llama-server + 7 dylib)
├── Models/
│   ├── Qwen2.5-1.5B-Instruct-Q4_K_M.gguf
│   ├── SmolLM2-360M-Instruct-Q4_K_M.gguf
│   └── …                           ← tous les modèles installés
├── models.json                     ← registre des modèles installés
├── skills.json                     ← compétences + compétence active
└── server.log                      ← journaux du moteur llama-server
```

## Rôle de chaque fichier

| Fichier / dossier | Type | Contenu | Géré par |
|---|---|---|---|
| `Engine/` | Binaire | Repli téléchargé du moteur `llama-server` (llama.cpp `b8967`), macOS 12+ seulement. Le moteur normal vient du bundle (`Contents/Resources/Engine/`). | `EngineManager` |
| `Models/` | Binaire | Les fichiers `.gguf` téléchargés (un fichier par modèle). | `DownloadManager` |
| `models.json` | JSON | Liste des `LocalModel` (id, fileName, fileSize, quant, installedAt). | `ModelStore` |
| `skills.json` | JSON | Liste des `Skill` + `activeSkillID`. | `SkillStore` |
| `server.log` | Texte | Sortie du processus `llama-server` (diagnostic). | `EngineManager` |

## Exemple de `models.json`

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

## Exemple de `skills.json`

```json
{
  "skills": [
    {
      "id": "2F51BB0B-9E32-4C64-8F9B-2A0C0D1B0A10",
      "name": "Correcteur de code",
      "icon": "wrench.adjustable",
      "role": "Ingénieur logiciel senior spécialisé en revue de code",
      "context": "L'utilisateur soumet du code Swift ou d'autres langages et veut l'améliorer.",
      "obligation": "Fournir chaque correction sous forme de code complet, expliquer chaque erreur en une phrase et proposer un test.",
      "createdAt": 739247681.25
    }
  ],
  "activeSkillID": "2F51BB0B-9E32-4C64-8F9B-2A0C0D1B0A10"
}
```

## Règles de persistance

- **Déduplication** : les doublons du registre de modèles sont fusionnés à la lecture (pas de fiche fantôme).
- **Migration** : `instructions` (ancien nom) → `context` automatique.
- **Atomicité** : les écritures d'enregistrement se font via l'encodeur/decodeur Swift `JSONEncoder`/`JSONDecoder`.
- **Poids** : seul le fichier `.gguf` est « gros » ; les JSON sont légers et rechargés au démarrage.

## À qui appartiennent les données ?

100 % locales, dans le dossier de support — jamais synchronisées dans iCloud, jamais téléversées. L'app seule (et le binaire intégré `llama-server`) touche ces fichiers. Supprimer `KarenOS/` dans Application Support réinitialise complètement l'app (modèles à retélécharger, compétences perdues).

> Voir aussi : [Code source](Code-source), [Construction & lancement](Construction).