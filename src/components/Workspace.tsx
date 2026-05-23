import React, { useState, useRef, useEffect } from 'react';
import { 
  Paperclip, 
  ArrowUp, 
  RefreshCw, 
  Sparkles, 
  FolderGit2, 
  FileText, 
  ExternalLink,
  Download,
  Terminal,
  FileCode,
  Check,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Bug,
  GitBranch,
  MessageSquare,
  ChevronLeft,
  ChevronRight
} 
from 'lucide-react';
import { ChatMessage, AppSettings, KnowledgeBase } from '../types';
import CodeDebugger from './CodeDebugger';
import GitPortal from './GitPortal';
import TerminalShell from './TerminalShell';
import StreamingMessageContent from './StreamingMessageContent';

interface WorkspaceProps {
  messages: ChatMessage[];
  settings: AppSettings;
  activeKbId: string | null;
  knowledgeBases: KnowledgeBase[];
  onUpdateSettings: (settings: Partial<AppSettings>) => void;
  onSendMessage: (content: string, attachedFiles?: { name: string; size: number }[]) => void;
  isGenerating: boolean;
  onExport: (format: 'json' | 'md') => void;
  onIndexDroppedFiles: (name: string, content: string, size: number) => Promise<void>;
  sidebarLeftOpen: boolean;
  sidebarRightOpen: boolean;
  onToggleLeftSidebar: () => void;
  onToggleRightSidebar: () => void;
}

