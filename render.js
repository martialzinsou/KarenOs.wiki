const fs = require('fs');
const path = require('path');

const diagrams = {
  architecture: `flowchart TB
    subgraph UI["KarenOS - interface SwiftUI"]
        Library["Mes modèles"]
        Store["Boutique"]
        Skills["Compétences"]
        Chat["Vue Chat"]
    end
    subgraph HF["Hugging Face (internet)"]
        API["api/models - recherche + détails"]
        CDN["resolve/main - fichiers .gguf"]
    end
    subgraph Disk["App Support/KarenOS"]
        ModelsDir["Models/*.gguf"]
        Registry["models.json"]
        EngineDir["Engine/llama-b8967/llama-server"]
        SkillsFile["skills.json"]
    end
    subgraph Engine["Processus llama-server (127.0.0.1)"]
        LLM["Modèle GGUF en mémoire"]
    end
    Store -->|"recherche, détails, filtrage gated"| API
    Store -->|"téléchargement avec progression"| CDN
    CDN --> ModelsDir
    Skills --> SkillsFile
    Chat -->|"lit le registre"| Registry
    Chat -->|"lance le moteur"| EngineDir
    EngineDir -.->|"sous-processus"| Engine
    Engine --> LLM
    ModelsDir -.->|"modèle chargé"| LLM`,

  inference: `sequenceDiagram
    participant U as Utilisateur
    participant V as ChatView (UI)
    participant S as ChatService
    participant E as llama-server
    participant M as Modèle GGUF
    Note over V: avant l'envoi
    V->>V: compétence active ? injecte le prompt système
    U->>V: écrit et valide un message
    V->>V: message user + message assistant vide
    V->>S: streamReply(history, baseURL)
    S->>E: POST /v1/chat/completions stream=true
    E->>M: tokenisation + inférence
    loop génération
        M-->>E: token suivant
        E-->>S: événement SSE data:{delta.content}
    end
    E-->>S: [DONE]
    S-->>V: yield du texte token par token
    V-->>U: affichage accumulé`,

  chargement: `sequenceDiagram
    participant V as ChatView
    participant E as EngineManager
    participant P as llama-server
    participant H as /health
    V->>E: load(model)
    E->>E: moteur installé ? sinon téléchargement
    E->>P: lance llama-server -m model.gguf --port N -c 2048
    E->>E: choix d'un port libre
    loop toutes les 0,8 s (max 120 s)
        E->>H: GET /health
        H-->>E: 200 ?
    end
    E-->>V: état Prêt`,

  telechargement: `sequenceDiagram
    participant U as Utilisateur (Boutique)
    participant S as StoreView
    participant HF as Hugging Face
    participant D as DownloadManager
    participant Disk as Models/
    participant R as models.json
    U->>S: recherche (débounce 450 ms)
    S->>HF: GET /api/models?search=...&filter=gguf
    HF-->>S: modèles GGUF triés par téléchargements
    S->>HF: détails /api/models/{id}?blobs=true
    HF-->>S: fichiers, licence, contexte, gated
    U->>S: Installer (version par défaut)
    S->>D: download(resolve/main)
    D-->>S: progression 0→100 %
    D->>Disk: écrit le fichier .gguf
    D->>R: ajoute LocalModel`,

  competences: `flowchart LR
    A["Onglet Compétences"] -->|"créer / éditer"| B["Skill (nom, icône)"]
    B --> C["Rôle"]
    B --> D["Contexte"]
    B --> E["Obligations de résultats"]
    C --> F["assemblage du prompt système"]
    D --> F
    E --> F
    F --> G["skills.json (persistance)"]
    G --> H["SkillStore.activeSkill"]
    H --> I["menu Compétence dans le chat"]
    I --> J["message system en tête d'historique"]
    J --> K["POST /v1/chat/completions"]
    K --> L["n'importe quel modèle chargé"]`
};

const outDir = path.join(__dirname, 'assets');
fs.mkdirSync(outDir, { recursive: true });

async function render(name, src) {
  const json = JSON.stringify({ code: src, mermaid: { theme: 'default' }, type: 'png' });
  const enc = Buffer.from(json, 'utf8').toString('base64url');
  const url = 'https://mermaid.ink/img/' + enc;
  const res = await fetch(url);
  if (!res.ok) throw new Error(name + ' HTTP ' + res.status);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(path.join(outDir, name + '.raw'), buf);
  console.log(name, buf.length + ' bytes');
}

(async () => {
  for (const [name, src] of Object.entries(diagrams)) {
    try { await render(name, src); } catch (e) { console.error('ERREUR', name, e.message); }
  }
})();