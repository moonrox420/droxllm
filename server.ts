import express, { Request, Response, NextFunction } from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";

const app = express();
const PORT = 3000;
const DB_PATH = path.join(process.cwd(), "data", "sovereign_db.json");

app.use(express.json({ limit: "50mb" }));

// Helper to guarantee directory creation
function ensureDirectoryExistence(filePath: string): boolean {
  const dirname = path.dirname(filePath);
  if (fs.existsSync(dirname)) {
    return true;
  }
  ensureDirectoryExistence(dirname);
  fs.mkdirSync(dirname);
  return true;
}

// Read database file
function readDB(): any | null {
  try {
    if (!fs.existsSync(DB_PATH)) {
      ensureDirectoryExistence(DB_PATH);
      return null;
    }
    const raw = fs.readFileSync(DB_PATH, "utf-8");
    return JSON.parse(raw);
  } catch (error) {
    console.error("Error reading db", error);
    return null;
  }
}

// Write database file
function writeDB(data: any): boolean {
  try {
    ensureDirectoryExistence(DB_PATH);
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), "utf-8");
    return true;
  } catch (error) {
    console.error("Error writing db", error);
    return false;
  }
}

// -------------------------------------------------------------
// API ENDPOINTS
// -------------------------------------------------------------

// Read state
app.get("/api/db/state", (req: Request, res: Response): void => {
  const db = readDB();
  if (db) {
    res.json(db);
  } else {
    res.status(500).json({ error: "Failed to read database state." });
  }
});

// Save state
app.post("/api/db/state", (req: Request, res: Response): void => {
  const success = writeDB(req.body);
  if (success) {
    res.json({ success: true, message: "Database state synchronized successfully." });
  } else {
    res.status(500).json({ error: "Failed to write database state." });
  }
});

// Scan & Index Simulated/Custom Ingestion pipeline (RAG Engine)
app.post("/api/db/index-file", (req: Request, res: Response): void => {
  const { kbId, file } = req.body;
  const db = readDB();
  if (!db) {
    res.status(500).json({ error: "Database offline" });
    return;
  }

  const kbIndex = db.knowledgeBases.findIndex((k: any) => k.id === kbId);
  if (kbIndex === -1) {
    res.status(404).json({ error: "Knowledge Base not found" });
    return;
  }

  // Pre-process content into logical chunks (Sliding-window context extraction)
  const lineCount = file.content.split("\n").length;
  const chunks: any[] = [];
  const charsPerChunk = 1200; // Expanded for rich code blocks & architectural contexts
  const overlap = 300; // Avoid loss of logical boundaries/sentences
  const text = file.content;
  let cursor = 0;

  while (cursor < text.length) {
    const chunkText = text.substring(cursor, cursor + charsPerChunk);
    const startLine = Math.floor((cursor / text.length) * lineCount) + 1;
    const endLine = Math.floor((Math.min(cursor + chunkText.length, text.length) / text.length) * lineCount) + 1;
    chunks.push({
      text: chunkText,
      startLine,
      endLine,
    });
    
    // Advance by chunk size minus overlap to create a smooth sliding window
    if (cursor + charsPerChunk >= text.length) {
      break;
    }
    cursor += (charsPerChunk - overlap);
  }

  const formattedSize = file.size > 1024 * 1024 
    ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
    : `${(file.size / 1024).toFixed(1)} KB`;

  const newFileIndex = {
    path: file.path,
    name: file.name,
    size: file.size,
    sizeFormatted: formattedSize,
    mime: file.mime || "text/plain",
    chunks: chunks,
  };

  db.knowledgeBases[kbIndex].files.push(newFileIndex);
  db.knowledgeBases[kbIndex].fileCount = db.knowledgeBases[kbIndex].files.length;
  
  // Recalculate size
  const totalSizeBytes = db.knowledgeBases[kbIndex].files.reduce((acc: number, f: any) => acc + f.size, 0);
  db.knowledgeBases[kbIndex].sizeFormatted = totalSizeBytes > 1024 * 1024
    ? `${(totalSizeBytes / (1024 * 1024)).toFixed(1)} MB`
    : `${(totalSizeBytes / 1024).toFixed(1)} KB`;

  writeDB(db);
  res.json({ success: true, file: newFileIndex, kb: db.knowledgeBases[kbIndex] });
});

