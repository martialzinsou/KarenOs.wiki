# Compétences

<!--
    SEO — KarenOS · Référence projet : https://github.com/martialzinsou/KarenOs
    Auteur   : Martial Zinsou
    Fonction : Directeur des Systèmes d'Information (DSI / IT Director)
    Titre    : Compétences
    Description : Les compétences (skills) de KarenOS : profils système et contextes métier chargés par l'assistant IA local via skills.json.
    Mots-clés : karenos, compétences, skills, prompts, assistant ia, contexte, personnalisation, dsi, directeur informatique, it director, gouvernance it, transformation digitale, infrastructure ia
    Langue   : fr
-->


## Principe

Une **compétence** est une consigne réutilisable, **indépendante du modèle de langage** : qu'on charge Qwen, SmolLM ou Phi, la compétence active s'applique de la même manière.

Chaque compétence se compose de **trois champs obligatoires** :

| Champ | Question guidée | Exemple |
|---|---|---|
| **Rôle** | « Qui es-tu dans cette conversation ? » | « Ingénieur logiciel senior spécialisé en revue de code » |
| **Contexte** | « Ce que tu sais du besoin de l'utilisateur » | « L'utilisateur soumet du code Swift et veut l'améliorer » |
| **Obligations de résultats** | « Ce qu'il faut produire, sous quelle forme » | « Fournir chaque correction en code complet, expliquer chaque erreur en une phrase, proposer un test » |

Plus le modèle est petit, plus ces consignes doivent être **précises** : les obligations sont le levier le plus efficace.

## Interface

![Onglet Compétences](assets/3_competences.png)

1. **Liste** — toutes les compétences, avec une icône et le badge **Active** sur celle en cours.
2. **Détail** — les trois champs + l'aperçu du prompt final assemblé.
3. **Éditeur** — création / modification (nom, icône, rôle, contexte, obligations).
4. **Modèles d'exemples** — boutons qui pré-remplissent des compétences prêtes :
   - **Traducteur**,
   - **Correcteur de code**,
   - **Coach**,
   - **Rédacteur**.

## Prompt système assemblé

Lorsqu'une compétence est active, le message système envoyé au modèle a exactement cette forme :

```
Rôle : <le rôle>

Contexte : <le contexte>

Obligations de résultats : <les obligations>
```

Exemple pour la compétence « Correcteur de code » :

```
Rôle : Ingénieur logiciel senior spécialisé en revue de code

Contexte : L'utilisateur soumet du code Swift ou d'autres langages et veut l'améliorer.

Obligations de résultats : Fournir chaque correction sous forme de code complet,
expliquer chaque erreur en une phrase et proposer un test.
```

## Flux de bout en bout

![Flux des compétences](assets/competences.png)

1. **Onglet Compétences** → création/édition d'une `Skill` (nom + icône).
2. Saisie du **rôle**, du **contexte**, des **obligations de résultats**.
3. **Assemblage** du prompt système (dans cet ordre exact).
4. **Persistance** dans `skills.json`.
5. `SkillStore` mémorise la **compétence active** (`activeSkillID`, persisté aussi).
6. Le **menu « Compétence »** dans le chat permet d'activer l'une d'elles.
7. À l'envoi d'un message, le prompt système est placé **en tête de l'historique**.
8. L'appel `POST /v1/chat/completions` est émis — **quel que soit le modèle chargé**.

## Fonctionnement technique

- **Stockage** : tableau de `Skill` + `activeSkillID` dans `~/Library/Application Support/KarenOS/skills.json`.
- **Migration** : un ancien champ `instructions` (format initial) est automatiquement converti en champ `contexte` à la lecture — tes anciennes compétences restent valides.
- **Validation** : au moins un des trois champs doit être rempli pour activer la compétence.

## Modèle de données

| Champ | Type | Description |
|---|---|---|
| `id` | UUID | Identifiant unique. |
| `name` | Chaîne | Nom affiché (ex. « Correcteur de code »). |
| `icon` | Chaîne | Icône SF Symbol (ex. `wrench.adjustable`). |
| `role` | Chaîne | Le rôle attribué au modèle. |
| `context` | Chaîne | Le contexte du besoin. |
| `obligation` | Chaîne | Les obligations de résultats. |
| `createdAt` | Date | Horodatage de création. |

> Voir aussi : [Inférence d'un message](Inference), [Persistance](Persistance).