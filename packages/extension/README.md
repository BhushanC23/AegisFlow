# 🔌 AegisAI Chrome Extension

This package contains the frontend and the injection/relay scripts for the **AegisAI Web3 Wallet Guardian** Chrome extension. It is built using React 19, TypeScript, and Vite.

---

## 📁 Package Structure

* **`src/inject.ts`**: The core interceptor script. It runs at `document_start` on the webpage, overrides the global `window.ethereum` object, traps outgoing transactions, and communicates them to the content script.
* **`src/contentScript.ts`**: Acts as a messaging relay, passing intercepted transaction data between the webpage's injected script and the background service worker.
* **`src/background.ts`**: The extension's service worker. It listens for incoming transaction payloads, opens a secure Chrome popup window, and handles inter-process communications.
* **`src/App.tsx`**: The main user interface of the AegisAI popup. It displays the safety assessment fetched from the orchestrator backend and provides a conversational chat module powered by Gemini.

---

## 🛠️ Development & Building

### 1. Install Dependencies
```bash
npm install
```

### 2. Start Vite Development Server
This builds the files and automatically starts watching for code changes to compile them on the fly:
```bash
npm run dev
```

### 3. Build for Production
This bundles and optimizes the files into the `dist/` folder:
```bash
npm run build
```

---

## 🔌 How to Load the Extension in Google Chrome

1. Build the project using `npm run dev` or `npm run build`.
2. Open **Google Chrome** and go to `chrome://extensions/`.
3. In the top-right corner, toggle the **Developer mode** switch **ON**.
4. In the top-left, click **Load unpacked**.
5. Select the **`dist`** folder inside this directory (or select the root `packages/extension` folder if it compiles there).
6. The extension is now loaded and active!

---

## 🧪 Testing Transactions
To test the extension, open the **`mock_dapp.html`** file in your Chrome browser and click the transaction triggers. 

> 💡 **Master Guide:** For complete backend, docker-compose, and environment variable configuration instructions to run this project on any system, please refer to the **[Master README.md](../../README.md)** at the root of this project.