// Connection Checker & Model Query list for Ollama Host
app.post("/api/ollama/status", async (req: Request, res: Response): Promise<void> => {
  const { url } = req.body;
  if (!url) {
    res.status(400).json({ error: "URL missing" });
    return;
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3500);

    const response = await fetch(`${url}/api/tags`, {
      method: "GET",
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (response.ok) {
      const data: any = await response.json();
      res.json({
        online: true,
        models: data.models || []
      });
    } else {
      res.json({
        online: false,
        error: `Ollama returned status ${response.status}`
      });
    }
  } catch (err: any) {
    res.json({
      online: false,
      error: err.message || "Failed to reach host address."
    });
  }
});

// Chat pipeline handling with true local Ollama execution and RAG integration
app.post("/api/chat", async (req: Request, res: Response): Promise<void> => {
  const { messages, settings, activeKbId, presetPrompt } = req.body;
  
  // Resolve host connection string (defaulting to local host loopback if running in local runtime layout)
  const ollamaHost = settings.ollamaUrl || "http://127.0.0.1:11434";

  // RAG Engine: Search Knowledge Bases for relevant context if an active directory is active
  const lastUserMessage = [...messages].reverse().find((m: any) => m.role === "user");
  const queryText = lastUserMessage ? lastUserMessage.content.toLowerCase() : "";
  
  const snippetsRetrieved: { filePath: string; snippet: string; startLine: number; endLine: number }[] = [];
  
  const db = readDB();
  if (db && activeKbId) {
    const activeKb = db.knowledgeBases.find((k: any) => k.id === activeKbId);
    if (activeKb && queryText) {
      // Simple custom matching ranker using keyword overlaps across all file chunks
      const termWeights = queryText.split(/\s+/).filter((w: string) => w.length > 3);
      
      const chunkScoredList: any[] = [];
      
      activeKb.files.forEach((file: any) => {
        file.chunks.forEach((chunk: any) => {
          let score = 0;
          const textLower = chunk.text.toLowerCase();
          
          termWeights.forEach((term: string) => {
            if (textLower.includes(term)) {
              score += 10;
              // bonus for path matching
              if (file.path.toLowerCase().includes(term)) {
                score += 5;
              }
            }
          });
          
          if (score > 0) {
            chunkScoredList.push({
              filePath: file.path,
              text: chunk.text,
              startLine: chunk.startLine,
              endLine: chunk.endLine,
              score
            });
          }
        });
      });
      
      // Sort by score and take up to 4 highest relevance chunks
      chunkScoredList.sort((a, b) => b.score - a.score);
      chunkScoredList.slice(0, 4).forEach((sc: any) => {
        snippetsRetrieved.push({
          filePath: sc.filePath,
          snippet: sc.text,
          startLine: sc.startLine,
          endLine: sc.endLine
        });
      });
    }
  }

  try {
    // Construct and inject system instructions directly into Ollama execution sequence
    let contextBlock = "";
    if (snippetsRetrieved.length > 0) {
      contextBlock = `\n\n--- COMPRESSION RATIO: SMART STREAMING VECTOR COGNITION EXTRACTS ---\n`;
      snippetsRetrieved.forEach((sr, idx) => {
        contextBlock += `\n[EXTRACT #${idx + 1} - FILE: ${sr.filePath} (Lines ${sr.startLine}-${sr.endLine})]\n${sr.snippet}\n----------------------------\n`;
      });
    }

    const agentTerminalAccessGuideline = settings.agentTerminalAccess
      ? `\n[CRITICAL SANBOX NOTIFICATION]: DIRECT AGENT TERMINAL ACCESS IS PERMITTED AND ENABLED. Any specific troubleshooting sequences, build instructions, or installation steps you provide inside standard markdown code blocks (such as \`\`\`bash, \`\`\`sh, \`\`\`powershell, or \`\`\`cmd) will be automatically compiled, parsed, and executed inside their live terminal shell environments immediately on response load. Suggest smart compiling, testing, or troubleshooting actions when debugging or assembling!`
      : `\nNote: Direct terminal pipe access is currently disabled. Show the user clear CLI command instructions they can copy and execute manually.`;

    const systemPromptText = `
${presetPrompt || "You are DroxLLM, a sovereign local assistant interface."}

${agentTerminalAccessGuideline}

${contextBlock ? `We have used LanceDB disk-vector index to ingest the following contextual workspace files. Reference them directly in your response and analyze them thoroughly as a sovereign local intelligence:` + contextBlock : "No files are currently injected. Chat normally as a local sovereign developer environment."}
`;

    // Format payload cleanly for Ollama's /api/chat interface
    // Prepend system text as a standard system instruction role frame
    const ollamaMessages = [
      { role: "system", content: systemPromptText },
      ...messages.map((m: any) => ({
        role: m.role === "model" ? "assistant" : m.role,
        content: m.content
      }))
    ];

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000); // 60s window for processing larger local prompts

    const resOllama = await fetch(`${ollamaHost}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: settings.activeModel || "llama3.2:3b",
        messages: ollamaMessages,
        stream: false,
        options: {
          temperature: settings.params?.temperature,
          num_ctx: settings.params?.num_ctx,
          seed: settings.params?.seed,
          top_p: settings.params?.top_p,
          repeat_penalty: settings.params?.repeat_penalty
        }
      }),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (!resOllama.ok) {
      const errorText = await resOllama.text();
      throw new Error(`Ollama instance returned an execution fault: ${resOllama.status} - ${errorText}`);
    }

    const data: any = await resOllama.json();
    
    res.json({
      role: "assistant",
      content: data.message?.content || "",
      contextRetrieved: snippetsRetrieved
    });

  } catch (error: any) {
    console.error("Local Ollama execution engine runtime error:", error);
    res.status(500).json({ 
      error: "Sovereign core execution error.", 
      message: error.message || "Could not successfully connect or communicate with local Ollama pipeline service endpoints." 
    });
  }
});

// -------------------------------------------------------------
// REAL TERMINAL EXECUTION ENDPOINT (persistent cwd via exec)
// -------------------------------------------------------------
const { exec } = require("child_process");
let terminalCwd = process.cwd();

app.post("/api/terminal/exec", async (req: Request, res: Response): Promise<void> => {
  const { command } = req.body;
  if (!command) {
    res.status(400).json({ error: "No command provided", output: "" });
    return;
  }

  const trimmed = command.trim();

  // Handle cd specially — change server's cwd so subsequent commands land in the right place
  if (trimmed.toLowerCase().startsWith("cd ")) {
    const target = trimmed.substring(3).trim().replace(/^"(.*)"$/, "$1");
    try {
      process.chdir(target);
      terminalCwd = process.cwd();
      res.json({ output: "", exitCode: 0, error: null, cwd: terminalCwd });
    } catch (e: any) {
      res.json({
        output: `cd : Cannot find path '${target}' because it does not exist.\n`,
        exitCode: 1,
        error: e.message,
        cwd: terminalCwd
      });
    }
    return;
  }

  // For all other commands, run in tracked cwd
  try {
    exec(command, { cwd: terminalCwd, timeout: 30000 }, (error: any, stdout: string, stderr: string) => {
      const output = stdout || stderr || "";
      const exitCode = error ? (error.code || 1) : 0;
      res.json({ output, exitCode, error: error ? error.message : null, cwd: terminalCwd });
    });
  } catch (err: any) {
    res.json({ output: "", exitCode: 1, error: err.message, cwd: terminalCwd });
  }
});

// -------------------------------------------------------------
// VITE OR STATIC BUILD MIDDLEWARE
// -------------------------------------------------------------

async function startServer(): Promise<void> {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req: Request, res: Response): void => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`🚀 DroxLLM server started on http://localhost:${PORT}`);
  });
}

startServer();