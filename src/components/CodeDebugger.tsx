import React, { useState, useEffect, useRef } from 'react';
import { 
  Play, 
  Pause, 
  ArrowRight, 
  CornerDownRight, 
  CornerUpLeft, 
  RotateCcw, 
  Bug, 
  Terminal, 
  Variable, 
  ListOrdered, 
  Cpu, 
  FileCode,
  Sparkles,
  Search,
  Check,
  AlertCircle
} from 'lucide-react';
import { KnowledgeBase } from '../types';

interface CodeFile {
  name: string;
  path: string;
  language: string;
  content: string[];
}

interface CodeDebuggerProps {
  activeKb: KnowledgeBase | null;
}

const FALLBACK_FILES: CodeFile[] = [
  {
    name: 'server.ts',
    path: '/src/server.ts',
    language: 'typescript',
    content: [
      "import express from 'express';",
      "",
      "const app = express();",
      "const PORT = 3000;",
      "const aiStore = new Map<string, any>();",
      "",
      "// Middleware routing for local vectors",
      "app.use(express.json());",
      "",
      "app.get('/api/health', (req, res) => {",
      "  console.log('[DEBUG] Connection handshake query received');",
      "  const healthStatus = { status: 'ONLINE', uptime: process.uptime() };",
      "  res.json(healthStatus);",
      "});",
      "",
      "app.post('/api/embeddings/index', async (req, res) => {",
      "  const { originalPath, fileContent } = req.body;",
      "  if (!fileContent) {",
      "    console.error('[ERROR] Cannot construct index of empty sequence');",
      "    return res.status(400).json({ status: 'EMPTY_BODY' });",
      "  }",
      "  ",
      "  const lines = fileContent.split('\\n');",
      "  console.log(`[RAG] Scanning ${originalPath} length: ${fileContent.length}`);",
      "  const dbEmbeddings = await computeLocalEmbedding(lines);",
      "  ",
      "  aiStore.set(originalPath, dbEmbeddings);",
      "  res.json({ status: 'INDEX_CREATED_SUCCESSFULLY', files: 1 });",
      "});",
      "",
      "async function computeLocalEmbedding(chunks: string[]): Promise<number[][]> {",
      "  const dimensions = 1536;",
      "  console.log('[EMBEDDING] Mapping vectors for', chunks.length, 'token spans');",
      "  return chunks.map(() => Array.from({ length: dimensions }, () => Math.random()));",
      "}"
    ]
  },
  {
    name: 'db_worker.go',
    path: '/internal/ingest/db_worker.go',
    language: 'go',
    content: [
      "package ingest",
      "",
      "import (",
      "\t\"fmt\"",
      "\t\"time\"",
      "\t\"sync\"",
      ")",
      "",
      "type LanceDBIngester struct {",
      "\tMu         sync.Mutex",
      "\tActiveJobs int",
      "\tHostUrl    string",
      "}",
      "",
      "func NewIngester(host string) *LanceDBIngester {",
      "\treturn &LanceDBIngester{HostUrl: host, ActiveJobs: 0}",
      "}",
      "",
      "func (in *LanceDBIngester) StreamChunk(file string, codeChamber []byte) error {",
      "\tin.Mu.Lock()",
      "\tin.ActiveJobs++",
      "\tin.Mu.Unlock()",
      "\t",
      "\tfmt.Printf(\"[WORKER] Ingestion starting on sequence: %s\\n\", file)",
      "\tdefer func() {",
      "\t\tin.Mu.Lock()",
      "\t\tin.ActiveJobs--",
      "\t\tin.Mu.Unlock()",
      "\t}()",
      "\t",
      "\tlength := len(codeChamber)",
      "\tif length == 0 {",
      "\t\treturn fmt.Errorf(\"cannot vectorize blank context buffers\")",
      "\t}",
      "\t",
      "\ttime.Sleep(120 * time.Millisecond)",
      "\tfmt.Printf(\"[VECTOR] Extracted total text bytes: %d\\n\", length)",
      "\treturn nil",
      "}"
    ]
  },
  {
    name: 'agent_brain.py',
    path: '/ai/inference/agent_brain.py',
    language: 'python',
    content: [
      "import os",
      "import sys",
      "import json",
      "",
      "class SovereignBrain:",
      "    def __init__(self, model_tag='llama3.2'):",
      "        self.model = model_tag",
      "        self.params = {'temperature': 0.1, 'top_p': 0.85}",
      "        print(f'[INFERENCE] System loaded with sovereign weights: {self.model}')",
      "        ",
      "    def orchestrate_response(self, query, vector_context):",
      "        user_prompt = f'CTX: {vector_context}\\nQuery: {query}'",
      "        print('[AGENTIC_STEP 1] Running semantic matching vector filter')",
      "        ",
      "        if not query:",
      "            sys.stderr.write('[WARNING] Empty instruction prompt passed\\n')",
      "            return 'Blank command received.'",
      "            ",
      "        print('[AGENTIC_STEP 2] Launching autoregressive sampling predictions')",
      "        response = f\"[SOVEREIGN REPLY] Evaluated with {self.model} against: {len(vector_context)} entries.\"",
      "        return response",
      "",
      "if __name__ == '__main__':",
      "    agent = SovereignBrain()",
      "    agent.orchestrate_response('Review my vector storage options', ['lancedb', 'sqlite'])"
    ]
  }
];

