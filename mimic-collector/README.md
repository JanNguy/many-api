# Mimic Collector

Extension Chrome (Manifest V3) de capture réseau : le popup pilote le `background`
(service worker) qui attache `chrome.debugger` à l'onglet actif et intercepte les
évènements CDP (`Network.*`).

L'ensemble du code est en **ES modules** (`import` / `export`).

## Arborescence

```
mimic-collector/
├── manifest.json
├── background.js              point d'entrée du service worker
├── background/
│   ├── messaging.js
│   ├── actions.js
│   ├── debugger.js
│   ├── captures.js
│   ├── badge.js
│   ├── timing.js
│   └── interception/
│       ├── index.js
│       ├── network.js
│       └── registry.js
├── shared/
│   ├── classification.js
│   └── engine.js
└── popup/
    ├── popup.html
    ├── popup.js               point d'entrée du popup
    ├── style.css
    ├── constants.js
    ├── settings.js
    ├── state.js
    ├── core/
    │   ├── dom.js
    │   ├── messaging.js
    │   └── tabs.js
    ├── utils/
    │   └── async.js
    ├── ui/
    │   ├── status.js
    │   ├── settingsView.js
    │   └── logsView.js
    ├── services/
    │   ├── captureService.js
    │   └── engineService.js
    ├── handlers/
    │   └── captureHandlers.js
    └── listeners/
        └── index.js
```

## Responsabilités des fichiers

### Popup

| Fichier | Responsabilité |
| --- | --- |
| `popup.js` | Bootstrap : récupère le DOM, monte les vues (statut, paramètres, logs), instancie les handlers, branche les listeners et lance `init()`. |
| `constants.js` | Constantes partagées : actions de message (`ACTION`), libellés de statut (`STATUS`), regex `NO_RECEIVER`. |
| `settings.js` | Paramètres par défaut (`DEFAULT_SETTINGS` : types + catégories + `engineUrl`) + persistance via `chrome.storage.local` (`loadSettings` / `saveSettings`). |
| `state.js` | État partagé du popup : `tabId` de l'onglet actif (`getTabId` / `setTabId`). |
| `core/dom.js` | Récupère et valide les éléments DOM requis (`getDom`), lève une erreur si absents. |
| `core/messaging.js` | Transport vers le background : `sendToBackground` avec retry sur « receiver absent ». |
| `core/tabs.js` | `getActiveTabId` : interroge `chrome.tabs` pour l'onglet actif (`lastFocusedWindow`, fallback `currentWindow`). |
| `utils/async.js` | Utilitaires asynchrones génériques (`sleep`). |
| `ui/status.js` | Vue du statut : `createStatusView(statusEl)` expose `set(text, state)` (pill colorée). |
| `ui/settingsView.js` | Formulaire Paramètres : **URL de l'engine** + bouton *Tester* (vérifie `/health`), filtres de types + **catégories de classification**, auto-scroll, max logs, clear — persiste à chaque changement. |
| `ui/logsView.js` | Liste **chronologique** de logs : tri/insertion par heure de départ, horodatage, **badge de classification**, filtre type/recherche, détail dépliable. |
| `ui/categorySummary.js` | Récapitulatif des compteurs par catégorie (API, Documents, Assets, Third-party, Failed). |
| `services/captureService.js` | Couche service : envoie `START` / `STOP` / `STATUS` / `GET_CAPTURES` au background. |
| `services/engineService.js` | Vérifie la connexion à l'engine (`CHECK_ENGINE` → `/health`) via le background. |
| `handlers/captureHandlers.js` | Orchestration du popup : `init`, `onStart`, `onStop`, polling des captures, mise à jour du compteur et des logs. |
| `listeners/index.js` | Branchement des évènements DOM (`click` start/stop) sur les handlers. |

### Background

| Fichier | Responsabilité |
| --- | --- |
| `background.js` | Point d'entrée : initialise le routeur de messages, les listeners d'interception et reprend les sessions actives (`resumeCaptures`). |
| `background/messaging.js` | Routeur `chrome.runtime.onMessage` → `handleMessage` (`PING`, `START`, `STOP`, `STATUS`, `GET_CAPTURES`, `CLEAR_CAPTURES`, `CHECK_ENGINE`). |
| `background/engine.js` | Client engine : lit `engineUrl` dans `chrome.storage.local`, vérifie `/health` (cache court) et poste chaque requête capturée sur `POST /api/v1/event`. |
| `background/actions.js` | Actions métier : `startCapture`, `stopCapture`, `getStatus`, `getCaptures`, `clearCaptures`, `resumeCaptures`. |
| `background/debugger.js` | Wrappers `chrome.debugger` : `attach`, `detach`, `sendCommand`, `enableNetwork`, `getResponseBody`, `getRequestPostData`, `isAttached`. |
| `background/captures.js` | Store par onglet + suivi des onglets actifs (`ensureCapture`, `getEntry`, `clearRequests`, `isActive`, `markActive`, `restoreActive` via `chrome.storage.session`, `listCaptures`). |
| `background/badge.js` | Badge du bouton d'action : nombre de requêtes capturées par onglet (`updateBadge` / `clearBadge`). |
| `background/timing.js` | Chronologie : `pushEvent` (jalons horodatés), `durationMs`, `buildTiming` (TTFB / durée totale). |
| `background/interception/index.js` | Listeners `chrome.debugger.onEvent` / `onDetach` : dispatch vers le registre, nettoyage à la déconnexion. |
| `background/interception/network.js` | Handlers des évènements CDP `Network.*` : construit le paquet (headers, body, chronologie). |
| `background/interception/registry.js` | Registre `method → handler` (`register` / `getHandler`) : point d'extension pour l'interception. |