export default function Workspace({
  messages,
  settings,
  activeKbId,
  knowledgeBases,
  onUpdateSettings,
  onSendMessage,
  isGenerating,
  onExport,
  onIndexDroppedFiles,
  sidebarLeftOpen,
  sidebarRightOpen,
  onToggleLeftSidebar,
  onToggleRightSidebar,
}: WorkspaceProps) {
  const [inputText, setInputText] = useState('');
  const [checkingConn, setCheckingConn] = useState(false);
  const [connStatus, setConnStatus] = useState<'online' | 'offline' | 'checking'>('offline');
  const [connError, setConnError] = useState<string | null>(null);
  const [isLocalhostAlert, setIsLocalhostAlert] = useState(false);
  
  // Drag and drop ingestion states
  const [isDragging, setIsDragging] = useState(false);
  const [ingestingFile, setIngestingFile] = useState<string | null>(null);
  const [ingestProgress, setIngestProgress] = useState(0);

  // Expanded context states for chat messages
  const [expandedContextId, setExpandedContextId] = useState<string | null>(null);

  // Copied code text feedback states
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Active workspace tab selection
  const [activeTab, setActiveTab] = useState<'chat' | 'debugger' | 'git' | 'terminal'>('chat');
  const [activeDropdown, setActiveDropdown] = useState<'file' | 'edit' | 'view' | 'options' | 'diagnostics' | null>(null);

  // Split-pane Resizable Terminal settings
  const [isTerminalOpen, setIsTerminalOpen] = useState(true); // default drop down setting is open
  const [terminalHeight, setTerminalHeight] = useState(385); // defaults to alignment with yellow line
  const [isResizing, setIsResizing] = useState(false);

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;
      const workspaceBody = document.getElementById('workspace-body');
      if (workspaceBody) {
        const rect = workspaceBody.getBoundingClientRect();
        const relativeY = e.clientY - rect.top;
        const bounded = Math.max(120, Math.min(relativeY, rect.height - 100));
        setTerminalHeight(bounded);
      }
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    if (isResizing) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing]);

  const insertToTerminal = (text: string) => {
    const event = new CustomEvent('insert-terminal-command', {
      detail: { command: text.trim() }
    });
    window.dispatchEvent(event);
    if (!isTerminalOpen) {
      setIsTerminalOpen(true);
    }
  };

  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeKb = knowledgeBases.find(k => k.id === activeKbId);

  // Scroll to bottom when messages list size changes
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isGenerating, ingestingFile]);

  // Check Connection on load or edit
  useEffect(() => {
    handleCheckConnection();
  }, [settings.ollamaUrl]);

  // Handle cross-component tab switching from Command Palette
  useEffect(() => {
    const handleSwitchTab = (e: Event) => {
      const customEvent = e as CustomEvent<{ tab: 'chat' | 'debugger' | 'git' | 'terminal' }>;
      if (customEvent.detail && customEvent.detail.tab) {
        setActiveTab(customEvent.detail.tab);
        if (customEvent.detail.tab === 'terminal') {
          setIsTerminalOpen(true);
        }
      }
    };
    window.addEventListener('switch-workspace-tab', handleSwitchTab);
    return () => {
      window.removeEventListener('switch-workspace-tab', handleSwitchTab);
    };
  }, []);

  const handleCheckConnection = async () => {
    setCheckingConn(true);
    setConnStatus('checking');
    setConnError(null);
    setIsLocalhostAlert(false);

    try {
      const response = await fetch('/api/ollama/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: settings.ollamaUrl })
      });
      const data = await response.json();
      if (data.online) {
        setConnStatus('online');
      } else {
        setConnStatus('offline');
        setConnError(data.error || "Failed to establish socket pipeline.");
        if (data.isLocalhost) {
          setIsLocalhostAlert(true);
        }
      }
    } catch (err: any) {
      setConnStatus('offline');
      setConnError(err.message || "Failed client handshake");
    } finally {
      setCheckingConn(false);
    }
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputText.trim() || isGenerating) return;
    onSendMessage(inputText.trim());
    setInputText('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  // Drag over handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    if (!activeKbId) {
      alert("⚠️ Sovereign Action Blocked: Please select or create an Active Knowledge Base directory on the Left Sidebar first in order to index files.");
      return;
    }

    const files = e.dataTransfer.files;
    if (files.length > 0) {
      await processLocalFilesAndIngest(files);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!activeKbId) {
      alert("⚠️ Sovereign Action Blocked: Please select or create an Active Knowledge Base directory on the Left Sidebar first in order to index files.");
      return;
    }
    const files = e.target.files;
    if (files && files.length > 0) {
      await processLocalFilesAndIngest(files);
    }
  };

  const processLocalFilesAndIngest = async (files: FileList) => {
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      setIngestingFile(file.name);
      setIngestProgress(10);

      // Simulate step of Go-based streaming vector pipeline
      await new Promise(resolve => setTimeout(resolve, 300));
      setIngestProgress(40); // scan recursive pipeline matching smart filter
      
      const fileText = await file.text();
      await new Promise(resolve => setTimeout(resolve, 300));
      setIngestProgress(75); // disk -> RAM socket chunks stream
      
      await onIndexDroppedFiles(file.name, fileText, file.size);
      await new Promise(resolve => setTimeout(resolve, 200));
      setIngestProgress(100);
      
      setIngestingFile(null);
    }
  };

  const copyCode = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  // Helper to compile and structure text contents into beautiful code block lists and items
  const renderMessageContent = (content: string) => {
    // Regex splits text into plain texts and Code Blocks (delimited by ```)
    const segments = content.split(/```/g);
    
    return segments.map((seg, idx) => {
      const isCodeBlock = idx % 2 === 1;
      
      if (isCodeBlock) {
        // extract language name and actual lines
        const firstLineEnd = seg.indexOf('\n');
        let lang = 'code';
        let code = seg;
        if (firstLineEnd !== -1) {
          lang = seg.substring(0, firstLineEnd).trim() || 'code';
          code = seg.substring(firstLineEnd + 1);
        }
        
        const blockId = `code-block-${idx}`;

        return (
          <div key={idx} className="my-3 rounded border border-[#222222] overflow-hidden bg-[#121214] shadow-lg shadow-black/60 font-mono text-[11.5px] select-text">
            <div className="flex items-center justify-between px-3 py-1.5 bg-[#1C1C1F] border-b border-[#222222] select-none text-[9px] uppercase tracking-wider text-[#71717A]">
              <span className="flex items-center space-x-1.5 font-semibold text-blue-400">
                <FileCode className="w-3.5 h-3.5" />
                <span>{lang}</span>
              </span>
              
              <div className="flex items-center space-x-2.5">
                <button
                  type="button"
                  onClick={() => insertToTerminal(code)}
                  className="hover:text-blue-400 font-medium cursor-pointer transition-colors flex items-center space-x-1.5 text-blue-400/95"
                  title="Run directly in the selected terminal shell with smart OS compatibility"
                >
                  <Terminal className="w-3 h-3 text-blue-400" />
                  <span>Insert Terminal</span>
                </button>
                <span className="text-zinc-700">|</span>
                <button
                  id={`btn-copy-${blockId}`}
                  type="button"
                  onClick={() => copyCode(code, blockId)}
                  className="hover:text-blue-400 font-medium cursor-pointer transition-colors flex items-center space-x-1"
                >
                  {copiedId === blockId ? <Check className="w-2.5 h-2.5 text-emerald-400" /> : <Download className="w-2.5 h-2.5" />}
                  <span>{copiedId === blockId ? 'COPIED' : 'COPY'}</span>
                </button>
              </div>
            </div>
            <pre className="p-3.5 overflow-x-auto text-[#E4E4E7] leading-relaxed whitespace-pre font-mono select-text" style={{ fontFeatureSettings: '"liga"' }}>
              {code}
            </pre>
          </div>
        );
      } else {
        // Plain text with line breaks and markdown format simulation
        const lines = seg.split('\n');
        return (
          <div key={idx} className="space-y-1 select-text">
            {lines.map((line, lidx) => {
              // Header simulation
              if (line.startsWith('# ')) {
                return <h1 key={lidx} className="text-base text-white font-semibold pt-1 pb-1 font-sans">{line.substring(2)}</h1>;
              }
              if (line.startsWith('## ')) {
                return <h2 key={lidx} className="text-sm text-blue-400 font-semibold pt-1 pb-0.5">{line.substring(3)}</h2>;
              }
              if (line.startsWith('### ')) {
                return <h3 key={lidx} className="text-xs text-white uppercase tracking-wider font-semibold pt-1 pb-0.5 font-mono">{line.substring(4)}</h3>;
              }
              // Bullet item simulation
              if (line.trim().startsWith('- ') || line.trim().startsWith('* ')) {
                return (
                  <li key={lidx} className="list-disc pl-2 ml-4 text-xs leading-relaxed text-[#E4E4E7]/90 py-0.5 animate-fadeIn">
                    {parseBoldItalic(line.trim().substring(2))}
                  </li>
                );
              }
              // Normal text
              return (
                <p key={lidx} className="text-xs leading-relaxed text-[#E4E4E7]/90 py-0.5 min-h-[1em]">
                  {parseBoldItalic(line)}
                </p>
              );
            })}
          </div>
        );
      }
    });
  };

  // Simple parser to render bold (**text**) or italic (*text*) inside text
  const parseBoldItalic = (text: string) => {
    return text.split(/(\*\*.*?\*\*|`.*?`)/).map((part, index) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={index} className="text-white font-semibold">{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith('`') && part.endsWith('`')) {
        return <code key={index} className="bg-[#1C1C1F] px-1.5 py-0.5 rounded border border-[#222222] text-[10.5px] font-mono mx-0.5 text-blue-400">{part.slice(1, -1)}</code>;
      }
      return part;
    });
  };

  return (
    <main 
      id="workspace" 
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`flex-1 flex flex-col h-full bg-[#0A0A0A] border-r border-[#222222] relative overflow-hidden transition-all duration-300 ${isDragging ? "bg-[#111111]/95 outline-2 outline-dashed outline-blue-500/50 m-2 rounded-lg" : ""}`}
    >
      {/* Drag & Drop Visual HUD overlay */}
      {isDragging && (
        <div className="absolute inset-0 z-40 bg-[#0A0A0Ac0] flex flex-col items-center justify-center pointer-events-none text-[#E4E4E7] select-none text-center p-6">
          <div className="w-16 h-16 rounded-full bg-[#1C1C1F]/60 border border-blue-400 flex items-center justify-center text-blue-400 animate-pulse mb-3">
            <FolderGit2 className="w-8 h-8" />
          </div>
          <h2 className="text-md text-white font-mono font-bold uppercase tracking-wider">Local Vector Ingest Area</h2>
          <p className="text-[#71717A] text-xs font-mono max-w-sm mt-1">
            Drop code, markdown, csv, or json files. The sovereign streaming pipeline will scan, chunk and vector-index them instantly.
          </p>
        </div>
      )}

      {/* Click-shield overlay to close dropdown menus */}
      {activeDropdown && (
        <div 
          id="menu-click-shield"
          onClick={() => setActiveDropdown(null)} 
          className="fixed inset-0 z-40 bg-[#000000]/10 cursor-default" 
        />
      )}

      {/* Unified Sovereign IDE Desktop Menu Bar */}
      <header className="h-11 border-b border-[#222222] px-3.5 flex items-center justify-between select-none bg-[#0E0E10] z-50 shrink-0 relative font-mono text-xs">
        
        {/* Left: Classic IDE Desktop File Menu Dropdowns */}
        <div className="flex items-center space-x-1">
          {/* Brand Identity badge */}
          <div className="flex items-center space-x-1.5 mr-4 select-none">
            <span className="text-[#E4E4E7] font-semibold text-[11px] tracking-tight uppercase">Drox Sovereign</span>
            <span className="text-[9px] bg-blue-950/60 text-blue-400 border border-blue-900/40 px-1 py-0.5 rounded font-extrabold font-mono tracking-widest leading-none">IDE</span>
          </div>

          {/* Menus Row */}
          <div className="flex items-center space-x-0.5 relative">
            
            {/* FILE DROPDOWN BUTTON */}
            <div className="relative">
              <button
                id="menu-btn-file"
                type="button"
                onClick={() => setActiveDropdown(activeDropdown === 'file' ? null : 'file')}
                className={`px-2.5 py-1 rounded transition-colors cursor-pointer text-[11px] ${
                  activeDropdown === 'file' ? 'bg-[#1C1C1F] text-blue-400 font-bold' : 'text-zinc-400 hover:text-white hover:bg-[#1C1C1F]'
                }`}
              >
                File
              </button>
              {activeDropdown === 'file' && (
                <div className="absolute top-8 left-0 bg-[#121214] border border-[#222222] shadow-[0_10px_25px_rgba(0,0,0,0.85)] rounded py-1 w-52 z-50 text-[11px] divide-y divide-[#222222]/50 animate-in fade-in slide-in-from-top-1 duration-100">
                  <div className="px-3 py-1 text-[9px] text-[#71717A] uppercase font-bold tracking-wider">File Exporters</div>
                  <div className="py-1">
                    <button 
                      type="button"
                      onClick={() => { onExport('json'); setActiveDropdown(null); }}
                      className="w-full text-left px-3 py-1.5 hover:bg-blue-600/15 hover:text-blue-400 transition-colors flex items-center space-x-2 text-zinc-300"
                    >
                      <Download className="w-3.5 h-3.5 text-zinc-500" />
                      <span>Export Session (JSON)</span>
                    </button>
                    <button 
                      type="button"
                      onClick={() => { onExport('md'); setActiveDropdown(null); }}
                      className="w-full text-left px-3 py-1.5 hover:bg-blue-600/15 hover:text-blue-400 transition-colors flex items-center space-x-2 text-zinc-300"
                    >
                      <Download className="w-3.5 h-3.5 text-zinc-500" />
                      <span>Export Session (Markdown)</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* EDIT DROPDOWN BUTTON */}
            <div className="relative">
              <button
                id="menu-btn-edit"
                type="button"
                onClick={() => setActiveDropdown(activeDropdown === 'edit' ? null : 'edit')}
                className={`px-2.5 py-1 rounded transition-colors cursor-pointer text-[11px] ${
                  activeDropdown === 'edit' ? 'bg-[#1C1C1F] text-blue-400 font-bold' : 'text-zinc-400 hover:text-white hover:bg-[#1C1C1F]'
                }`}
              >
                Edit
              </button>
              {activeDropdown === 'edit' && (
                <div className="absolute top-8 left-0 bg-[#121214] border border-[#222222] shadow-[0_10px_25px_rgba(0,0,0,0.85)] rounded py-1 w-56 z-50 text-[11px] divide-y divide-[#222222]/50 animate-in fade-in slide-in-from-top-1 duration-100">
                  <div className="px-3 py-1 text-[9px] text-[#71717A] uppercase font-bold tracking-wider">Editor Commands</div>
                  <div className="py-1">
                    <button 
                      type="button"
                      onClick={() => { setInputText(''); setActiveDropdown(null); }}
                      className="w-full text-left px-3 py-1.5 hover:bg-blue-600/15 hover:text-blue-400 transition-colors flex items-center space-x-2 text-zinc-300"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-zinc-500" />
                      <span>Clear Input Buffer</span>
                    </button>
                    <button 
                      type="button"
                      onClick={() => { 
                        if (activeKbId) {
                          fileInputRef.current?.click(); 
                        } else {
                          alert("⚠️ Sovereign Action Blocked: Please select or create an Active Knowledge Base directory on the Left Sidebar first.");
                        }
                        setActiveDropdown(null); 
                      }}
                      className="w-full text-left px-3 py-1.5 hover:bg-blue-600/15 hover:text-blue-400 transition-colors flex items-center space-x-2 text-zinc-300"
                    >
                      <Paperclip className="w-3.5 h-3.5 text-zinc-500" />
                      <span>Index & Upload Files</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* VIEW DROPDOWN BUTTON */}
            <div className="relative">
              <button
                id="menu-btn-view"
                type="button"
                onClick={() => setActiveDropdown(activeDropdown === 'view' ? null : 'view')}
                className={`px-2.5 py-1 rounded transition-colors cursor-pointer text-[11px] ${
                  activeDropdown === 'view' ? 'bg-[#1C1C1F] text-blue-400 font-bold' : 'text-zinc-400 hover:text-white hover:bg-[#1C1C1F]'
                }`}
              >
                View
              </button>
              {activeDropdown === 'view' && (
                <div className="absolute top-8 left-0 bg-[#121214] border border-[#222222] shadow-[0_10px_25px_rgba(0,0,0,0.85)] rounded py-1 w-60 z-50 text-[11px] divide-y divide-[#222222]/50 animate-in fade-in slide-in-from-top-1 duration-100">
                  <div className="px-3 py-1 text-[9px] text-[#71717A] uppercase font-bold tracking-wider">Active Perspectives</div>
                  <div className="py-1.5 space-y-0.5">
                    {[
                      { id: 'chat', label: 'AI Chat Assistant', icon: MessageSquare },
                      { id: 'debugger', label: 'Interactive Debugger', icon: Bug },
                      { id: 'git', label: 'Git Portal & Diff', icon: GitBranch },
                      { id: 'terminal', label: 'Integrated Shells', icon: Terminal }
                    ].map((p) => {
                      const Icon = p.icon;
                      const isCurrent = p.id === 'terminal' ? isTerminalOpen : activeTab === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => { 
                            if (p.id === 'terminal') {
                              setIsTerminalOpen(!isTerminalOpen);
                            } else {
                              setActiveTab(p.id as any); 
                            }
                            setActiveDropdown(null); 
                          }}
                          className="w-full text-left px-3 py-1 hover:bg-blue-600/15 text-zinc-350 hover:text-blue-400 flex items-center justify-between transition-colors cursor-pointer"
                        >
                          <span className="flex items-center space-x-2">
                            <Icon className={`w-3.5 h-3.5 ${isCurrent ? 'text-blue-400' : 'text-zinc-500'}`} />
                            <span className={isCurrent ? 'font-bold text-white' : ''}>{p.label}</span>
                          </span>
                          {isCurrent && <Check className="w-3 h-3 text-blue-400" />}
                        </button>
                      );
                    })}
                  </div>
                  <div className="px-3 py-1 text-[9px] text-[#71717A] uppercase font-bold tracking-wider">Sidebar Panels</div>
                  <div className="py-1.5 space-y-0.5">
                    <button
                      type="button"
                      onClick={() => { onToggleLeftSidebar(); setActiveDropdown(null); }}
                      className="w-full text-left px-3 py-1 hover:bg-[#1C1C1F] text-zinc-350 flex items-center justify-between transition-colors"
                    >
                      <span className="flex items-center space-x-2">
                        <ChevronLeft className="w-3.5 h-3.5 text-zinc-500" />
                        <span>Left Sidebar (Explorer)</span>
                      </span>
                      <span className="text-[10px] px-1 bg-[#1C1C1F] text-zinc-500 border border-[#222222] rounded font-mono font-bold uppercase">
                        {sidebarLeftOpen ? "VISIBLE" : "HIDDEN"}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { onToggleRightSidebar(); setActiveDropdown(null); }}
                      className="w-full text-left px-3 py-1 hover:bg-[#1C1C1F] text-zinc-350 flex items-center justify-between transition-colors"
                    >
                      <span className="flex items-center space-x-2">
                        <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />
                        <span>Right Sidebar (Config)</span>
                      </span>
                      <span className="text-[10px] px-1 bg-[#1C1C1F] text-zinc-500 border border-[#222222] rounded font-mono font-bold uppercase">
                        {sidebarRightOpen ? "VISIBLE" : "HIDDEN"}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* OLLAMA CONNECTION SETTINGS DROPDOWN */}
            <div className="relative">
              <button
                id="menu-btn-ollama"
                type="button"
                onClick={() => setActiveDropdown(activeDropdown === 'options' ? null : 'options')}
                className={`px-2.5 py-1 rounded transition-colors cursor-pointer text-[11px] flex items-center space-x-1.5 ${
                  activeDropdown === 'options' ? 'bg-[#1C1C1F] text-blue-400 font-bold' : 'text-zinc-400 hover:text-white hover:bg-[#1C1C1F]'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${
                  connStatus === 'online' ? 'bg-emerald-500' : connStatus === 'checking' ? 'bg-yellow-500' : 'bg-red-500'
                }`} />
                <span>Ollama</span>
              </button>
              {activeDropdown === 'options' && (
                <div 
                  onClick={(e) => e.stopPropagation()} // Prevent inside-clicks from closing options
                  className="absolute top-8 left-0 bg-[#121214] border border-[#222222] shadow-[0_10px_25px_rgba(0,0,0,0.85)] rounded py-2.5 w-72 z-50 text-[11px] font-mono space-y-2.5 text-zinc-300 animate-in fade-in slide-in-from-top-1 duration-100"
                >
                  <div className="px-3 text-[9px] text-[#71717A] uppercase font-bold tracking-wider">Llama Socket Controller</div>
                  
                  {/* Host Address input */}
                  <div className="px-3 space-y-1">
                    <div className="text-[10px] text-zinc-400">Endpoint Address:</div>
                    <div className="flex items-center space-x-1.5">
                      <input 
                        type="text"
                        value={settings.ollamaUrl}
                        onChange={(e) => onUpdateSettings({ ollamaUrl: e.target.value })}
                        className="bg-[#1C1C1F] border border-[#222222] text-[#E4E4E7] text-[10.5px] font-mono px-2 py-1.5 rounded w-full focus:outline-none focus:border-blue-500/50"
                        placeholder="http://localhost:11434"
                      />
                      <button
                        type="button"
                        onClick={handleCheckConnection}
                        disabled={checkingConn}
                        className="p-1 px-1.5 bg-[#1C1C1F] hover:bg-zinc-800 disabled:opacity-50 text-zinc-200 border border-[#222222] rounded flex items-center transition-colors"
                        title="Recheck socket handshake"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${checkingConn ? 'animate-spin text-blue-400' : ''}`} />
                      </button>
                    </div>
                  </div>

                  {/* Handshake Status Display */}
                  <div className="px-3 flex items-center justify-between text-[10px] bg-black/20 py-2 border-y border-[#222222]/50">
                    <span className="text-[#71717A]">Handshake Verified:</span>
                    <span className={`font-bold flex items-center space-x-1 uppercase ${
                      connStatus === 'online' ? 'text-emerald-400' : connStatus === 'checking' ? 'text-yellow-400' : 'text-red-400'
                    }`}>
                      <span className={`w-1.5 h-1.5 rounded-full mr-1 ${
                        connStatus === 'online' ? 'bg-emerald-500' : connStatus === 'checking' ? 'bg-yellow-500' : 'bg-red-500'
                      }`} />
                      {connStatus}
                    </span>
                  </div>

                  {/* Emulator Mode Toggle */}
                  <div className="px-3 flex items-center justify-between">
                    <div className="space-y-0.5">
                      <span className="text-[10.5px] text-zinc-200">Emulator Bypasser</span>
                      <div className="text-[8px] text-[#71717A] uppercase tracking-wide">Offline simulated models</div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.useEmulation}
                        onChange={(e) => onUpdateSettings({ useEmulation: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-7 h-4 bg-[#27272A] rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-gray-400 after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-blue-600 peer-checked:after:bg-white border border-[#222222]" />
                    </label>
                  </div>
                </div>
              )}
            </div>

            {/* DIAGNOSTICS/AGENT DROPDOWN BUTTON */}
            <div className="relative">
              <button
                id="menu-btn-diagnostics"
                type="button"
                onClick={() => setActiveDropdown(activeDropdown === 'diagnostics' ? null : 'diagnostics')}
                className={`px-2.5 py-1 rounded transition-colors cursor-pointer text-[11px] ${
                  activeDropdown === 'diagnostics' ? 'bg-[#1C1C1F] text-blue-400 font-bold' : 'text-zinc-400 hover:text-white hover:bg-[#1C1C1F]'
                }`}
              >
                Agent
              </button>
              {activeDropdown === 'diagnostics' && (
                <div className="absolute top-8 left-0 bg-[#121214] border border-[#222222] shadow-[0_10px_25px_rgba(0,0,0,0.85)] rounded py-1 w-56 z-50 text-[11px] divide-y divide-[#222222]/50 animate-in fade-in slide-in-from-top-1 duration-100">
                  <div className="px-3 py-1 text-[9px] text-[#71717A] uppercase font-bold tracking-wider">Telemetry Controls</div>
                  <div className="py-1">
                    <button 
                      type="button"
                      onClick={() => {
                        setActiveTab('terminal');
                        setActiveDropdown(null);
                        setTimeout(() => {
                          const event = new CustomEvent('run-diagnostics');
                          window.dispatchEvent(event);
                        }, 120);
                      }}
                      className="w-full text-left px-3 py-1.5 hover:bg-blue-600/15 hover:text-blue-400 transition-colors flex items-center space-x-2 text-zinc-300 font-bold"
                    >
                      <Terminal className="w-3.5 h-3.5 text-blue-400" />
                      <span>🤖 Run AI Diagnostics</span>
                    </button>
                  </div>
                  <div className="px-3 py-2 text-[9px] text-zinc-500 leading-relaxed font-sans select-none">
                    Grants agent-level emulator terminal rights to assess localhost loops, virtual files, and sandbox pipeline bounds.
                  </div>
                </div>
              )}
            </div>

          </div>
        </div>

        {/* Center: Quiet Flat Perspective Tabs (Pills) for 1-Click Swift Interactions */}
        <div className="flex bg-[#121214] border border-[#222222] rounded-md p-0.5 select-none font-mono text-[10.5px]">
          {[
            { id: 'chat', label: 'Chat', icon: MessageSquare },
            { id: 'debugger', label: 'Debugger', icon: Bug },
            { id: 'git', label: 'Git Portal', icon: GitBranch },
            { id: 'terminal', label: 'Shells', icon: Terminal }
          ].map((t) => {
            const Icon = t.icon;
            const isSelected = t.id === 'terminal' ? isTerminalOpen : activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  if (t.id === 'terminal') {
                    setIsTerminalOpen(!isTerminalOpen);
                  } else {
                    setActiveTab(t.id as any);
                  }
                }}
                className={`flex items-center space-x-1.5 px-3 py-1 rounded transition-colors cursor-pointer ${
                  isSelected 
                    ? 'bg-blue-600/15 border border-blue-500/25 text-blue-400 font-bold' 
                    : 'text-zinc-500 hover:text-zinc-300 border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Right: Active context tag indicators & completely independent collapsing triggers */}
        <div className="flex items-center space-x-3 text-[10px] text-zinc-500 select-none font-mono">
          <div className="hidden md:flex items-center space-x-1 text-[10px] bg-black/20 px-2 py-1 rounded border border-[#222222]/50 text-zinc-400 max-w-44 truncate">
            <span>Branch:</span>
            <span className="text-blue-400 font-bold">main</span>
          </div>

          {/* Independent Collapsible Control Panel buttons */}
          <div className="flex items-center bg-[#121214] border border-[#222222] rounded p-0.5 space-x-0.5">
            <button
              id="sidebar-left-collapse-btn"
              type="button"
              onClick={onToggleLeftSidebar}
              className={`p-1.5 rounded transition-colors cursor-pointer flex items-center justify-center ${
                sidebarLeftOpen ? 'text-blue-400 bg-blue-500/10' : 'text-zinc-500 hover:text-white'
              }`}
              title={sidebarLeftOpen ? "Collapse Left Explorer Sidebar" : "Expand Left Explorer Sidebar"}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              id="sidebar-right-collapse-btn"
              type="button"
              onClick={onToggleRightSidebar}
              className={`p-1.5 rounded transition-colors cursor-pointer flex items-center justify-center ${
                sidebarRightOpen ? 'text-blue-400 bg-blue-500/10' : 'text-zinc-500 hover:text-white'
              }`}
              title={sidebarRightOpen ? "Collapse Right Config Sidebar" : "Expand Right Config Sidebar"}
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

      </header>

      {/* Workspace Content Body containing upper active view and split-screen resizable terminal */}
      <div id="workspace-body" className="flex-1 flex flex-col relative min-h-0 overflow-hidden">
        
        {/* Drop-down resizable split terminal - "Quake Visor Style" */}
        {isTerminalOpen && (
          <div 
            style={{ height: `${terminalHeight}px` }}
            className="w-full shrink-0 border-b border-[#222222] relative flex flex-col min-h-0 overflow-hidden bg-[#050506]"
          >
            <div className="flex-1 min-h-0 overflow-hidden">
              <TerminalShell activeKb={activeKb || null} />
            </div>
            
            {/* Draggable split line resizer with interactive hover styles */}
            <div 
              onMouseDown={startResize}
              className={`absolute bottom-0 left-0 right-0 h-1.5 cursor-row-resize hover:bg-blue-500/80 ${isResizing ? 'bg-blue-500' : 'bg-[#1e1e21]'} z-40 transition-all`}
              title="Drag up or down to adjust terminal workspace height"
            />
          </div>
        )}

        {/* View content pane */}
        <div className="flex-1 flex flex-col min-h-0 relative">
          {(activeTab === 'chat' || activeTab === 'terminal') && (
            <>
              {/* Network boundary error instructions */}
              {isLocalhostAlert && (
                <div id="localhost-alert" className="mx-4 mt-3 bg-[#1C1616] border border-red-900/45 rounded-md p-3 text-red-300 select-text font-sans text-xs flex items-start space-x-2.5 z-20 shadow-md">
                  <AlertTriangle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <h3 className="font-semibold font-mono text-[11px] uppercase tracking-wider text-red-400">Security Boundary / Connection Alert</h3>
                    <p className="leading-relaxed opacity-90">
                      The AI sandbox backend is running isolated on Cloud Run. It is unable to query host address <code className="bg-black/30 px-1 font-mono rounded text-white">{settings.ollamaUrl}</code> because it represents your home computer (localhost).
                    </p>
                    <div className="pt-1.5 flex flex-wrap items-center gap-2">
                      <span className="text-[10.5px] text-red-400 font-semibold uppercase font-mono">RECOMMENDED BYPASS RESOLUTIONS:</span>
                      <button 
                        id="btn-bypass-toggle"
                        onClick={() => onUpdateSettings({ useEmulation: true })}
                        className="bg-blue-600 hover:bg-blue-500 text-white px-2.5 py-1 rounded text-[10.5px] font-bold tracking-wide uppercase font-mono transition-colors cursor-pointer"
                      >
                        ✔ ACTIVATE SOVEREIGN CLOUD EMULATOR
                      </button>
                      <span className="text-[10px] opacity-75">or connect DroxLLM to a public IP endpoint/reverse proxy.</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Area B: Conversation list */}
              <div 
                ref={scrollRef}
                className="flex-1 overflow-y-auto px-6 py-4 space-y-4 min-h-0 select-text"
              >
                {messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center text-[#71717A] select-none">
                    <Terminal className="w-10 h-10 mb-2 opacity-35 text-[#71717A]" />
                    <p className="font-mono text-xs">Awaiting local command block input...</p>
                  </div>
                ) : (
                  messages.map((m) => {
                    const isLastAssistant = m.role === 'assistant' && messages.filter(msg => msg.role === 'assistant').slice(-1)[0]?.id === m.id;
                    return (
                      <div 
                        id={`message-block-${m.id}`}
                        key={m.id} 
                        className={`flex flex-col space-y-1 ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                      >
                        <div className="flex items-center space-x-2 text-[10px] text-[#71717A] font-mono select-none px-1">
                          <span className="font-semibold tracking-wider uppercase text-blue-500/80">
                            {m.role === 'user' ? 'USER DEVICE' : `${settings.activeModel}`}
                          </span>
                          <span>•</span>
                          <span>{new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                        </div>
                        
                        <div 
                          className={`max-w-[85%] rounded px-4 py-3 text-xs leading-relaxed tracking-normal select-text shadow-sm border ${
                            m.role === 'user' 
                              ? 'bg-[#1C1C1F] text-[#E4E4E7] border-[#222222]'
                              : 'bg-[#121214] text-[#E4E4E7] border-[#222222]'
                          }`}
                        >
                          {/* Collapsible details for retrieved chunks context (only if message lists it) */}
                          {m.contextRetrieved && m.contextRetrieved.length > 0 && (
                            <div className="mb-3 border border-[#222222] bg-[#1C1C1F] rounded overflow-hidden select-none">
                              <button
                                id={`btn-expand-context-${m.id}`}
                                onClick={() => setExpandedContextId(expandedContextId === m.id ? null : m.id)}
                                className="w-full flex items-center justify-between px-3 py-1.5 font-mono text-[10px] text-blue-400 hover:bg-[#1C1C1F]/80 transition-all font-semibold"
                              >
                                <span className="flex items-center space-x-1.5">
                                  <FolderGit2 className="w-3.5 h-3.5 text-blue-400" />
                                  <span>CONSULTED {m.contextRetrieved.length} LOCAL EMBEDDING FILES</span>
                                </span>
                                {expandedContextId === m.id ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                              </button>
                              
                              {expandedContextId === m.id && (
                                <div className="px-3 pb-2.5 pt-1 space-y-2 select-text border-t border-[#222222] text-[10px] font-mono leading-relaxed bg-[#0A0A0A]/60 max-h-56 overflow-y-auto">
                                  {m.contextRetrieved.map((cr, cidx) => (
                                     <div key={cidx} className="bg-black/20 p-2 rounded border border-[#222222] leading-normal">
                                      <div className="flex items-center justify-between text-blue-400 font-bold mb-1 border-b border-[#222222] pb-0.5">
                                        <span>📁 FILE: {cr.filePath}</span>
                                        <span className="opacity-75">Lines {cr.startLine}-{cr.endLine}</span>
                                      </div>
                                      <pre className="text-zinc-300 whitespace-pre-wrap font-mono text-[9.5px] overflow-wrap: break-word;">{cr.snippet}</pre>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}

                          {m.role === 'assistant' ? (
                            <StreamingMessageContent
                              messageId={m.id}
                              content={m.content}
                              isLast={isLastAssistant}
                              renderMessageContent={renderMessageContent}
                            />
                          ) : (
                            <div>{renderMessageContent(m.content)}</div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}

                {/* Dynamic Ingest Progress bar directly inside Chat stream area when files are processed */}
                {ingestingFile && (
                  <div id="ingestion-feedback-layer" className="mt-2 bg-[#1C1C1F] border border-[#222222] rounded p-3 text-xs w-72 select-none z-10 shadow-lg flex items-center space-x-3 animate-pulse">
                    <RefreshCw className="w-4 h-4 text-blue-400 animate-spin" />
                    <div className="flex-1 space-y-1 font-mono text-[10px]">
                      <div className="flex justify-between text-[#E4E4E7]">
                        <span className="truncate max-w-35">Scanning: {ingestingFile}</span>
                        <span>{ingestProgress}%</span>
                      </div>
                      <div className="w-full bg-[#111111] h-1 rounded-full overflow-hidden">
                        <div className="bg-blue-600 h-full transition-all duration-300" style={{ width: `${ingestProgress}%` }} />
                      </div>
                      <div className="text-[8px] text-[#71717A] uppercase tracking-wider block">
                        Disk → RAM buffer stream Vectorizer
                      </div>
                    </div>
                  </div>
                )}

                {/* Simple skeleton text line while generating replies */}
                {isGenerating && (
                  <div className="flex flex-col space-y-1 items-start">
                    <div className="flex items-center space-x-1.5 text-[10px] text-[#71717A] font-mono">
                      <span className="font-semibold text-blue-400">{settings.activeModel}</span>
                      <span>•</span>
                      <RefreshCw className="w-2.5 h-2.5 animate-spin text-blue-400" />
                    </div>
                    <div className="bg-[#121214] border border-[#222222] rounded px-4 py-3 w-[70%] text-xs space-y-2.5 shadow-sm">
                      <div className="h-3 bg-[#1C1C1F] rounded w-full animate-pulse" />
                      <div className="h-3 bg-[#1C1C1F] rounded w-[85%] animate-pulse" />
                      <div className="h-3 bg-[#1C1C1F] rounded w-[45%] animate-pulse" />
                    </div>
                  </div>
                )}
              </div>

              {/* Sovereign Context Label indicator overlay */}
              {activeKb && (
                <div id="active-kb-indicator-badge" className="mx-6 mb-1 bg-[#1C1C1F] border border-[#222222] rounded px-2.5 py-1 text-[10px] font-mono text-blue-400 self-start select-none flex items-center space-x-1">
                  <FolderGit2 className="w-3 h-3 text-blue-400" />
                  <span>Active Context Index:</span>
                  <span className="text-white font-semibold">{activeKb.name}</span>
                  <span className="text-[#71717A] opacity-75">• RAG fully active ({activeKb.fileCount} items)</span>
                </div>
              )}

              {/* Terminal Input zone */}
              <div className="p-4 border-t border-[#222222] bg-[#0A0A0A] shrink-0 z-30">
                <form onSubmit={handleSubmit} className="relative">
                  <textarea
                    id="workspace-chat-input"
                    rows={3}
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={
                      activeKbId 
                        ? "Send prompts... Press Enter to execute. (You can drag & drop your custom files here to vector index them!)" 
                        : "Send prompts... Press Enter to execute. Choose a Knowledge Base on Left sidebar to activate RAG context search."
                    }
                    className="w-full bg-[#1C1C1F] border border-[#222222] rounded p-3 pr-16 text-xs text-[#E4E4E7] placeholder-[#71717A] focus:outline-none focus:border-blue-500/50 resize-none font-sans font-medium select-text"
                  />

                  <div className="absolute right-3.5 bottom-3.5 flex items-center space-x-2 select-none">
                    {/* Real paperclip click triggers actual file explorer */}
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <button
                      id="btn-trigger-attachment"
                      type="button"
                      onClick={() => {
                        if (!activeKbId) {
                          alert("⚠️ Sovereign Action Blocked: Please select or create an Active Knowledge Base directory on the Left Sidebar first in order to index files.");
                          return;
                        }
                        fileInputRef.current?.click();
                      }}
                      title="Select files to Recursive Ingestion Queue"
                      className="hover:text-blue-400 text-zinc-500 transition-all p-1.5 hover:bg-[#1C1C1F] rounded cursor-pointer animate-pulse"
                    >
                      <Paperclip className="w-4 h-4" />
                    </button>
                    <button
                      id="btn-workspace-submit"
                      type="submit"
                      disabled={!inputText.trim() || isGenerating}
                      className="bg-[#27272A] border border-[#222222] hover:bg-[#323236] disabled:opacity-30 p-2 text-xs rounded transition-all cursor-pointer hover:border-blue-500/50 hover:text-blue-400"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </form>
              </div>
            </>
          )}

          {activeTab === 'debugger' && (
            <div className="flex-1 min-h-0 overflow-hidden">
              <CodeDebugger activeKb={activeKb || null} />
            </div>
          )}

          {activeTab === 'git' && (
            <div className="flex-1 min-h-0 overflow-hidden">
              <GitPortal activeKb={activeKb || null} />
            </div>
          )}
        </div>
      </div>
    </main>
  );
}