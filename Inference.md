# Inférence d'un message

<!--
    SEO — KarenOS · Référence projet : https://github.com/martialzinsou/KarenOs
    Auteur   : Martial Zinsou
    Fonction : Directeur des Systèmes d'Information (DSI / IT Director)
    Titre    : Inférence d'un message
    Description : Comment KarenOS exécute l'inférence d'un message : API OpenAI locale, streaming SSE, paramètres température et max_tokens.
    Mots-clés : karenos, inférence, streaming, sse, api openai, llama.cpp, température, tokens, dsi, directeur informatique, it director, gouvernance it, transformation digitale, infrastructure ia
    Langue   : fr
-->


## Le cycle complet

![Séquence d'inférence d'un message](assets/inference.png)

Déroulé pas à pas :

1. **Avant l'envoi** — si une compétence est active dans le chat, son prompt système est inséré **en tête** de l'historique des messages.
2. **L'utilisateur écrit** et valide son message dans `ChatView`.
3. **L'interface met à jour la liste** : le message utilisateur est ajouté, puis un bloc « assistant » vide est créé (ce bloc sera rempli au fil de l'eau).
4. **`ChatService.streamReply(history, baseURL)`** est appelé avec :
   - l'historique complet (messages système / user / assistant précédents),
   - l'URL locale du moteur.
5. **Requête HTTP envoyée** :
   ```
   POST http://127.0.0.1:<port>/v1/chat/completions
   {
     "model": "<nom du modèle>",
     "messages": [ ... ],
     "stream": true,
     "max_tokens": 512,
     "temperature": 0.7
   }
   ```
6. **Le moteur génère** token par token (la tokenisation et l'inférence s'exécutent sur le CPU de la machine).
7. **Réponse en streaming SSE** — le serveur envoie des événements de la forme :
   ```
   data: {"choices":[{"delta":{"content":"Bon"}}]}
   data: {"choices":[{"delta":{"content":"jour"}}]}
   ...
   data: [DONE]
   ```
   Les modèles dits « de réflexion » (Gemma 4, modèles *thinking*) émettent en plus leur raisonnement dans un autre champ :
   ```
   data: {"choices":[{"delta":{"reasoning_content":"L'utilisateur me demande…"}}]}
   ```
8. **`ChatService` parse chaque événement** et renvoie le texte token par token (fonction génératrice / `yield`). Le lecteur SSE est un `URLSessionDataDelegate` écrit à la main (`SSEClient`) : `URLSession.bytes` exige macOS 12, et le découpage se fait ligne à ligne sur un tampon d'octets, avec repli sur `reasoning_content` / `reasoning` quand `content` est encore vide.
9. **Affichage accumulé** : chaque token est concaténé au bloc « assistant », à l'écran, en direct. Si de la réflexion a été affichée, une séparatrice « Réponse : » est insérée au premier token de contenu réel.

## Chargement du modèle au préalable

Avant de parler, il faut que le moteur ait chargé le modèle en mémoire :

![Séquence de chargement du moteur](assets/chargement.png)

| Étape | Détail |
|---|---|
| `load(model)` | Appelé par la vue quand tu ouvres un modèle. |
| Moteur | `Contents/Resources/Engine/llama-server` **embarqué** (recompilé pour macOS 11) ; le téléchargement GitHub n'est qu'un repli, sur macOS 12+ uniquement. |
| Backends | Détection par `--list-devices` : un offload GPU (`-ngl all`) n'est demandé que si un périphérique est réellement exposé. |
| Port libre | Port TCP choisi par le noyau (`bind` puis lecture du port), sinon 8391 ; écoute sur `127.0.0.1`. |
| Lancement | `llama-server -m <fichier> --port <N> -c 8192 -np 1 -t <cœurs physiques ≤ 8> -tb <même valeur> --prio 2 --flash-attn on --reasoning off -ctk q8_0 -ctv q8_0 --mlock --no-mmap` |
| Restitution | Le journal moteur est écrit dans `server.log` ; le processus travaille depuis le dossier du moteur (résolution des dylib). |
| Attente de disponibilité | Interrogation de `GET /health` toutes les 0,8 s, jusqu'à 120 s max. |
| Prêt | L'état passe à « Prêt » et l'onglet Chat devient utilisable. |

## Pendant la génération : le gouverneur de ressources

`ResourceGovernor` prend le relais de l'envoi du prompt jusqu'au dernier fragment affiché : veille système et veille d'écran interdites, App Nap désactivé pour le processus, activité « utilisateur critique » signalée à macOS, compteur pour les générations simultanées (chat + agent). Le moteur de son côté tourne avec tous les cœurs **physiques**, la priorité `--prio 2` et le modèle verrouillé en RAM. Les limites matérielles (GPU, Neural Engine) dépendent des backends réellement compilés dans llama.cpp — c'est lui qui décide de ce qui est exploitable.

## Gestion des erreurs

- **Moteur introuvable / crash** : le message s'affiche avec un libellé `— (Erreur …)` au lieu de la réponse.
- **Compétence impossible à lire** : le prompt système est simplement omis ; la conversation reste utilisable.
- **Réseau Hors-ligne** : la Boutique affiche un message explicite ; l'app continue de fonctionner avec les modèles déjà installés.

## La réponse instantanée

Le streaming est la seule façon d'afficher une réponse : aucun écran « en attente » sans retour. Chaque token généré est rendu immédiatement, ce qui donne un effet de frappe en continu. L'annulation (bouton « Stop') coupe le flux : `SSEClient.cancel()` annule la `URLSessionTask` et termine le flux immédiatement.

## Pourquoi la réponse n'est plus tronquée à « C'est »

Le symptôme (spinner, puis trois caractères) venait des modèles *thinking* : leur réflexion est streamée dans `reasoning_content` et consommait les 512 tokens avant toute réponse visible. Deux corrections, complémentaires :

1. `--reasoning off` à la lancement du moteur : la réflexion n'est plus demandée ;
2. `ChatService` lit `reasoning_content`/`reasoning` et bascule sur `content` dès qu'il arrive, ce qui garantit du texte à l'écran même sur un modèle qui raisonne.

Le harness de smoke test (`SmokeHarness`) refuse d'ailleurs un verdict `OK` si la réponse est vide, longue de 3 caractères ou finit par « C'est ».

## Arrêt du moteur

`EngineManager` envoie **SIGTERM**, attend **1,5 s**, puis **SIGKILL**. Sans cette escalade, `llama-server` reste parfois bloqué dans son arrêt « gracieux » (message « Received second interrupt, terminating immediately ») et conserve plusieurs Go de RAM après la fermeture de l'app. L'arrêt est déclenché par la vue racine **et** par un observateur de `NSApplication.willTerminateNotification` enregistré dans `EngineManager`, via un relais de PID non isolé — l'arrêt est donc garanti même si l'interface n'est plus vivante.

> Voir aussi : [Architecture](Architecture), [Compétences](Competences), [Compatibilité Big Sur](Compatibilite-Big-Sur).