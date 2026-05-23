import React, { useState, useEffect } from 'react';
import { 
  GitBranch, 
  GitCommit, 
  FileDiff, 
  Check, 
  Sparkles, 
  ChevronRight, 
  History, 
  Merge,
  MessageSquareCode,
  ArrowUpRight,
  RefreshCw,
  FolderMinus,
  FileInput
} from 'lucide-react';
import { KnowledgeBase } from '../types';

interface CommitItem {
  hash: string;
  author: string;
  date: string;
  message: string;
  changes: {
    file: string;
    deletions: string[];
    additions: string[];
  }[];
  aiInsight?: {
    id: string;
    topic: string;
    suggestion: string;
    severity: 'optimal' | 'warning' | 'info';
    applied: boolean;
  };
}

const TEMPLATE_COMMITS: CommitItem[] = [
  {
    hash: '8f27ab9',
    author: 'AI Sovereign Agent',
    date: '2026-05-22 01:05:12',
    message: 'feat: optimize streaming LanceDB vector chunk alignment parameters',
    changes: [
      {
        file: 'server.ts',
        deletions: [
          "const chunk_size = 200;",
          "const result = executeRawIngest(chunk_size);"
        ],
        additions: [
          "const chunk_size = 512; // Enlarge bounds to match modern GGUF models",
          "const result = await streamIngestPipeline(chunk_size, {",
          "  enableSmartFilter: true,",
          "  dimensionMap: 1536",
          "});"
        ]
      },
      {
        file: 'IndexModal.tsx',
        deletions: [
          "console.log('Ingest sequence: ' + kbName);"
        ],
        additions: [
          "console.info('[LANCE_DB] Ingestion session started on path:', kbPath);",
          "addLog('info', 'Executing vector map aligning vectors...');"
        ]
      }
    ],
    aiInsight: {
      id: 'insight-1',
      topic: 'Optimal Vector Overlaps',
      suggestion: 'Enlarging chunk sizing to 512 handles denser code paragraphs. Ensure to inject a sliding overlap boundary of 50 tokens to avoid cutting function declaration parameters.',
      severity: 'optimal',
      applied: false,
    }
  },
  {
    hash: 'de83bc2',
    author: 'nunyahbidniss2590@gmail.com',
    date: '2026-05-21 18:42:01',
    message: 'fix: bypass recursive loops for binary and large node_modules',
    changes: [
      {
        file: 'Workspace.tsx',
        deletions: [
          "const filesToScan = readDirRecursive(path);",
          "for (let file of files) { index(file); }"
        ],
        additions: [
          "const filesToScan = readDirRecursive(path).filter(fn => {",
          "  return !fn.includes('node_modules') && !binaryBlockExcludes.some(ex => fn.endsWith(ex));",
          "});",
          "for (let file of filesToScan) {",
          "  onIndexDroppedFiles(file.name, file.text, file.size);",
          "}"
        ]
      }
    ],
    aiInsight: {
      id: 'insight-2',
      topic: 'Recursion Loop Prevention',
      suggestion: 'This exclusion blocks slow system checks during scanning. Revisit the exclude filter definition to explicitly skip system hidden files like .git as well.',
      severity: 'info',
      applied: true,
    }
  },
  {
    hash: 'a39ffc4',
    author: 'AI Sovereign Agent',
    date: '2026-05-20 14:15:33',
    message: 'perf: accelerate local Ollama REST client timeout handshake fallback',
    changes: [
      {
        file: 'server.ts',
        deletions: [
          "const res = fetch(ollamaUrl + '/api/generate');",
          "if (!res.ok) { alert('No server'); }"
        ],
        additions: [
          "const controller = new AbortController();",
          "const timeoutId = setTimeout(() => controller.abort(), 1800);",
          "try {",
          "  const res = await fetch(ollamaUrl + '/api/tags', { signal: controller.signal });",
          "} catch (e) {",
          "  return { online: false, isLocalhost: ollamaUrl.includes('localhost') };",
          "}"
        ]
      }
    ],
    aiInsight: {
      id: 'insight-3',
      topic: 'Network Bounds Bypass',
      suggestion: 'Sovereign local setups on containerized instances cannot bind directly to local interface client endpoints. The 1800ms abort threshold prevents preview locks.',
      severity: 'warning',
      applied: false,
    }
  }
];

