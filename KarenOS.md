# Bienvenue sur le wiki de KarenOS

**KarenOS** est une application native macOS qui permet de **télécharger des modèles d'IA générative** depuis Hugging Face et de **discuter avec eux entièrement en local**, sans rien envoyer sur internet.

> Projet 100 % Swift / SwiftUI, sans dépendance externe, sans Xcode (compilation `swiftc`).
> **Auteur : Martial Zinsou**

---

## En bref

| Point | Réponse |
|---|---|
| **Que fait l'app ?** | Télécharge des modèles GGUF (Hugging Face), les installe, et permet d'un chat en streaming local. |
| **Moteur d'inférence** | `llama-server` (llama.cpp), version épinglée `b8967`, lancé en sous-processus. |
| **API locale** | Compatible OpenAI : `POST /v1/chat/completions` sur `127.0.0.1` (port libre), streaming SSE. |
| **Confidentialité** | Tout se passe sur ta machine : aucune saisie ni donnée n'est envoyée ailleurs une fois le modèle chargé. |
| **Système cible** | macOS 13+, x86_64 (Intel) ou ARM64 (Apple Silicon). |

![Mes modèles : bibliothèque et chat local](assets/1_modelles.png)

![Boutique : téléchargement de modèles GGUF](assets/2_boutique.png)

![Compétences : rôle, contexte et obligations de résultats](assets/3_competences.png)

![Agents : missions autonomes avec déclencheur et conditions de fin](assets/4_agents.png)

## Les quatre volets de l'application

- **Mes modèles** — bibliothèque des modèles installés ; cliquer en lance le chat (chargement automatique).
- **Boutique** — parcours de modèles GGUF sélectionnés + recherche Hugging Face, installation avec progression.
- **Agents** — missions autonomes : mission, modèle, déclencheur, boucle infinie et conditions de fin.
- **Compétences** — consignes structurées (rôle, contexte, obligations de résultats) réutilisables avec n'importe quel modèle.

## Architecture en un schéma

![Architecture générale de KarenOS](assets/architecture.png)

| Composant | Rôle |
|---|---|
| **Interface SwiftUI** | Les 3 onglets, le chat, l'affichage du streaming. |
| **Hugging Face** | Source des métadonnées (recherche, détails) et des fichiers `.gguf`. |
| **Dossier de support** | `~/Library/Application Support/KarenOS/` : moteur, modèles, registres JSON. |
| **Moteur `llama-server`** | Sous-processus qui charge le modèle en mémoire et expose l'API OpenAI sur loopback. |

## Parcours recommandé

1. Installer la partie moteur (automatique au premier lancement).
2. **Boutique** → installer un petit modèle (0,5 – 3 B recommandé sur Intel).
3. **Mes modèles** → ouvrir le modèle et discuter.
4. **Compétences** → créer une compétence (ex. « Correcteur de code ») et l'activer dans le chat.

---

## Pages du wiki

| Page | Contenu |
|---|---|
| [Architecture](Architecture) | Les blocs, le schéma détaillé, les flux entre composants. |
| [Inférence d'un message](Inference) | Le cycle complet d'un échange : du clavier au streaming. |
| [Modèles et Boutique](Modeles) | Recherche, détails HF, téléchargement, registre des installés. |
| [Agents autonomes](Agents) | Missions autonomes : mission, modèle, déclencheur, boucle, conditions de fin. |
| [Multimodal](Multimodal) | Pièces jointes (image, vidéo, audio) et saisie vocale. |
| [Compétences](Competences) | Le système Rôle / Contexte / Obligations de résultats. |
| [Persistance](Persistance) | Fichiers et structure du dossier de support. |
| [Code source](Code-source) | Organisation des fichiers Swift du projet. |
| [Construction & lancement](Construction) | Compilation sans Xcode, pré-requis, scripts. |
| [Dépannage](Depannage) | Problèmes fréquents et correctifs. |
| [Limites & évolutions](Limites) | Contraintes actuelles et pistes d'amélioration. |

---

_Sommaire personnalisable via la sidebar — voir le dépôt principal [martialzinsou/KarenOs](https://github.com/martialzinsou/KarenOs)._