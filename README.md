# 🤖 DroxLLM

> **The Definitive Sovereign IDE Interface for Ollama & Dynamic local RAG.**  
> Deep local directory scanning, high-performance chunked indexing, architectural system prompts, and precision LLM parameter dashboards.

---

## 🌌 Introduction

**DroxLLM** is an elegant, full-stack, workspace-integrated interface designed specifically to unify localized intelligence with standard terminal interactions. Built with direct **Ollama integration**, file tree parsing, and offline-first priorities, DroxLLM empowers developers to feed local codebase files directly into LLM prompts via a lightning-fast embedding indexer.

---

## ✨ Features Spotlight

### 🚀 1. Agent Terminal Access (LLM Auto-Piped Buffer)
- **Toggled via Command Palette (`[ACCESS]`)**, this feature is a state-of-the-art diagnostic pipeline.
- When enabled, DroxLLM automatically parses executable code blocks of type `bash`, `sh`, `powershell`, or `cmd` out of the AI response and pipes them directly into active terminal shell buffers instantly.
- Streamlines automated troubleshooting, pre-building, and packaging operations without requiring copy-paste interruptions.

### 💨 2. Fluid Real-Time Chat Stream
- **Dynamic Token-by-Token Rendering**: Simulates an organic, high-speed LLM stream experience.
- Includes a smooth flashing terminal text-character cursor.
- Gives power-users the ability to **"Skip stream effect"** instantly through a floating action toolbar block upon hover.

### 📁 3. Direct Codebase Visualizer & Deep Ingestion (RAG)
- Full visual workspace navigation tree.
- Custom workspace ingestion where blocks of documents or script files are chunked, sorted, and scored to feed active contexts perfectly.
- In-depth, collapsible summary of consulted source code coordinates.

---

## 🛠️ Is Google Gemini Required?  
**No! Google Gen AI is entirely optional.**

DroxLLM features an advanced **Local Emulation Engine** that activates automatically if no `GEMINI_API_KEY` is specified in the environment variables. 
- In simulated offline mode, DroxLLM behaves as a standalone offline sandbox, reproducing RAG index lookups, parameter simulations, and mock replies that reflect your active configuration settings.
- This ensures that you can run, develop, and preview the system locally in 100% offline environments or behind restricted firewalls.
- To enable the live high-fidelity Gemini cloud models, simply define `GEMINI_API_KEY` in your environment.

---

## 💻 Tech Stack & Architecture

- **Frontend**: React 19, Vite, Tailwind CSS (v4), Motion layout animations, Lucide React Icons.
- **Backend**: Express + Vite Middleware with a bundled Node CJS production router.
- **Data Store**: Persistent JSON state driver located in `data/sovereign_db.json`.

---

## 🚀 Quick Setup & Installation

### Option A: Standard Full-Stack Build (Node.js)

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables (Optional)**:
   Create a `.env` file in the root directory:
   ```env
   # Add your key to activate live Gemini models (Optional)
   GEMINI_API_KEY=your_key_here
   ```

3. **Compile and Build the Application**:
   ```bash
   npm run build
   ```

4. **Launch the Server**:
   ```bash
   npm run start
   ```
   *Your browser will load the app instantly at `http://localhost:3000`*

---

### Option B: Zero-Dependency Standalone Windows Executable

For Windows hosts (Windows 10/11), DroxLLM has been pre-packaged into a portable standalone executable. No Node.js runtime, Git Bash, or compiler toolchain is required to deploy.

1. Locate the pre-built binary inside the workspace directory:
   ```
   ./bin/DroxLLM.exe
   ```
2. Simply double-click `DroxLLM.exe` or execute inside your terminal:
   ```cmd
   DroxLLM.exe
   ```
3. It launches the compiled CJS server internally, hosting your local IDE interface cleanly on port `3000`.

---

## 📦 How to Re-Package the Binary (`.exe`)

Should you make custom edits to the frontend views or endpoint controls, you can compile your own standalone Windows binary as follows:

```bash
# 1. Compile client assets and bundle server code
npm run build

# 2. Package into a solid isolated win-x64 binary
npx pkg dist/server.cjs --target node18-win-x64 --out-path ./bin
```

---

## 🤝 Key Highlights of the Codebase

- **`src/types.ts`**: Centralized TypeScript system types including `agentTerminalAccess` parameters.
- **`src/App.tsx`**: State coordinator driving session loads, command palette toggles, and parsing the code blocks matching our terminal pipelines.
- **`src/components/StreamingMessageContent.tsx`**: Modular, high-rate text slice component simulating token-by-token generation speeds with dynamic skip capabilities.
- **`server.ts`**: Serves as the primary Express controller managing database persistency, local embedding simulation indexing, and lazy GoogleGenAI SDK proxies protecting against early startups-crashes.

---
*Created with 💙 inside the Sovereign Cloud Run container sandbox.*
