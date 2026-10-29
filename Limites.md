# Limites & évolutions

<!--
    SEO — KarenOS · Référence projet : https://github.com/martialzinsou/KarenOs
    Auteur   : Martial Zinsou
    Fonction : Directeur des Systèmes d'Information (DSI / IT Director)
    Titre    : Limites & évolutions
    Description : Limites actuelles et feuille de route de KarenOS : modèles de texte, vision, mémoire et évolutions prévues.
    Mots-clés : karenos, limites, évolutions, roadmap, ia locale, vision, mémoire, dsi, directeur informatique, it director, gouvernance it, transformation digitale, infrastructure ia
    Langue   : fr
-->


## Limites actuelles

### Côté agents
- **Un seul agent à la fois** : le moteur charge un modèle unique ; une mission ne peut pas tourner en parallèle du chat.
- Les agents bouclent sur le **contexte du résultat précédent** (pas d'outils externes, pas d'actions sur le système) : ce sont des générateurs/relecteurs autonomes.
- Un agent dont le modèle n'est pas installé est **inactif** tant que le modèle n'est pas téléchargé.

### Côté multimodal
- **La vision réelle est limitée aux modèles vision + `*.mmproj`** : les modèles textuels par défaut ne comprennent pas le contenu des images.
- Les **vidéos** et **audios attachés** ne sont pas analysés par le modèle (aucun décodage vidéo/audio côté moteur) — ils restent des pièces jointes du message.
- La **dictée** dépend des modèles de reconnaissance vocale macOS (local quand disponibles).

### Côté moteur
- **CPU/BLAS comme chemin de production** : le moteur embarqué est compilé sans backend Metal, parce que Metal ne couvre pas les GPU Intel (Iris Pro, GeForce série 700M) des Mac visés par Big Sur ; l'app tourne donc sur le processeur via `Accelerate`/BLAS Apple. Les modèles > 3–4 milliards de paramètres deviennent lents, surtout sur Intel (Gemma 4 E4B ≈ 5 tok/s sur un i7 quadricœur).
- **Contexte fixe** : `-c 8192` tokens. Pas de personnalisation de la longueur de contexte.
- **Décodage fixe** : `max_tokens = 512`, `temperature = 0.7`.
- **Port unique** : un seul moteur à la fois (un modèle chargé = un chat).
- **Un seul slot** (`-np 1`) : la fenêtre de 8192 tokens est entièrement dédiée à la conversation en cours.
- **Premier chargement lent** : charger 3+ milliards de paramètres prend plusieurs secondes (mesuré : 8,6 s pour Gemma 4 E4B, 1,9 s pour SmolLM2 360M sur la machine de référence).
- **Moteur x86_64** : sur Apple Silicon le moteur embarqué s'exécute via Rosetta 2.
- **Réflexion désactivée** : `--reasoning off`, pour que le budget de tokens serve à la réponse (les explications internes du modèle ne sont donc pas visibles).

### Côté application (macOS 11)
- **« À propos » et « Aide » sont des feuilles**, pas des fenêtres indépendantes (macOS 11 ignore `Window(id:)` et `openWindow`).
- **Champ de saisie monoligne** : `TextField(axis:)` n'existe qu'à partir de macOS 13 ; l'envoi se fait par le bouton ou `⌘↩`.
- Pas de sélection de texte à la souris dans les bulles (`textSelection` exige macOS 12).

### Côté réseau
- Les **modèles** nécessitent internet ; le **moteur non plus** (il est embarqué dans le bundle).
- L'API Hugging Face a des **quotas** (d'où le débounce et la limite des résultats).
- Modèles **gated** non accessibles (traités comme inaccessibles par le filtre).

### Côté application
- Pas d'historique de conversations persistant.
- Pas de choix du GPU/CPU.
- Pas de fenêtres multiples.
- Pas de gestion de plusieurs moteurs simultanés.

## Évolutions possibles

### Court terme
- [ ] Réglage de **température / max_tokens** dans l'interface.
- [ ] Choix du fichier de quantification dans la fiche détail avant installation.
- [ ] Indicateur de **vitesse de génération** (tokens/s).
- [ ] Historique des conversations (persistance + export).
- [ ] **Whisper** (transcription des fichiers audio et des enregistrements micro) pour traiter réellement l'audio.
- [ ] Presets d'**agents** partageables (export/import JSON).

### Moyen terme
- [ ] Support de **plusieurs modèles chargés** (switch direct dans le chat).
- [ ] Arrêt/relance du moteur sans quitter l'app.
- [ ] Barre de progression plus riche (vitesse, fichiers restants UTF).
- [ ] Signature et distribution (notarisation) pour diffuser hors build local.

### Idées plus larges
- [ ] Aide pour créer des **prompts** plus efficaces selon la taille du modèle (les petits modèles préfèrent des obligations très courtes).
- [ ] Presets de compétences partagées (import/export JSON).
- [ ] Benchmarks locaux entre modèles installés.

## Compétences : ce qu'il faut savoir

Les compétences améliorent **la forme** (structure, ton, format des résultats) mais pas les **capacités brutes** du modèle : un modèle 0.5 B restera limité sur des tâches très complexes, un 3 B sera nettement meilleur. C'est le bon compromis à garder en tête quand on compare les réponses.

## Confidentialité — engagement

KarenOS ne téléverse jamais : ni les conversations, ni les compétences, ni les fichiers de modèle. Seules les requêtes métadonnées (recherche/détails) et les téléchargements depuis Hugging Face sortent de la machine, et ceux-là uniquement quand tu navigue dans la Boutique.

> Voir aussi : [Dépannage](Depannage), [Compétences](Competences).