interface GitPortalProps {
  activeKb: KnowledgeBase | null;
}

export default function GitPortal({ activeKb }: GitPortalProps) {
  const [commits, setCommits] = useState<CommitItem[]>(TEMPLATE_COMMITS);
  const [activeCommitIdx, setActiveCommitIdx] = useState(0);
  const [activeFileIdx, setActiveFileIdx] = useState(0);
  const [branch, setBranch] = useState('main');
  const [repoName, setRepoName] = useState('droxllm-local-orchestra');
  
  // Custom suggestion linkage state
  const [isLinkingPrompt, setIsLinkingPrompt] = useState(false);
  const [linkedPrompts, setLinkedPrompts] = useState<Record<string, string>>({
    '8f27ab9': 'Optimal chunk alignment (sliding window prompt)'
  });

  const activeCommit = commits[activeCommitIdx] || commits[0];
  const activeChange = activeCommit.changes[activeFileIdx] || activeCommit.changes[0];

  // Dynamically attach Git commits if KB is modified
  useEffect(() => {
    if (activeKb) {
      setRepoName(activeKb.name.toLowerCase().replace(/\s+/g, '-'));
      // Insert customized base commit
      const baseCommit: CommitItem = {
        hash: 'e69fb20',
        author: 'ai-codegen-agent',
        date: new Date().toISOString().replace('T', ' ').substring(0, 19),
        message: `feat: synchronize vector indexes for workspace ${activeKb.name}`,
        changes: activeKb.files.map(f => ({
          file: f.name,
          deletions: [`// Temporary unpooled contents for: ${f.name}`],
          additions: [
            `// Deep vector mapping aligned under model RAG constraints`,
            `export const ${f.name.replace(/\.[^/.]+$/, "")}Config = {`,
            `  records: ${f.chunks.length},`,
            `  fileSize: "${f.sizeFormatted}",`,
            `  compiledAt: "${new Date().toLocaleTimeString()}"`,
            `};`
          ]
        })).slice(0, 2),
        aiInsight: {
          id: 'insight-kb',
          topic: 'Embedding Pipeline Scans',
          suggestion: 'Knowledge base indices loaded. Link an automated regression prompts model to verify variable types and context overlap alignments when codes undergo edits.',
          severity: 'optimal',
          applied: false
        }
      };
      
      // Merge
      setCommits([baseCommit, ...TEMPLATE_COMMITS]);
      setActiveCommitIdx(0);
      setActiveFileIdx(0);
    }
  }, [activeKb]);

  const toggleApplyInsight = (id: string) => {
    setCommits(prev => prev.map(c => {
      if (c.aiInsight && c.aiInsight.id === id) {
        return {
          ...c,
          aiInsight: {
            ...c.aiInsight,
            applied: !c.aiInsight.applied
          }
        };
      }
      return c;
    }));
  };

  const handleLinkCurrentCommit = () => {
    const customPromptName = prompt("Insert Preset Prompt name to link to this commit:", "Sovereign Context Align");
    if (customPromptName) {
      setLinkedPrompts({
        ...linkedPrompts,
        [activeCommit.hash]: customPromptName
      });
    }
  };

  const generateCommitSummary = () => {
    alert(`💡 Sovereign AI Summarizer Engine:\n\nCommit [${activeCommit.hash}] encompasses file updates to ${activeCommit.changes.map(c => c.file).join(', ')}. The code introduces optimizations around chunk handling and interface parameters. Recommended next pipeline test: Verify server REST timeouts on startup.`);
  };

  return (
    <div className="flex flex-col h-full bg-[#0A0A0A] text-[#E4E4E7] font-sans" id="drox-llm-git-workspace">
      
      {/* Top Banner stats */}
      <div className="flex items-center justify-between p-3 border-b border-[#222222] bg-[#111111] select-none font-mono">
        <div className="flex items-center space-x-2">
          <GitBranch className="w-4 h-4 text-blue-500" />
          <span className="text-xs font-bold uppercase tracking-wider text-zinc-300">Local Git repository synchronization</span>
          <span className="text-[10px] bg-[#1C1C1F] text-blue-400 border border-[#222222] px-1.5 py-0.5 rounded">
            {repoName}
          </span>
          <span className="text-[10px] text-zinc-500">@{branch}</span>
        </div>

        <div className="flex items-center space-x-2 text-[10px]">
          <span className="text-zinc-500">Repository connected:</span>
          <span className="text-emerald-500 font-semibold flex items-center gap-1.5 uppercase">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse inline-block" />
            Active Sync
          </span>
        </div>
      </div>

      <div className="flex-1 grid grid-cols-12 gap-0 overflow-hidden">
        
        {/* PANEL Left (Grid span-4): Commit history logs feed */}
        <div className="col-span-4 border-r border-[#222222] flex flex-col h-full bg-[#0E0E10] overflow-hidden select-none">
          <div className="p-3 bg-[#0A0A0A] border-b border-[#222222] flex items-center justify-between">
            <span className="text-[9px] uppercase tracking-wider font-mono font-bold text-zinc-500 flex items-center gap-1">
              <History className="w-3.5 h-3.5 text-zinc-400" />
              <span>Sovereign Commit ledger ({commits.length})</span>
            </span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[#222222]/50">
            {commits.map((c, idx) => {
              const isActive = activeCommitIdx === idx;
              const hasLinkedPrompt = linkedPrompts[c.hash];
              return (
                <button
                  key={c.hash}
                  onClick={() => {
                    setActiveCommitIdx(idx);
                    setActiveFileIdx(0);
                  }}
                  className={`w-full text-left p-3.5 transition-all text-xs flex flex-col space-y-2 cursor-pointer ${
                    isActive ? 'bg-[#1C1C1F] border-l-2 border-blue-500' : 'hover:bg-zinc-900/40'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-[10px] text-zinc-500">
                    <span className="flex items-center space-x-1.5 font-semibold text-blue-400">
                      <GitCommit className="w-3.5 h-3.5" />
                      <span>{c.hash}</span>
                    </span>
                    <span>{c.date.split(' ')[0]}</span>
                  </div>

                  <p className="text-[#E4E4E7] font-semibold font-sans leading-tight tracking-normal">
                    {c.message}
                  </p>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[9px] font-mono text-zinc-500 lowercase truncate max-width: 120px;">
                      by {c.author.split('@')[0]}
                    </span>
                    
                    {hasLinkedPrompt && (
                      <span className="text-[8px] font-mono font-bold uppercase text-amber-400 bg-amber-500/10 px-1 py-0.5 rounded border border-amber-500/20 max-w: 130px; truncate" title={hasLinkedPrompt}>
                        🔗 {hasLinkedPrompt}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* PANEL Middle (Grid span-5): visual dynamic diff comparisons viewer */}
        <div className="col-span-5 border-r border-[#222222] flex flex-col h-full bg-black overflow-hidden">
          
          {/* List of files affected in this commit */}
          <div className="p-2.5 bg-[#0A0A0A] border-b border-[#222222] flex items-center overflow-x-auto select-none space-x-1.5">
            <span className="text-[9px] text-zinc-500 uppercase font-mono font-bold pr-1">Affected Files:</span>
            {activeCommit.changes.map((ch, idx) => (
              <button
                key={ch.file}
                onClick={() => setActiveFileIdx(idx)}
                className={`flex items-center space-x-1 px-2.5 py-1 rounded text-[10.5px] font-mono border cursor-pointer select-none transition-colors ${
                  activeFileIdx === idx
                    ? 'bg-blue-600/10 border-blue-500/45 text-blue-400 font-semibold'
                    : 'bg-[#1C1C1F] border-[#222222] text-zinc-400 hover:text-white'
                }`}
              >
                <FileDiff className="w-3 h-3" />
                <span>{ch.file}</span>
              </button>
            ))}
          </div>

          {/* Diffs output lists inside stylized rows */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 font-mono select-text text-xs bg-[#070708]">
            <div className="border border-[#222222] rounded overflow-hidden">
              <div className="px-3 py-1 bg-[#111111] border-b border-[#222222] flex items-center justify-between text-[10px] text-zinc-500 select-none">
                <span>diff --git a/{activeChange?.file} b/{activeChange?.file}</span>
                <span className="text-blue-500 font-semibold uppercase font-mono text-[9px]">Local Sandbox Diff</span>
              </div>

              <div className="divide-y divide-zinc-900 leading-relaxed text-[11px] font-mono">
                
                {/* Deletions Red */}
                {activeChange?.deletions.map((delRow, dIdx) => (
                  <div key={`del-${dIdx}`} className="bg-red-950/20 text-red-300 px-3 py-1 flex items-start select-text border-l-2 border-red-600">
                    <span className="w-5 text-red-500 select-none">-</span>
                    <pre className="flex-1 overflow-x-auto whitespace-pre font-mono text-xs">{delRow}</pre>
                  </div>
                ))}

                {/* Additions Green */}
                {activeChange?.additions.map((addRow, aIdx) => (
                  <div key={`add-${aIdx}`} className="bg-emerald-950/20 text-emerald-300 px-3 py-1 flex items-start select-text border-l-2 border-emerald-600">
                    <span className="w-5 text-emerald-500 select-none">+</span>
                    <pre className="flex-1 overflow-x-auto whitespace-pre font-mono text-xs">{addRow}</pre>
                  </div>
                ))}

              </div>
            </div>

            <div className="text-[10px] font-mono text-zinc-650 italic text-center text-zinc-500 select-none">
              End of visual delta compare view.
            </div>
          </div>
        </div>

        {/* PANEL Right (Grid span-3): AI commit helper linkages dashboard */}
        <div className="col-span-3 flex flex-col h-full bg-[#0E0E10] overflow-y-auto p-4 select-none">
          
          {/* AI insights panel */}
          <div className="mb-4">
            <div className="flex items-center space-x-1.5 text-[9px] font-mono tracking-widest text-zinc-500 uppercase font-bold mb-3">
              <Sparkles className="w-3.5 h-3.5 text-blue-500" />
              <span>Sovereign AI review metrics</span>
            </div>

            {activeCommit.aiInsight ? (
              <div className="bg-[#0A0A0A] border border-[#222222] rounded p-3.5 space-y-3.5">
                <div className="flex justify-between items-center select-none text-[10.5px]">
                  <span className="font-bold text-white font-mono bg-[#111111] border border-[#222222] px-2 py-0.5 rounded">
                    ⚡ {activeCommit.aiInsight.topic}
                  </span>
                  <span className={`text-[9px] font-mono uppercase px-1.5 py-0.5 rounded ${
                    activeCommit.aiInsight.severity === 'optimal' ? 'bg-emerald-500/10 text-emerald-400' :
                    activeCommit.aiInsight.severity === 'warning' ? 'bg-amber-500/10 text-amber-400' :
                    'bg-zinc-550/10 text-zinc-400'
                  }`}>
                    {activeCommit.aiInsight.severity}
                  </span>
                </div>

                <p className="text-zinc-400 text-xs font-sans leading-relaxed">
                  {activeCommit.aiInsight.suggestion}
                </p>

                <div className="flex gap-2">
                  <button
                    id="btn-apply-insight-action"
                    onClick={() => toggleApplyInsight(activeCommit.aiInsight!.id)}
                    className={`flex-1 flex items-center justify-center space-x-1 py-1.5 rounded text-[10.5px] font-mono font-bold tracking-wide uppercase cursor-pointer border transition-colors ${
                      activeCommit.aiInsight.applied
                        ? 'bg-emerald-600/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-600/20'
                        : 'bg-blue-600 text-white border-blue-600 hover:bg-blue-500 hover:border-blue-500'
                    }`}
                  >
                    {activeCommit.aiInsight.applied ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>APPLIED SUCCESS</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Apply Suggestion</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="text-[10px] font-mono text-zinc-600 p-2 italic bg-[#0A0A0A] border border-[#222222]/50 rounded mb-4">
                No automatic model insights for this branch state.
              </div>
            )}
          </div>

          <div className="h-px bg-[#222222] my-2" />

          {/* Prompt linkage area */}
          <div className="mb-4">
            <div className="flex items-center space-x-1.5 text-[9px] font-mono tracking-widest text-zinc-500 uppercase font-bold mb-3">
              <MessageSquareCode className="w-3.5 h-3.5 text-amber-400" />
              <span>Prompt linkages</span>
            </div>

            <div className="space-y-3 bg-[#0A0A0A] border border-[#222222] rounded p-3.5 text-xs">
              <p className="text-zinc-400 leading-relaxed text-[10.5px]">
                Link optimized prompt presets or LLM instructions directly to files in this commit to inject automated codegen checks.
              </p>

              {linkedPrompts[activeCommit.hash] ? (
                <div className="border border-zinc-800/60 bg-zinc-900/10 rounded p-2 flex items-center justify-between text-[11px] font-mono text-amber-500">
                  <span className="truncate max-w 140px;">🔗 {linkedPrompts[activeCommit.hash]}</span>
                  <button 
                    onClick={() => {
                      const next = { ...linkedPrompts };
                      delete next[activeCommit.hash];
                      setLinkedPrompts(next);
                    }}
                    className="text-[9px] text-zinc-500 hover:text-red-400 cursor-pointer"
                  >
                    REMOVE
                  </button>
                </div>
              ) : (
                <button
                  id="btn-link-action-presets"
                  onClick={handleLinkCurrentCommit}
                  className="w-full py-1.5 bg-[#1C1C1F] hover:bg-[#27272A] border border-[#222222] text-zinc-300 font-mono text-[10.5px] rounded cursor-pointer flex items-center justify-center space-x-1"
                >
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>PREPEND AI INSTRUCTION</span>
                </button>
              )}
            </div>
          </div>

          {/* Git actions orchestrations */}
          <div>
            <div className="flex items-center space-x-1.5 text-[9px] font-mono tracking-widest text-zinc-500 uppercase font-bold mb-3">
              <Merge className="w-3.5 h-3.5 text-zinc-400" />
              <span>Agent pipeline commands</span>
            </div>

            <div className="space-y-2 select-none">
              <button
                id="btn-git-summarize"
                onClick={generateCommitSummary}
                className="w-full py-1.5 text-[10.5px] font-mono bg-zinc-800 hover:bg-zinc-700/85 text-white border border-[#222222] rounded flex items-center justify-center space-x-1 cursor-pointer transition-all"
              >
                <span>Generate Audit Summary</span>
              </button>

              <button
                id="btn-git-amend"
                onClick={() => {
                  alert("💻 Git CLI Emulator:\n\nRan command: git commit --amend -m 'chore: secure models integration pipeline'");
                }}
                className="w-full py-1.5 text-[10.5px] font-mono bg-black hover:bg-[#111111] text-zinc-400 border border-[#222222] rounded flex items-center justify-center space-x-1 cursor-pointer transition-all"
              >
                <span>Commit Amend (Emulator)</span>
              </button>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
