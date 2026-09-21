# Dépannage

<!--
    SEO — KarenOS · Référence projet : https://github.com/martialzinsou/KarenOs
    Auteur   : Martial Zinsou
    Fonction : Directeur des Systèmes d'Information (DSI / IT Director)
    Titre    : Dépannage
    Description : Résoudre les problèmes de KarenOS : moteur qui échoue, boutique vide, modèles lourds, permissions et erreurs courantes.
    Mots-clés : karenos, dépannage, erreurs, problèmes, résolution, faq, moteur, dsi, directeur informatique, it director, gouvernance it, transformation digitale, infrastructure ia
    Langue   : fr
-->


## La Boutique ne renvoie aucun résultat (ou échoue)

**Symptômes** : recherche vide, « erreur », aucun modèle affiché.

**Causes possibles et solutions**

1. **Quota Hugging Face épuisé (HTTP 429)** — l'API HF est limitée. La recherche est désormais **débouncée (450 ms)** et **plafonnée à 12 résultats** : attends quelques instants et réessaie.
2. **Hors-ligne / DNS** — vérifie ta connexion ; la Boutique affiche le message d'erreur correspondant.
3. **Modèle gated** — les modèles à accès restreint sont masqués par conception (filtre `gated`).

## Le téléchargement se bloque ou échoue

- Cette fois le téléchargement passe par le **CDN** (`resolve/main`), pas par l'API : les quotas n'interviennent pas.
- Vérifie l'espace disque dans `~/Library/Application Support/KarenOS/Models/`.
- L'app **n'enregistre pas un modèle deux fois** : si l'installation a déjà eu lieu, coche d'abord « Mes modèles ».

## « Modèle introuvable » ou binaire moteur absent

```bash
ls -la "$HOME/Library/Application Support/KarenOS/Engine/llama-b8967/"
```

S'il manque, relance l'app : le moteur est téléchargé et installé automatiquement au premier lancement (nécessite internet).

## Le chat reste vide ou affiche « (Erreur …) »

1. Le modèle doit être **chargé** (état « Prêt »).
2. Regarde le journal du moteur :
   ```bash
   tail -50 "$HOME/Library/Application Support/KarenOS/server.log"
   ```
3. Si le processu s'est arrêté (OOM, fichier corrompu), réessaie avec un autre modèle.
4. Sur machine très ancienne, préfère **0,5–1.5 B** pour rester réactif.

## La première réponse est lente

- C'est normal : le modèle doit d'abord être **chargé en mémoire** (plusieurs secondes pour les gros fichiers).
- Les réponses suivantes sont plus rapides grâce à la **cache du contexte** (`-c 2048`).

## La fréquence d'utilisation de l'API HF

KarenOS envoie des requêtes `api/models` : recherche + détails ponctuels. Les erreurs `429` disparaissent avec le débounce. Si tu dépasses régulièrement les quotas, espace tes recherchess de quelques secondes.

## Réinitialiser complètement l'app

Arrête l'app puis :

```bash
rm -rf "$HOME/Library/Application Support/KarenOS/"
```

Au prochain lancement, tout est recréé (moteur retéléchargé, modèles à réinstaller).

## Le push/le développement côté GitHub

- **SSH non utilisé pour ce dépôt** : la poussée se fait en HTTPS (token GitHub CLI `gh`).
- Premier clonage :
  ```bash
  git clone https://github.com/martialzinsou/KarenOs.git
  ```

## Journal de diagnostic complet

| Réf | Fichier | Contenu |
|---|---|---|
| Modèles installés | `models.json` | état du registre |
| Compétences | `skills.json` | état des compétences |
| Moteur | `server.log` | sortie de `llama-server` |

> En cas de blocage persistant : joins ces fichiers (en retirant toute donnée personnelle) sur une issue du dépôt [martialzinsou/KarenOs](https://github.com/martialzinsou/KarenOs/issues).

> Voir aussi : [Construction & lancement](Construction), [Limites & évolutions](Limites).