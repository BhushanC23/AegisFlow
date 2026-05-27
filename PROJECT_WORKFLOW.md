# 🗺️ AegisAI - Project Architecture & Workflow Guide

This document provides a highly visual, comprehensive breakdown of how **AegisAI** intercepts, simulates, reasons, and presents Web3 transaction diagnostics to users.

---

## 🌟 Visual Workflow Architecture

This diagram illustrates the core components and how they interact in real-time when a user initiates a transaction on a decentralized application (dApp).

```mermaid
graph TD
    %% Define Styles
    classDef dApp fill:#1E293B,stroke:#38BDF8,stroke-width:2px,color:#fff;
    classDef ext fill:#3B0764,stroke:#C084FC,stroke-width:2px,color:#fff;
    classDef backend fill:#0F172A,stroke:#10B981,stroke-width:2px,color:#fff;
    classDef provider fill:#451A03,stroke:#F59E0B,stroke-width:2px,color:#fff;
    classDef ai fill:#022C22,stroke:#34D399,stroke-width:2px,color:#fff;

    %% Components
    dApp[🌐 Mock dApp / Web3 Site]:::dApp
    
    subgraph Extension Sandbox
        Inject[💉 inject.ts <br> Overrides window.ethereum]:::ext
        Content[📡 contentScript.ts <br> Relay Bridge]:::ext
        Background[⚙️ background.ts <br> Service Worker]:::ext
        UI[💻 App.tsx <br> Premium React Popup & Chat]:::ext
    end
    
    subgraph Orchestrator Backend
        Server[🔌 server.ts <br> Express Port: 3001]:::backend
        Sim[⚡ simulator.ts <br> EVM Viem Simulation]:::backend
        Decoder[🔍 abiDecoder.ts <br> ABI Calldata Decoder]:::backend
        Gemini[🤖 geminiClient.ts <br> Gemini Security reasoning]:::backend
        Cache[(💾 Redis Cache <br> Port 6379)]:::backend
    end
    
    RPC[⛓️ Ethereum Mainnet RPC]:::provider
    Etherscan[🌐 Etherscan API]:::provider
    GeminiAPI[🧠 Google Gemini 1.5 Flash API]:::ai

    %% Data Flow Connections
    dApp -->|1. Request Tx <br> eth_sendTransaction| Inject
    Inject -->|2. Intercept & Hold| Content
    Content -->|3. Relay request| Background
    Background -->|4. Trigger & Launch| UI
    UI -->|5. POST /api/analyze| Server
    
    Server -->|6. Run dry-run| Sim
    Sim -->|State check| RPC
    
    Server -->|7. Fetch contract ABI| Decoder
    Decoder -->|Check Cache| Cache
    Decoder -->|Fallback Fetch| Etherscan
    
    Server -->|8. Request Safety Verdict| Gemini
    Gemini -->|Zero-temp analysis| GeminiAPI
    
    GeminiAPI -->|9. Structured JSON Report| Server
    Server -->|10. Return Assessment| UI
    
    UI -->|11. Display warning / Chat QA| dApp
```

---

## 🔄 The Step-by-Step Transaction Lifecycle

### 1. Interception Phase
1. The **dApp** (e.g., Uniswap, or a phishing site) calls standard Web3 wallet triggers, such as `window.ethereum.request({ method: 'eth_sendTransaction', params: [...] })`.
2. **`inject.ts`** has already run before the page loaded. It overrides the global `window.ethereum` object. Instead of forwarding the request directly to MetaMask, it **intercepts** the payload and places the promise in a pending queue.
3. The intercepted transaction is relayed via window message passing to **`contentScript.ts`**, which forwards it to the browser's background service worker (**`background.ts`**).

### 2. Launching the Firewall
1. **`background.ts`** receives the transaction payload.
2. It immediately launches a highly responsive Chrome extension window popup (**`App.tsx`**).
3. The promise in the dApp remains in a **pending/paused state** while the user reviews the safety diagnostics.