### Shared

| Fichier | Responsabilité |
| --- | --- |
| `shared/classification.js` | Couche de classification pure : `classify(capture)` renvoie une catégorie (`api`, `documents`, `assets`, `thirdParty`, `failed`) avec sa décision (`À analyser`, `Ignorer`, `À classifier`, `À conserver`) et une raison. |
| `shared/engine.js` | Constantes engine : `SETTINGS_KEY`, `DEFAULT_ENGINE_URL` (`http://127.0.0.1:8765`), normalisation d'URL et chemins `/health` + `/api/v1/event`. |

### Catégories de classification

| Catégorie | Décision | Contenu |
| --- | --- | --- |
| API | À analyser | application/json, XHR, Fetch, endpoints API. |
| Documents | Ignorer pour l'inférence | HTML, navigation, documents. |
| Assets | Ignorer pour l'inférence | CSS, JS, images, fonts, SVG. |
| Third-party | À classifier | Analytics, publicités, trackers. |
| Failed | À conserver | Requêtes échouées, erreurs réseau. |

Ordre de résolution : `failed` → tracker connu / cross-site → documents → assets → api.

## Modèle de paquet capturé

Chaque requête interceptée est stockée avec cette forme (accessible via l'action
`GET_CAPTURES`) :

```js
{
  requestId, url, method, type,
  request: {
    headers, postData, hasPostData,
    startTimestamp, wallTime
  },
  response: {
    status, statusText, mimeType, protocol,
    remoteIPAddress, remotePort,
    headers, encodedDataLength,
    body, base64Encoded,
    responseTimestamp, timing          // timing brut CDP
  },
  chronology: [                        // jalons ordonnés
    { phase: "request",  timestamp, wallTime, offsetMs: 0 },
    { phase: "response", timestamp, wallTime, offsetMs },
    { phase: "finished", timestamp, wallTime, offsetMs }
  ],
  timing: {
    startTimestamp, responseTimestamp, endTimestamp,
    ttfbMs, totalMs, cdp
  },
  failed: null | { errorText, canceled, blockedReason, timestamp }
}
```

- **Headers** : fusionnés depuis `requestWillBeSent` / `responseReceived` et les
  évènements `*ExtraInfo` (cookies, en-têtes réels).
- **Body** : réponse via `Network.getResponseBody`, corps d'upload via
  `Network.getRequestPostData`.
- **Chronologie** : `chronology` (jalons avec décalage `offsetMs` depuis le départ)
  et `timing` (`ttfbMs`, `totalMs`, `timing` CDP détaillé).

## Intégration engine

Le popup configure l'URL de l'engine (par défaut `http://127.0.0.1:8765`) et
vérifie la connexion via `GET /health` (au chargement, au clic sur *Tester* et à
chaque changement d'URL). Côté background, `background/engine.js` vérifie aussi
`/health` avant l'envoi puis poste chaque requête finalisée (`loadingFinished` /
`loadingFailed`) sur `POST /api/v1/event`.

Le payload envoyé est l'entrée capturée telle quelle, complétée par `method`,
`url` et `status` à la racine — compatible avec les champs lus par
`mimic-engine/src/main.rs` (`method`, `url`, `response.status`).

## Ajouter une interception de paquets

Le registre découple l'écoute CDP des handlers. Pour intercepter un nouvel évènement,
il suffit d'enregistrer un handler — le dispatch, la gestion d'erreur et l'accès au
store sont déjà branchés :

```js
import { register } from "./registry.js";

register("Network.requestWillBeSentExtraInfo", (tabId, params) => {
    // params.requestId, params.headers, ...
});
```

Chaque handler reçoit `(tabId, params)` et peut être `async`. Pour un domaine CDP
autre que `Network`, activer le domaine dans `background/debugger.js` (sur le modèle
de `enableNetwork`) puis enregistrer les méthodes correspondantes.

## Dépannage

- **0 requête alors que la capture est active** : la capture ne voit que les requêtes
  émises **après** le `Start` et sur **l'onglet actif au moment du Start**. Recharge la
  page ou déclenche une action (envoyer un message sur ChatGPT) après avoir démarré.
  Le badge de l'icône affiche le compteur en direct.
- **Vérifier que les évènements arrivent** : `chrome://extensions` → Mimic → *service
  worker* (inspecter). La console logue `[Mimic] background script loaded`,
  `[Mimic] capture started on tab …` puis chaque méthode d'évènement reçue
  (`[Mimic] onEvent: Network.requestWillBeSent`, etc.).
- **Aucun évènement dans la console** : un autre debugger (DevTools) est peut-être déjà
  attaché à l'onglet — ferme DevTools puis relance le Start.
- **Changer le code du background** : clique sur *Reload* de l'extension dans
  `chrome://extensions` (obligatoire après modification du manifest ou du service worker).
