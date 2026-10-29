# Construction & lancement

<!--
    SEO — KarenOS · Référence projet : https://github.com/martialzinsou/KarenOs
    Auteur   : Martial Zinsou
    Fonction : Directeur des Systèmes d'Information (DSI / IT Director)
    Titre    : Construction & lancement
    Description : Compiler et lancer KarenOS sans Xcode : pré-requis, swiftc, script make-app.sh et exécutable release.
    Mots-clés : karenos, construction, compilation, swiftc, macos, build, release, dsi, directeur informatique, it director, gouvernance it, transformation digitale, infrastructure ia
    Langue   : fr
-->


## Pré-requis

- **macOS 11+ (Big Sur)**. L'app et le moteur embarqué sont des binaires **x86_64** : natifs sur Intel, exécutés via Rosetta 2 sur Apple Silicon.
- **Xcode command line tools** installés (fournit `swiftc`, `sips`, etc.).
  ```bash
  xcode-select --install
  ```
- **Pas besoin d'Xcode complet** : le projet se compile avec `swiftc` seul.
- **Aucun téléchargement du moteur** n'est nécessaire : `llama-server` est **embarqué dans le bundle** (`Packaging/engine/` recopié dans `Contents/Resources/Engine/`). Seuls les **modèles** viennent de Hugging Face ; l'app fonctionne ensuite entièrement hors-ligne.

## Construire l'app

Le script unique, depuis la racine du projet :

```bash
./Scripts/make-app.sh
```

Ce que fait le script :

1. **Compile** tous les fichiers Swift de `Sources/KarenOS/` :
   ```bash
   swiftc -O -parse-as-library \
     -target x86_64-apple-macos11.0 \
     -sdk "$(xcrun --show-sdk-path)" \
     -Xlinker -rpath -Xlinker "@executable_path/../Frameworks" \
     Sources/KarenOS/*.swift -framework AppKit -framework SwiftUI ...
   ```
   La cible est **macOS 11.0** par défaut ; `KARENOS_TARGET=arm64-apple-macos13.0 ./Scripts/make-app.sh` compile pour une autre plateforme. Le `-rpath` pointe vers `Contents/Frameworks`, où le script dépose `libswift_Concurrency.dylib` (le runtime de concurrence n'existe pas dans macOS 11) et le binaire le lie en **weak** : sur macOS 12+ c'est la bibliothèque système qui est utilisée.
2. **Assemble** `build/KarenOS.app` :
   - `Contents/MacOS/KarenOS` (le binaire produit),
   - `Contents/Resources/` (icône, prompts de compétences),
   - `Contents/Resources/Engine/` (`llama-server` + ses 7 dylib, tous `minos 11.0`, relocalisés en `@executable_path` / `@loader_path`),
   - `Contents/Frameworks/libswift_Concurrency.dylib`,
   - `Contents/Info.plist` (depuis `Packaging/Info.plist`, `LSMinimumSystemVersion = 11.0`).
3. **Signe** ad-hoc (`codesign --force --deep --sign -`) pour que macOS accepte de lancer l'app localement.

## Lancer l'app

```bash
open build/KarenOS.app
```

Ou bien :

```bash
build/KarenOS.app/Contents/MacOS/KarenOS
```

## Premier lancement

Au tout premier lancement, l'app :

1. Vérifie/crée le dossier `~/Library/Application Support/KarenOS/`.
2. **Détecte le moteur embarqué** (`Contents/Resources/Engine/llama-server`) : c'est lui qui est lancé, sans réseau. Le téléchargement GitHub n'est plus qu'un repli, et seulement sur macOS 12+ — sous Big Sur, l'app affiche un message explicite si le moteur embarqué manque.
3. Nettoie `build/` temporaire uniquement au besoin.

Tu peux ensuite aller dans la **Boutique** installer un modèle, puis l'ouvrir dans **Mes modèles**.

## Compiler en mode debug / rapide

Pour itérer sans assembler l'app :

```bash
swiftc -O -parse-as-library Sources/KarenOS/*.swift \
  -framework AppKit -framework SwiftUI -o build/kar
./build/kar   # version éventuellement sans bundle
```

## Vérifier le moteur installé

```bash
# Binaire utilisé par l'app (moteur embarqué)
ls -lh build/KarenOS.app/Contents/Resources/Engine/
# Cible macOS du moteur et de l'app : doit afficher « minos 11.0 »
otool -l build/KarenOS.app/Contents/Resources/Engine/llama-server | grep -A2 LC_BUILD_VERSION | grep minos
otool -l build/KarenOS.app/Contents/MacOS/KarenOS | grep -A2 LC_BUILD_VERSION | grep minos
# Relocalisation des bibliothèques
otool -l build/KarenOS.app/Contents/Resources/Engine/llama-server | grep -A2 LC_RPATH
```

Problème détecté ? Voir [Dépannage](Depannage).

## Structure du projet

```
KarenOs/
├── Sources/KarenOS/     ← tout le code Swift de l'app
├── EngineCore/          ← moteur Swift direct sur l'API C llama.cpp + CLI de test
├── Scripts/make-app.sh  ← build + assemblage (cible macOS 11)
├── Scripts/build-engine-cli.sh ← construit le CLI EngineCore
├── Packaging/Info.plist ← propriétés du bundle (LSMinimumSystemVersion 11.0)
├── Packaging/engine/    ← llama-server recompilé pour macOS 11 + dylib (embarqué)
├── build/               ← sortie (ignorée par git)
├── docs/                ← DOCUMENTATION(.md/_EN.md), BIG-SUR.md, WIKIPEDIA.md
└── README.md
```

## Vérifier sans cliquer (harness de développement)

Deux outils intégrés, inactifs tant que leurs variables d'environnement ne sont pas définies :

```bash
# 1. Bout-en-bout réel : charge un modèle via EngineManager, envoie un prompt
#    via ChatService, écrit un rapport puis quitte.
KARENOS_SMOKE_MODEL="HuggingFaceTB/SmolLM2-360M-Instruct-GGUF" \
KARENOS_SMOKE_OUT=/tmp/karen_smoke.txt build/KarenOS.app/Contents/MacOS/KarenOS
cat /tmp/karen_smoke.txt      # chemin du moteur, chargement, TTFT, réponse, verdict
pgrep -fl llama-server        # doit être vide : pas de moteur orphelin

# 2. Captures d'écran des onglets et des feuilles À propos / Aide.
KARENOS_SNAPSHOT_DIR=/tmp/karen_snap KARENOS_SNAPSHOT_MIN=1 \
  build/KarenOS.app/Contents/MacOS/KarenOS
```

> Voir aussi : [Compatibilité Big Sur](Compatibilite-Big-Sur), [Code source](Code-source), [Dépannage](Depannage).