### 3. Backend Orchestration & Simulation
Once the extension popup (`App.tsx`) loads, it sends the raw transaction details to the local orchestrator backend (`POST /api/analyze`):
1. **Calldata Decoding**: **`abiDecoder.ts`** checks if the contract ABI is in the **Redis Cache**. If it's a new contract, it uses the **Etherscan API** to fetch the verified ABI, parses the method signatures, and decodes the exact arguments (e.g. "Approving 999,999 USDC to Spender").
2. **State Simulation**: **`simulator.ts`** connects to the **Ethereum Mainnet RPC** via **Viem**. It performs a virtual dry-run of the transaction on the latest block state to determine precisely what token and gas balance changes will occur if signed.
3. **AI Security Reasoning**: **`geminiClient.ts`** consolidates the decoded arguments and simulated state changes. It crafts a strict system-instructed prompt for **Google Gemini 1.5 Flash**. Gemini evaluates risk patterns (e.g. unlimited ERC20 approvals to unverified addresses, transfers to blacklisted contracts) and returns a structured JSON containing a:
   - **Safety Rating**: `Safe` (verified/known protocols), `Warning` (high slippage, young contracts), or `Critical` (immediate drain/phishing signatures).
   - **Hazard Flags**: Tags like `UNLIMITED_APPROVAL`, `UNVERIFIED_CONTRACT`.
   - **Explanation**: A 2-3 sentence beginner-friendly plain English explanation of what will happen.
   - **Actionable Recommendations**: Bullet points guiding the user.

### 4. Interactive Resolution
1. The extension UI (**`App.tsx`**) displays a premium safety warning panel with vibrant, dynamic colors corresponding to the risk level (`Safe` = Green, `Warning` = Amber, `Critical` = Red).
2. The user can talk directly to **AegisAI** using the inline chat interface. Questions like *"Why does Uniswap need this allowance?"* or *"Who is the spender?"* are sent to `POST /api/chat`, where Gemini contextualizes the transaction data to provide tailored answers.
3. **User Action**:
   - **Approve**: The extension releases the paused promise, and the transaction is forwarded to the main wallet (e.g., MetaMask) for signature.
   - **Reject / Close**: The extension rejects the promise with an error, canceling the transaction safely.

---

## 📦 Component Responsibility Matrix

| Package / File | Primary Purpose | Tech Stack / Tooling |
| :--- | :--- | :--- |
| **`packages/extension`** | Chrome Extension Front-end & Inject Bridge | React, TypeScript, Vite, Chrome APIs |
| ├── `inject.ts` | Intercepts Web3 calls at the window object level. | Raw JavaScript |
| ├── `contentScript.ts` | Passes messages between the page and extension background. | Chrome Content API |
| ├── `background.ts` | Listens for events and spins up the popup window. | Chrome Service Worker |
| └── `App.tsx` | Visual dashboard for analysis and live Gemini Q&A chat. | React, CSS, Fetch API |
| **`packages/orchestrator`** | Security analysis & data integration server | Node.js, Express, TypeScript |
| ├── `server.ts` | Host API routes (`/api/analyze` and `/api/chat`). | Express |
| ├── `services/simulator.ts` | Executes dry-runs on Ethereum mainnet state. | Viem, EVM |
| ├── `services/abiDecoder.ts` | Pulls verified ABIs and parses calldata variables. | Etherscan API |
| ├── `services/geminiClient.ts`| Generates structured threat analysis and handles conversational QA. | Google Generative AI, Gemini |
| └── `services/cache.ts` | Caches contract ABIs to avoid Etherscan rate limits. | Redis client |
| **`docker-compose.yml`** | Compiles, links, and runs backend + cache services. | Docker, Docker-compose |
| **`mock_dapp.html`** | Web3 sandbox to test safe/dangerous transactions. | HTML5, JavaScript |

---

## 🔒 Security Architecture: The Multi-Layer Defense

AegisAI does not rely on a single defensive method. Instead, it operates on a **three-tier security system**:

```
           +---------------------------------------------+
           |           Level 1: Static Rules             |
           |  (Heuristics: limits, basic flag checks)    |
           +----------------------+----------------------+
                                  |
                                  v
           +----------------------+----------------------+
           |         Level 2: Live EVM Simulation        |
           |     (Viem: Dry-runs state & balance checks) |
           +----------------------+----------------------+
                                  |
                                  v
           +----------------------+----------------------+
           |       Level 3: Cognitive reasoning          |
           |     (Gemini AI: Deep threat analysis)       |
           +---------------------------------------------+
```

1. **Static Heuristics**: Immediate detection of classic red flags (e.g. transfer requests on non-payable methods, extremely high values).
2. **EVM Simulation (State Changes)**: Tells you what *actually* changes. Phishing pages can change their UI to lie, but the simulated smart contract execution on mainnet never lies.
3. **Cognitive reasoning (Gemini API)**: Translates technical raw data into friendly advice and answers user questions, bridging the gap between Web3 complexity and beginner safety.