export default function CodeDebugger({ activeKb }: CodeDebuggerProps) {
  const [files, setFiles] = useState<CodeFile[]>(FALLBACK_FILES);
  const [selectedFileIdx, setSelectedFileIdx] = useState(0);
  const [breakpoints, setBreakpoints] = useState<Record<string, number[]>>({});
  
  // Running state
  const [currentLine, setCurrentLine] = useState<number | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [variables, setVariables] = useState<Record<string, any>>({});
  const [callStack, setCallStack] = useState<string[]>([]);
  const [debugLogs, setDebugLogs] = useState<{ type: 'log' | 'err' | 'bp' | 'info'; text: string; time: string }[]>([
    { type: 'info', text: 'Sovereign debugger core synchronized. Ready to debug sandbox files.', time: new Date().toLocaleTimeString() }
  ]);
  const [watches, setWatches] = useState<{ expr: string; value: string }[]>([
    { expr: 'process.uptime()', value: '42.27s' },
    { expr: 'this.ActiveJobs', value: '0' }
  ]);
  const [newWatchText, setNewWatchText] = useState('');

  const activeFile = files[selectedFileIdx] || files[0];
  const consoleEndRef = useRef<HTMLDivElement>(null);

  // Sync KBs inside standard file loader
  useEffect(() => {
    if (activeKb && activeKb.files && activeKb.files.length > 0) {
      const kbMapped: CodeFile[] = activeKb.files.map(f => {
        // extract string content
        const combinedContent = f.chunks && f.chunks.length > 0 
          ? f.chunks.map(c => c.text).join('\n')
          : `// Sovereign index chunk of: ${f.name}\n// Size: ${f.sizeFormatted}\n\nexport const indexName = "${activeKb.name}";\n`;
        return {
          name: f.name,
          path: f.path || f.name,
          language: f.name.endsWith('.py') ? 'python' : f.name.endsWith('.go') ? 'go' : f.name.endsWith('.json') ? 'json' : 'typescript',
          content: combinedContent.split('\n')
        };
      });
      setFiles([...kbMapped, ...FALLBACK_FILES]);
      setSelectedFileIdx(0);
      addLog('info', `Integrated files from active knowledge base "${activeKb.name}".`);
    } else {
      setFiles(FALLBACK_FILES);
      setSelectedFileIdx(0);
    }
    resetDebugger();
  }, [activeKb]);

  useEffect(() => {
    if (consoleEndRef.current) {
      consoleEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [debugLogs]);

  // Interval execution simulator
  useEffect(() => {
    let timer: any;
    if (isRunning && currentLine !== null) {
      timer = setInterval(() => {
        stepNext();
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [isRunning, currentLine, selectedFileIdx, breakpoints]);

  const addLog = (type: 'log' | 'err' | 'bp' | 'info', text: string) => {
    setDebugLogs(prev => [...prev, {
      type,
      text,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    }]);
  };

  const toggleBreakpoint = (lineIdx: number) => {
    const filePath = activeFile.path;
    const currentBps = breakpoints[filePath] || [];
    let updated: number[];
    if (currentBps.includes(lineIdx)) {
      updated = currentBps.filter(x => x !== lineIdx);
      addLog('info', `Breakpoint removed on line ${lineIdx + 1}`);
    } else {
      updated = [...currentBps, lineIdx].sort((a,b)=>a-b);
      addLog('bp', `Breakpoint set: ${activeFile.name} (Line ${lineIdx + 1})`);
    }
    setBreakpoints({
      ...breakpoints,
      [filePath]: updated
    });
  };

  const handleStartDebugging = () => {
    if (currentLine === null) {
      setCurrentLine(0);
      updateRuntimeContext(0);
      addLog('info', `Local interactive session started for ${activeFile.name}`);
    }
    setIsRunning(true);
  };

  const handlePause = () => {
    setIsRunning(false);
    addLog('info', `Debugging paused manually.`);
  };

  const resetDebugger = () => {
    setIsRunning(false);
    setCurrentLine(null);
    setVariables({});
    setCallStack([]);
    addLog('info', `Execution state wiped. Workspace components reset.`);
  };

  // Stepping algorithm
  const stepNext = () => {
    if (currentLine === null) {
      setCurrentLine(0);
      updateRuntimeContext(0);
      return;
    }

    const maxLines = activeFile.content.length;
    let next = currentLine + 1;
    
    // Check loop boundaries
    if (next >= maxLines) {
      addLog('info', `Execution completed for ${activeFile.name}`);
      resetDebugger();
      return;
    }

    setCurrentLine(next);
    updateRuntimeContext(next);

    // Breakpoint checker
    const currentBpList = breakpoints[activeFile.path] || [];
    if (currentBpList.includes(next)) {
      setIsRunning(false); // Pause execution
      addLog('bp', `🔔 Hit Breakpoint at ${activeFile.name}:${next + 1}`);
    }
  };

  const stepBack = () => {
    if (currentLine === null || currentLine <= 0) return;
    const prev = currentLine - 1;
    setCurrentLine(prev);
    updateRuntimeContext(prev);
    addLog('info', `Steppes back to line ${prev + 1}`);
  };

  // Evaluates variables and stack simulation based on active program counters
  const updateRuntimeContext = (lineIdx: number) => {
    const lineText = activeFile.content[lineIdx]?.trim() || '';
    
    // Parse types/variables simulations
    const newVars: Record<string, any> = { ...variables };
    const stack: string[] = [`main() at ${activeFile.name}:${lineIdx + 1}`];

    if (activeFile.language === 'typescript') {
      stack.push(`expressDev() line 14`);
      if (lineIdx >= 4) newVars['argv'] = ['node', 'server.ts'];
      if (lineIdx >= 6) newVars['PORT'] = 3000;
      if (lineIdx >= 7) newVars['aiStore'] = `Map(size: ${activeKb ? activeKb.fileCount : 0})`;
      if (lineText.includes('console.log') || lineText.includes('console.error')) {
        const msg = lineText.match(/'(.*?)'/)?.[1] || "Debug payload printed";
        addLog(lineText.includes('error') ? 'err' : 'log', `[console] ${msg}`);
      }
      if (lineIdx >= 33) {
        stack.push(`computeLocalEmbedding() line ${lineIdx + 1}`);
        newVars['dimensions'] = 1536;
      }
    } else if (activeFile.language === 'go') {
      stack.push(`workerPool() line 12`);
      if (lineIdx >= 8) newVars['LanceDBIngester'] = { HostUrl: 'http://localhost:11434', ActiveJobs: isRunning ? 1 : 0 };
      if (lineIdx >= 23) {
        stack.push(`StreamChunk() line ${lineIdx + 1}`);
        newVars['activeJobCount'] = isRunning ? 2 : 1;
      }
      if (lineText.includes('fmt.Printf')) {
        addLog('log', `[stdout] ${lineText.match(/\"(.*?)\"/)?.[1]?.replace('%s', activeFile.name) || "Streaming..."}`);
      }
    } else if (activeFile.language === 'python') {
      stack.push(`SovereignBrain.initialize()`);
      if (lineIdx >= 5) {
        newVars['self'] = { model: 'llama3.2:3b', params: 'T=0.1' };
        newVars['model_tag'] = 'llama3.2:2b';
      }
      if (lineIdx >= 10) {
        stack.push(`orchestrate_response() line ${lineIdx + 1}`);
        newVars['query'] = "Link debugger variable vectors";
        newVars['vector_context'] = ['lancedb', 'sqlite', 'vector-file'];
      }
      if (lineText.includes('print')) {
        addLog('log', `[python] ${lineText.match(/\'(.*?)\'/)?.[1] || "Agent running..."}`);
      }
    }

    setVariables(newVars);
    setCallStack(stack.reverse());

    // Update watches with template valuations
    setWatches([
      { expr: 'process.uptime()', value: `${(lineIdx * 1.45 + 12).toFixed(2)}s` },
      { expr: 'active_file', value: `"${activeFile.name}"` },
      { expr: 'memory_buffer_kb', value: `${(1420 + lineIdx * 15).toFixed(0)} KB` }
    ]);
  };

  const handleAddWatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWatchText.trim()) return;
    setWatches([...watches, { expr: newWatchText.trim(), value: 'optimized' }]);
    setNewWatchText('');
  };

  return (
    <div className="flex flex-col h-full bg-[#0A0A0A] text-[#E4E4E7] font-sans" id="drox-llm-debugging-workspace">
      
      {/* Control Strip */}
      <div className="flex items-center justify-between p-3 border-b border-[#222222] bg-[#111111] select-none">
        <div className="flex items-center space-x-2">
          <Bug className="w-4 h-4 text-emerald-500" />
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-300">Agent Debugger Pipeline</span>
          <div className="h-4 w-px bg-[#222222]" />
          <span className="text-[10px] font-mono bg-zinc-800 text-zinc-400 px-1.5 py-0.5 rounded uppercase">
            {activeFile.language}
          </span>
        </div>

        {/* Action button bar */}
        <div className="flex items-center space-x-1">
          {isRunning ? (
            <button
              id="btn-dbg-pause"
              onClick={handlePause}
              className="p-1.5 bg-yellow-600/10 border border-yellow-700/30 text-yellow-400 hover:bg-yellow-600/25 rounded transition-all cursor-pointer flex items-center space-x-1 text-[10px] font-mono font-medium"
              title="Pause Emulated Code execution"
            >
              <Pause className="w-3.5 h-3.5" />
              <span>PAUSE</span>
            </button>
          ) : (
            <button
              id="btn-dbg-play"
              onClick={handleStartDebugging}
              className="p-1.5 bg-emerald-600/10 border border-emerald-700/30 text-emerald-400 hover:bg-emerald-600/25 rounded transition-all cursor-pointer flex items-center space-x-1 text-[10px] font-mono font-medium"
              title="Resume code execution scan"
            >
              <Play className="w-3.5 h-3.5 flex-shrink: 0;" />
              <span>{currentLine === null ? 'START' : 'RESUME'}</span>
            </button>
          )}

          <button
            id="btn-dbg-step-over"
            onClick={stepNext}
            disabled={isRunning}
            className="p-1.5 text-blue-400 border border-[#222222] bg-[#1C1C1F] hover:bg-[#27272A] disabled:opacity-40 rounded transition-all cursor-pointer flex items-center space-x-1 text-[10px] font-mono"
            title="Step execution to next instructions block"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>STEP</span>
          </button>

          <button
            id="btn-dbg-step-back"
            onClick={stepBack}
            disabled={isRunning || currentLine === null || currentLine === 0}
            className="p-1.5 text-zinc-400 border border-[#222222] hover:bg-[#1C1C1F] disabled:opacity-40 rounded transition-all cursor-pointer flex items-center text-[10px] font-mono"
            title="Rewind execution logic one step"
          >
            <CornerUpLeft className="w-3.5 h-3.5" />
          </button>

          <button
            id="btn-dbg-reset"
            onClick={resetDebugger}
            className="p-1.5 text-red-400 border border-[#222222] hover:bg-red-950/20 rounded transition-all cursor-pointer flex items-center text-[10px] font-mono"
            title="Reset active variable registers and line counters"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Grid: Code view left, debug context info right */}
      <div className="flex-1 grid grid-cols-12 gap-0 overflow-hidden">
        
        {/* Col Left: Files panel & Code editor display */}
        <div className="col-span-8 flex flex-col h-full border-r border-[#222222] overflow-hidden">
          
          {/* File Tab Selector */}
          <div className="flex items-center overflow-x-auto bg-[#0a0a0c] border-b border-[#222222] select-none">
            {files.map((f, idx) => (
              <button
                key={f.path}
                onClick={() => {
                  setSelectedFileIdx(idx);
                  resetDebugger();
                }}
                className={`flex items-center space-x-1.5 px-3 py-2 text-[10px] font-mono border-r border-[#222222] transition-colors cursor-pointer ${
                  selectedFileIdx === idx 
                    ? 'bg-[#1C1C1F] text-blue-400 font-bold border-t border-t-blue-500' 
                    : 'text-zinc-500 hover:bg-[#111111] hover:text-zinc-300'
                }`}
              >
                <FileCode className="w-3 h-3 flex-shrink: 0;" />
                <span>{f.name}</span>
              </button>
            ))}
          </div>

          {/* Line by line viewer matching breakpoint column */}
          <div className="flex-1 overflow-y-auto font-mono text-xs select-text bg-[#070708] p-4 p-l-0">
            <div className="min-w-full inline-block">
              {activeFile.content.map((lineText, idx) => {
                const isCurrent = currentLine === idx;
                const hasBreakpoint = (breakpoints[activeFile.path] || []).includes(idx);
                
                return (
                  <div 
                    key={idx} 
                    className={`flex items-start min-height: 22px; group w-full ${isCurrent ? 'bg-[#1e1c14] border-l-2 border-yellow-500' : 'hover:bg-zinc-900/40'}`}
                  >
                    {/* Gutter: breakpoint area and line indices */}
                    <div className="w-10 flex-shrink: 0; flex items-center justify-between select-none pr-3 pl-1 font-mono text-[10px] text-zinc-600">
                      
                      {/* Breakpoint click dot */}
                      <button
                        onClick={() => toggleBreakpoint(idx)}
                        className="w-3 h-3 flex items-center justify-center cursor-pointer text-center"
                      >
                        {hasBreakpoint ? (
                          <span className="w-2.5 h-2.5 bg-red-500 rounded-full inline-block shadow-[0_0_8px_rgb(239,68,68)] animate-pulse" />
                        ) : (
                          <span className="w-2.5 h-2.5 rounded-full border border-red-900/30 group-hover:bg-red-500/10 opacity-0 group-hover:opacity-100 transition-opacity inline-block" />
                        )}
                      </button>

                      {/* Line Number */}
                      <span className="w-5 text-right font-mono text-zinc-600">{idx + 1}</span>
                    </div>

                    {/* Step current pointer cursor */}
                    <div className="w-4 flex text-center justify-center pt-0.5 select-none text-yellow-500">
                      {isCurrent && <ArrowRight className="w-3 h-3 fill-yellow-500 animate-bounce" />}
                    </div>

                    {/* Code Statement Code text line */}
                    <pre className={`flex-1 overflow-x-auto whitespace-pre font-mono text-[11.5px] pl-1 leading-relaxed ${
                      isCurrent ? 'text-white' : 'text-zinc-400'
                    }`}>
                      {lineText || ' '}
                    </pre>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Col Right: Debug values inspector dashboards */}
        <div className="col-span-4 flex flex-col h-full bg-[#0E0E10] overflow-y-auto">
          
          {/* Section 1: Memory registers variables */}
          <section className="p-3.5 border-b border-[#222222]">
            <div className="flex items-center space-x-1.5 text-[9px] font-mono tracking-widest text-zinc-500 uppercase font-bold mb-3">
              <Variable className="w-3.5 h-3.5 text-blue-500" />
              <span>Locals & Registers</span>
            </div>

            {Object.keys(variables).length === 0 ? (
              <div className="text-[10px] font-mono text-zinc-600 p-2 italic bg-[#0A0A0A] rounded border border-[#222222]/50">
                Register index empty. Run program to map variables.
              </div>
            ) : (
              <div className="space-y-1.5 bg-[#0A0A0A] border border-[#222222] rounded p-2 text-[11px] font-mono">
                {Object.entries(variables).map(([k, v]) => (
                  <div key={k} className="flex justify-between items-start border-b border-[#222222]/40 pb-1.5 last:border-0 last:pb-0">
                    <span className="text-blue-400 font-semibold">{k}:</span>
                    <span className="text-zinc-400 text-right truncate max-width: 160px;" title={typeof v === 'object' ? JSON.stringify(v) : String(v)}>
                      {typeof v === 'object' ? JSON.stringify(v) : String(v)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Section 2: Watched Expressions */}
          <section className="p-3.5 border-b border-[#222222]">
            <div className="flex items-center space-x-1.5 text-[9px] font-mono tracking-widest text-zinc-500 uppercase font-bold mb-3.5">
              <Cpu className="w-3.5 h-3.5 text-zinc-400" />
              <span>Watch Expressions</span>
            </div>

            <div className="space-y-2">
              <form onSubmit={handleAddWatch} className="flex gap-1.5 select-none">
                <input
                  type="text"
                  placeholder="Insert watch, e.g. err"
                  value={newWatchText}
                  onChange={(e) => setNewWatchText(e.target.value)}
                  className="flex-1 bg-black border border-[#222222] rounded px-2 py-1 text-[10px] font-mono focus:outline-none focus:border-blue-500/50 text-white"
                />
                <button
                  type="submit"
                  className="bg-[#1C1C1F] hover:bg-[#27272A] text-zinc-300 font-semibold text-[10px] px-2.5 rounded border border-[#222222] cursor-pointer"
                >
                  ADD
                </button>
              </form>

              <div className="bg-[#0A0A0A] border border-[#222222] rounded p-1.5 space-y-1 text-[10.5px] font-mono">
                {watches.map(w => (
                  <div key={w.expr} className="flex justify-between border-b border-[#222222]/20 pb-1 last:border-0 last:pb-0">
                    <span className="text-zinc-500">{w.expr}</span>
                    <span className="text-emerald-400 font-medium">{w.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Section 3: Call Stack */}
          <section className="p-3.5 border-b border-[#222222]">
            <div className="flex items-center space-x-1.5 text-[9px] font-mono tracking-widest text-zinc-500 uppercase font-bold mb-3">
              <ListOrdered className="w-3.5 h-3.5 text-orange-400" />
              <span>Thread Call Stack</span>
            </div>

            {callStack.length === 0 ? (
              <div className="text-[10px] font-mono text-zinc-600 p-2 italic bg-[#0A0A0A] rounded border border-[#222222]/50">
                Stack frames unallocated.
              </div>
            ) : (
              <div className="space-y-1">
                {callStack.map((frame, fidx) => (
                  <div 
                    key={fidx}
                    className={`p-1.5 font-mono text-[10px] rounded border transition-colors flex items-center space-x-1.5 ${
                      fidx === 0 
                        ? 'bg-blue-600/10 border-blue-500/30 text-white' 
                        : 'bg-[#0A0A0A] border-[#222222] text-zinc-500'
                    }`}
                  >
                    <CornerDownRight className="w-3 h-3 flex-shrink: 0;" />
                    <span className="truncate">{frame}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Embedded Terminal logger inside debug panel */}
      <div className="h-40 border-t border-[#222222] bg-[#070708] flex flex-col font-mono text-xs select-text">
        <div className="p-2 border-b border-[#222222] bg-[#0A0A0A] flex items-center justify-between select-none">
          <div className="flex items-center space-x-1.5 text-[9px] uppercase tracking-wide text-zinc-500 font-mono font-bold">
            <Terminal className="w-3.5 h-3.5" />
            <span>Diagnostic Console output log</span>
          </div>
          <button 
            onClick={() => setDebugLogs([])}
            className="text-[9px] hover:text-[#E4E4E7] text-zinc-600 font-mono cursor-pointer"
          >
            CLEAR LOG
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 space-y-1 font-mono text-[11px] leading-relaxed">
          {debugLogs.map((log, lidx) => (
            <div key={lidx} className="flex items-start tracking-normal">
              <span className="text-zinc-600 text-[10px] select-none pr-2.5 pt-0.5">{log.time}</span>
              <span className={`font-mono ${
                log.type === 'err' ? 'text-red-400 font-bold' : 
                log.type === 'bp' ? 'text-amber-400 font-semibold' : 
                log.type === 'info' ? 'text-zinc-400 font-medium bg-[#111111] px-1 rounded border border-zinc-850/50' : 
                'text-[#e4e4e7]/90'
              }`}>{log.text}</span>
            </div>
          ))}
          <div ref={consoleEndRef} />
        </div>
      </div>
    </div>
  );
}
