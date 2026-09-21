# Agents autonomes

<!--
    SEO — KarenOS · Référence projet : https://github.com/martialzinsou/KarenOs
    Auteur   : Martial Zinsou
    Fonction : Directeur des Systèmes d'Information (DSI / IT Director)
    Titre    : Agents autonomes
    Description : Agents IA autonomes dans KarenOS : missions, boucles, déclencheurs, conditions de fin et lancement de logiciels et de commandes.
    Mots-clés : karenos, agents, ia autonome, mission, automatisation, macos, lancement logiciels, commandes, boucle, dsi, directeur informatique, it director, gouvernance it, transformation digitale, infrastructure ia
    Langue   : fr
-->


Un **agent** est une mission qui tourne **toute seule** : vous décrivez la **mission**, choisissez le **modèle**, le **déclencheur**, une **boucle** et des **conditions de fin**. KarenOS charge le modèle, exécute la mission en continu et restaure le modèle précédent à la fin.

![Onglet Agents](assets/4_agents.png)

## Les réglages d'un agent

| Réglage | Rôle |
|---|---|
| **Nom / icône** | Identifiant de l'agent (icônes SF Symbols au choix). |
| **La mission** | Le prompt système donné à l'agent : objectif, méthode, livrables, interdits. |
| **Modèle utilisé** | Le modèle sur lequel la mission tourne. Il est **chargé automatiquement**, même si un autre modèle est actif dans le chat. |
| **Déclencheur** | **Manuel** (bouton Lancer), **au lancement de l'app**, ou **toutes les X secondes**. |
| **Boucle infinie** | `Unique` = une seule exécution. `Infinie` = l'agent se relance en continu, avec son propre résultat précédent comme contexte. |
| **Conditions de fin** | Arrêt après **N itérations**, après une **durée maximale** (minutes), ou quand la réponse contient un **mot-clé** (ex. `TERMINÉ`). |

## Flux d'exécution

1. **Chargement du modèle** de l'agent (si différent du modèle actif).
2. **Appel** `POST /v1/chat/completions` avec la mission en prompt système.
3. En boucle : le **résultat précédent** est réinjecté → « Poursuis ta mission. Ton dernier résultat : … ».
4. Le résultat est **journalisé** (itération, horodatage, texte).
5. **Vérification des conditions de fin** → réitération ou arrêt.
6. À la fin : **restauration du modèle précédent** (ou arrêt du moteur si aucun modèle n'était actif).

## Déclencheurs

- **Manuel** : l'agent ne se lance que sur le bouton **Lancer la mission**.
- **Au lancement** : au démarrage de l'app, tous les agents « au lancement » prêts démarrent automatiquement.
- **Toutes les X secondes** : entre deux itérations, l'agent attend la période choisie (5 s à 3600 s), utile pour surveiller périodiquement un dossier, un texte, etc.

## Conditions de fin

Trois conditions cumulables (dans l'éditeur, chacune est activable) :

| Condition | Sémantique |
|---|---|
| `maxIterations(n)` | Arrêt après n itérations (1 à 1000). |
| `maxDuration(min)` | Arrêt si la durée totale dépasse n minutes (1 à 1440). |
| `successKeyword("TERMINÉ")` | Arrêt dès que la réponse de l'agent contient le mot-clé (insensible à la casse). |

## Contrôles en cours d'exécution

- **Pause / Reprendre** — suspend et relance l'agent.
- **Arrêter** — termine la mission, restaure le modèle précédent.
- **Journal d'exécution** — chaque itération, avec horodatage ; bouton « Effacer le journal ».

## Un seul agent à la fois

Le moteur charge **un modèle unique** : une seule mission peut tourner à la fois. Lancer un agent alors qu'un autre tourne n'est pas possible tant que le premier n'est pas terminé/arrêté.

## Fichier de persistance

`~/Library/Application Support/KarenOS/agents.json` :

```json
{
  "agents": [
    {
      "id": "11111111-2222-3333-4444-555555555555",
      "name": "Correcteur de code",
      "icon": "hammer",
      "mission": "Rôle : Ingénieur logiciel senior spécialisé en revue de code…",
      "modelID": "Qwen/Qwen2.5-0.5B-Instruct-GGUF",
      "trigger": {"kind": "manual"},
      "loopForever": false,
      "endConditions": [{"kind": "maxIterations", "value": 3}],
      "createdAt": 811610000.5
    }
  ]
}
```

`trigger.kind` vaut `manual`, `onLaunch` ou `interval` (avec `seconds`). `endConditions` peut contenir `maxIterations`, `maxDuration` (valeur en minutes) et `successKeyword`.

## Idées d'agents

- **Veille quotidienne** : « Au lancement, résume les informations télversées dans un dossier à chaque nouvelle version, toutes les 60 s, arrête-toi quand tu as traité 5 fichiers. »
- **Correcteur de code** : manuel, une seule exécution, mot-clé `OK`.
- **Générateur de contenu** : boucle infinie, 10 itérations max, 30 min max, mot-clé `FIN`.

> Voir aussi : [Multimodal](Multimodal), [Inférence d'un message](Inference), [Limites & évolutions](Limites).