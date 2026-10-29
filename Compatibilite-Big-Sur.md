# Compatibilité macOS 11 (Big Sur)

<!--
    SEO — KarenOS · Référence projet : https://github.com/martialzinsou/KarenOs
    Auteur   : Martial Zinsou
    Fonction : Directeur des Systèmes d'Information (DSI / IT Director)
    Titre    : Compatibilité macOS 11 (Big Sur)
    Description : Comment KarenOS fonctionne dès macOS 11 : obstacles (API SwiftUI, runtime de concurrence, moteur llama.cpp, codesigning), remplacements utilisés, recompilation du moteur et performances mesurées.
    Mots-clés : karenos, big sur, macos 11, swiftui, compatibilité, deployment target, llama.cpp, concurrency, dsi, directeur informatique, it director, gouvernance it, infrastructure ia
    Langue   : fr
-->

KarenOS fonctionne **dès macOS 11.0 (Big Sur)**. Ce choix n'est pas un simple réglage : quatre obstacles indépendants s'y opposaient, et chacun a demandé un travail propre.

## 1. Les quatre obstacles

| Obstacle | Pourquoi ça bloque | Solution retenue |
|---|---|---|
| **API SwiftUI récentes** | La moitié des composants du design system n'existe qu'à partir de macOS 12 ou 13. | Remplacements mécaniques, listés ci-dessous. |
| **Runtime de concurrence Swift** | `libswift_Concurrency.dylib` n'apparaît dans l'OS qu'avec macOS 12 ; l'app utilise `async/await` et `AsyncThrowingStream`. | Le dylib fourni par la toolchain (variante `swift-5.5`, `minos 10.9`) est copié dans `Contents/Frameworks` et linked en **weak** via `@rpath` : sur macOS 12+, la bibliothèque système est préférée. |
| **Moteur llama.cpp officiel** | L'archive `llama-b8967-bin-macos-x64` est compilée pour macOS 13. | Re-compilation depuis les sources avec `CMAKE_OSX_DEPLOYMENT_TARGET=11.0`, embarquée dans le bundle. |
| **Relocalisation des binaires** | Les dylib produits portent des `install_name` et `rpath` absolus vers l'arbre de build. | `install_name_tool` : `@executable_path` pour l'exécutable, `@loader_path` pour les dylib, puis signature ad-hoc. |

## 2. Remplacements d'API utilisés dans l'interface

| À partir de macOS 12/13 | Équivalent macOS 11 |
|---|---|
| `.foregroundStyle(...)` / `AnyShapeStyle` | `.foregroundColor(...)` et `LinearGradient` de deux fois la même couleur |
| `Color(nsColor:)` | `Color(NSColor.…)` |
| `.overlay { }` avec `alignment:` | `.overlay(view, alignment:)` |
| `Grid` / `GridRow` | `VStack` + `HStack` avec colonne d'étiquettes de largeur fixe |
| `.task` / `.task(id:)` | `.onAppear { Task { … } }` et `.onChange(of:)` |
| `@Environment(\.dismiss)` | `@Environment(\.presentationMode).wrappedValue.dismiss()` |
| `Window(id:)` / `openWindow` | `.sheet(item:)` présentant des feuilles |
| `TimelineView` | `Timer.publish(...).autoconnect()` + `.onReceive` |
| `Button(role: .destructive)` | `Button("…")` avec couleur explicite |
| `TextField(axis: .vertical)` / `.onSubmit` | `TextField` monoligne + `.lineLimit(1)`, envoi par bouton ou `⌘↩` |
| `.textSelection(.enabled)` | non disponible (texte des bulles non sélectionnable) |
| `.menuIndicator(.hidden)` | non disponible |
| `.scrollContentBackground(.hidden)` | non disponible — fond assuré par les conteneurs |
| `.tint(...)` | `.accentColor(...)` |
| `URLSession.download(from:)` (12) | `downloadTask(with:)` + `withCheckedThrowingContinuation`, fichier temporaire stabilisé puis déplacé |
| `URLSession.bytes(for:)` (12) | `URLSessionDataDelegate` maison (`SSEClient`) avec tampon d'octets et découpage ligne à ligne |

