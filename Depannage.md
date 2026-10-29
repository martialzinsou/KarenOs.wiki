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

Le moteur est **embarqué dans le bundle** ; c'est lui qui est lancé :

```bash
ls -l build/KarenOS.app/Contents/Resources/Engine/llama-server
otool -l build/KarenOS.app/Contents/Resources/Engine/llama-server | grep -A2 LC_BUILD_VERSION | grep minos   # 11.0 attendu
```

`~/Library/Application Support/KarenOS/Engine/` ne sert plus qu'au repli téléchargé (macOS 12+). Le chemin réellement utilisé est écrit dans le rapport du smoke test, et le moteur travaille depuis son propre dossier (`currentDirectoryURL`) pour que ses dylib se résolvent.

Si `llama-server` refuse de démarrer avec une erreur de symbole ou de version : le moteur embarqué a été remplacé par une archive officielle compilée pour macOS 13. Reconstruis-le (`docs/BIG-SUR.md` du dépôt) ou reconstruis l'app avec `Scripts/make-app.sh`. Voir [Compatibilité Big Sur](Compatibilite-Big-Sur).

## Le chat reste vide ou affiche « (Erreur …) »

1. Le modèle doit être **chargé** (état « Prêt »).
2. Regarde le journal du moteur :
   ```bash
   tail -50 "$HOME/Library/Application Support/KarenOS/server.log"
   ```
3. Si le processus s'est arrêté (OOM, fichier corrompu), réessaie avec un autre modèle.
4. Sur machine très ancienne, préfère **0,5–1.5 B** pour rester réactif.
5. Une réponse vide après un spinner vient en général d'un appel interrompu : le `SSEClient` termine son flux quand la `URLSessionTask` est annulée ou quand le statut HTTP n'est pas 2xx (`ChatError.badStatus`) — le code de statut figure alors dans le message.

## La réponse se limite à « C'est » (modèle « thinking »)

**Symptôme** : le spinner tourne longtemps, puis trois caractères restent affichés.

**Cause** : les modèles de type Gemma 4 streament leur raisonnement dans `delta.reasoning_content`. En n'écoutant que `delta.content`, la réflexion vidait les 512 tokens avant la première parole visible.

**Corrigé** : `--reasoning off` au lancement **et** lecture de `reasoning_content`/`reasoning` dans `ChatService`, avec bascule sur `content` et séparatrice « Réponse : ». Vérification sans interface :

```bash
KARENOS_SMOKE_MODEL="unsloth/gemma-4-E4B-it-GGUF" KARENOS_SMOKE_OUT=/tmp/smoke.txt \
  build/KarenOS.app/Contents/MacOS/KarenOS
grep -E "réponse|RÉSULTAT" /tmp/smoke.txt   # « RÉSULTAT : OK » et une phrase complète
```

## Un `llama-server` reste en mémoire après avoir quitté l'app

**Symptôme** : l'app est fermée, mais `pgrep -fl llama-server` montre un processus avec plusieurs Go de RAM ; son journal se termine par « Received second interrupt, terminating immediately ».

**Cause** : le serveur s'enlise dans son propre arrêt gracieux après un signal.

**Corrigé** : `EngineManager` envoie SIGTERM, attend 1,5 s, puis SIGKILL ; l'arrêt est également branché sur `NSApplication.willTerminateNotification`. Contrôle après un smoke test :

```bash
pgrep -fl llama-server   # aucune sortie = rien d'orphelin
```

## La première réponse est lente

- C'est normal : le modèle doit d'abord être **chargé en mémoire** (plusieurs secondes pour les gros fichiers).
- Les réponses suivantes sont plus rapides grâce à la **cache du contexte** (`-c 8192`).

## La fréquence d'utilisation de l'API HF

KarenOS envoie des requêtes `api/models` : recherche + détails ponctuels. Les erreurs `429` disparaissent avec le débounce. Si tu dépasses régulièrement les quotas, espace tes recherches de quelques secondes.

## Réinitialiser complètement l'app

Arrête l'app puis :

```bash
rm -rf "$HOME/Library/Application Support/KarenOS/"
```

Au prochain lancement, tout est recréé (moteur retéléchargé, modèles à réinstaller).

## Le push/le développement côté GitHub

- Le dépôt se pousse en **SSH** (`git@github.com:martialzinsou/KarenOs.git`) avec une clé ed25519 déclarée sur le compte ; le wiki est un dépôt séparé (`KarenOs.wiki.git`).
- En HTTPS, un mot de passe n'est plus accepté : il faut un jeton (*fine-grained*, droit `Contents: Read and write`).
- Premier clonage :
  ```bash
  git clone git@github.com:martialzinsou/KarenOs.git
  git clone git@github.com:martialzinsou/KarenOs.wiki.git
  ```

## Journal de diagnostic complet

| Réf | Fichier | Contenu |
|---|---|---|
| Modèles installés | `models.json` | état du registre |
| Compétences | `skills.json` | état des compétences |
| Moteur | `server.log` | sortie de `llama-server` |

> En cas de blocage persistant : joins ces fichiers (en retirant toute donnée personnelle) sur une issue du dépôt [martialzinsou/KarenOs](https://github.com/martialzinsou/KarenOs/issues).

> Voir aussi : [Construction & lancement](Construction), [Limites & évolutions](Limites).