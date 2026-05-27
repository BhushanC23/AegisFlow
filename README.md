# 🛡️ AegisAI - Smart Web3 Wallet Guardian

AegisAI is a cutting-edge Chrome extension and backend orchestrator designed to act as an active firewall for your Web3 interactions. It intercepts transactions at the provider level, runs real-time EVM dry-run simulations, decodes complex smart contract calldata, and leverages Google's Gemini AI to identify security threat vectors (phishing, wallet drains, unlimited allowances, unverified contracts) before you sign them.

---

## 🚀 Quick Overview
The project is structured as a high-performance monorepo split into two core packages:
1. **`packages/extension`**: A Vite-based React + TypeScript Chrome extension that intercepts transaction requests (`eth_sendTransaction`, `eth_approve`) and displays a premium real-time safety popup with interactive Gemini AI chat support.
2. **`packages/orchestrator`**: An Express + TypeScript backend that simulates transactions on mainnet using **Viem**, decodes transaction ABIs via **Etherscan**, and performs safety assessments using **Google Gemini (gemini-1.5-flash)**.

---

## ⚙️ Prerequisites
Ensure your system has the following installed before proceeding:
- [Node.js](https://nodejs.org/) (v20 or higher recommended)
- [Docker & Docker Compose](https://www.docker.com/) (For the easiest containerized setup)
- A local Redis instance (If running manually without Docker)

You will also need the following API Keys:
1. **Google Gemini API Key**: Get a free key from the [Google AI Studio](https://aistudio.google.com/).
2. **RPC Provider URL**: An Ethereum Mainnet RPC URL (e.g. from [Alchemy](https://www.alchemy.com/), [QuickNode](https://www.quicknode.com/), or [Ankr](https://www.ankr.com/)).
3. **Etherscan API Key**: Get a key from [Etherscan](https://etherscan.io/) to fetch smart contract ABIs dynamically.

---

## 🛠️ How to Run the Project on Another System

### Option A: The Fast Docker Compose Setup (Recommended)
Docker will automatically spin up the orchestrator backend, pull the Redis cache image, configure local networking, and expose the services on port `3001`.

1. **Clone the Repository** and navigate to the project root directory.
2. **Configure Backend Environment Variables**:
   Create a `.env` file in the orchestrator package:
   ```bash
   cp packages/orchestrator/.env.example packages/orchestrator/.env
   ```
   Open `packages/orchestrator/.env` in your text editor and fill in your keys:
   ```env
   PORT=3001
   RPC_URL=https://eth-mainnet.g.alchemy.com/v2/YOUR_ALCHEMY_KEY
   ETHERSCAN_API_KEY=YOUR_ETHERSCAN_API_KEY
   GEMINI_API_KEY=YOUR_GEMINI_API_KEY
   ```
3. **Build & Start Services**:
   Run the following command in the root folder:
   ```bash
   docker-compose up --build
   ```
   This compiles the Node/TypeScript backend into a production multi-stage container and launches a Redis Alpine service.
4. **Deploy the Chrome Extension** (See [Extension Setup](#-extension-setup)).

---

### Option B: The Manual Local Setup (Without Docker)
If you prefer running the code directly on your local system without containers, follow these steps:

#### Step 1: Set up the Redis Cache
Ensure you have Redis running locally on the default port:
```bash
# macOS (using Homebrew)
brew services start redis

# Windows (using WSL or native executable)
redis-server
```

#### Step 2: Run the Orchestrator Backend
1. Open a terminal and navigate to the orchestrator package:
   ```bash
   cd packages/orchestrator
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Configure your `.env` file:
   ```bash
   cp .env.example .env
   # Add your RPC_URL, ETHERSCAN_API_KEY, and GEMINI_API_KEY to this file.
   ```
4. Start the backend in development mode:
   ```bash
   npm run dev
   ```
   The backend orchestrator will start listening at `http://localhost:3001`.

#### Step 3: Run the Chrome Extension
1. Open a new terminal and navigate to the extension package:
   ```bash
   cd packages/extension
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the Vite bundler in watch/development mode:
   ```bash
   npm run dev
   ```
   This will bundle the extension assets and watch for any code updates.

---

## 🔌 Extension Setup (Chrome)
To install the extension in your browser:

1. Open **Google Chrome** and navigate to `chrome://extensions/`.
2. Toggle on **Developer mode** in the top right corner.
3. Click the **Load unpacked** button in the top left.
4. Select the **`dist`** or **`packages/extension`** folder from this project directory.
5. The **AegisAI Guard** extension icon will now appear in your browser bar!

---

## 🧪 Testing the Setup (Mock dApp Playground)
To verify everything is working perfectly:

1. Double-check that your extension is active and the backend orchestrator is running.
2. Open the **`mock_dapp.html`** file in your Google Chrome browser (simply double-click it or drag it into Chrome).
3. The page will auto-detect the AegisAI injected provider.
4. **Test Case 1: Uniswap Swap (Safe)**
   - Click **Trigger Uniswap Swap (Safe)**.
   - The extension will intercept the transaction and prompt AegisAI. You will see a detailed breakdown stating the swap is "Safe" since it interacts with verified protocols.
5. **Test Case 2: Unlimited Approval (Warning)**
   - Click **Trigger Unlimited Approval (Warning)**.
   - AegisAI will immediately intercept the call, flags it as `UNLIMITED_APPROVAL` and `UNVERIFIED_SPENDER`, and warns you about the high risk of asset draining.
6. Interact with the chat assistant directly inside the popup to ask questions like, *"Is Spooky Spender verified?"* or *"What happens if I sign this?"*.

---

## 📁 Repository Structure
```
AI wallet/
├── docker-compose.yml           # Multi-service container launcher (Orchestrator + Redis)
├── mock_dapp.html               # Frontend sandbox to test transaction interceptions
├── PROJECT_WORKFLOW.md          # Visual flowchart, architecture, and step-by-step lifecycle
└── packages/
    ├── extension/               # Chrome Extension React frontend & scripts
    │   ├── src/
    │   │   ├── background.ts    # Background service worker listening for transactions
    │   │   ├── contentScript.ts # Relays messages between page and background
    │   │   ├── inject.ts        # Overrides window.ethereum to intercept Web3 requests
    │   │   └── App.tsx          # Premium React security popup and chat UI
    │   └── package.json
    └── orchestrator/            # Node/Express security reasoning backend
        ├── src/
        │   ├── server.ts        # Main API server entry point
        │   └── services/
        │       ├── simulator.ts # Dry-runs EVM state changes with Viem
        │       ├── abiDecoder.ts# Decodes calldata using Etherscan ABIs
        │       ├── geminiClient.ts# Generates safety analysis & answers user chat using Gemini
        │       └── cache.ts     # Caches ABIs in Redis
        └── package.json
```

> 💡 **Tip:** To get an instant, visual, and highly comprehensive guide of how data flows through this project, please view the [PROJECT_WORKFLOW.md](./PROJECT_WORKFLOW.md) file!