## 3. Re-compilation du moteur

Le moteur embarqué dans `Packaging/engine/` provient de llama.cpp **b8967** recompilé ainsi :

```bash
git clone --depth 1 --branch b8967 https://github.com/ggml-org/llama.cpp.git
cd llama.cpp
cmake -B build-bigsur \
  -DCMAKE_OSX_ARCHITECTURES=x86_64 \
  -DCMAKE_OSX_DEPLOYMENT_TARGET=11.0 \
  -DGGML_METAL=OFF \
  -DGGML_ACCELERATE=ON \
  -DGGML_BLAS=ON -DGGML_BLAS_VENDOR=Apple \
  -DGGML_NATIVE=OFF
cmake --build build-bigsur --config Release -j 4 --target llama-server
```

Deux décisions comptent plus que les autres :

- **`GGML_NATIVE=OFF`** : `-march=native` graverait des instructions AVX2/FMA dans le binaire, qui s'écraserait en `SIGILL` sur un Mac plus ancien dépourvu de ces jeux. La version **portable** délègue la sélection du kernel à l'exécution (llamafile/sgemm) et elle s'est révélée **plus rapide** sur la machine de référence.
- **`GGML_METAL=OFF`** : le backend Metal de llama.cpp ne prend pas en charge les GPU Intel (Iris Pro, GeForce série 700M) de cette génération. `CPU + BLAS/Accelerate` reste donc le chemin de production.

## 4. Vérifications à faire après un build

```bash
# Cible macOS de l'app et du moteur : « minos 11.0 » attendu
otool -l build/KarenOS.app/Contents/MacOS/KarenOS | grep -A2 LC_BUILD_VERSION | grep minos
otool -l build/KarenOS.app/Contents/Resources/Engine/llama-server | grep -A2 LC_BUILD_VERSION | grep minos

# Runtime de concurrence lié faiblement + présent dans le bundle
otool -L build/KarenOS.app/Contents/MacOS/KarenOS | grep Concurrency
ls build/KarenOS.app/Contents/Frameworks/

# Relocalisation : aucun chemin absolu de build ne doit subsister
otool -l build/KarenOS.app/Contents/Resources/Engine/llama-server | grep -A2 LC_RPATH
otool -L build/KarenOS.app/Contents/Resources/Engine/*.dylib | grep -v '@rpath\|/System\|/usr/lib'
codesign --verify --deep --strict build/KarenOS.app && echo "signature OK"
```

## 5. Performances mesurées

Machine de référence : MacBookPro11,3 — Intel i7-4850HQ (4 cœurs / 8 threads, Haswell, AVX2 + FMA), 16 Go de RAM DDR3, moteur embarqué `minos 11.0`.

| Modèle | Débit |
|---|---|
| SmolLM2-360M **Q8_0** | 43,8 – 46,3 tokens/s |
| Gemma 4 E4B **Q4_K_M** (≈ 5 Go) | 4,9 – 5,1 tokens/s |

Chargement et premier fragment mesurés par le smoke test de l'app : SmolLM2 1,9 s de chargement / 1,01 s de TTFT ; Gemma 4 E4B 8,6 s / 5,73 s. Ces chiffres sont des **plages observées sur cette machine**, pas des garanties : un Mac plus récent, plus pourvu en cœurs ou en mémoire, sera nettement plus rapide.

## 6. Limites assumées sous macOS 11

- L'app et le moteur sont **x86_64** : sur Apple Silicon ils s'exécutent via Rosetta 2.
- « À propos » et « Aide » sont des **feuilles**, pas des fenêtres libres.
- Le champ de saisie du chat est **monoligne**.
- Le texte des bulles n'est pas sélectionnable à la souris.
- Si le moteur embarqué est absent (bundle reconstruit sans `Packaging/engine/`), l'app **refuse le téléchargement de repli** sur macOS 11 — l'archive officielle demande macOS 13 — et affiche un message explicite.

> Voir aussi : [Construction & lancement](Construction), [Architecture](Architecture), [Dépannage](Depannage).
