import React, { useState } from 'react';
import { 
  Plus, 
  MessageSquare, 
  Database, 
  FolderPlus, 
  Trash2, 
  Search, 
  ChevronDown, 
  ChevronRight, 
  Download,
  Check
} from 'lucide-react';
import { ChatSession, KnowledgeBase } from '../types';
import FileTree from './FileTree';

interface SidebarLeftProps {
  sessions: ChatSession[];
  activeSessionId: string | null;
  knowledgeBases: KnowledgeBase[];
  activeKbId: string | null;
  onSelectSession: (id: string) => void;
  onSelectKb: (id: string | null) => void;
  onCreateSession: () => void;
  onDeleteSession: (id: string) => void;
  onOpenIndexModal: () => void;
  onDeleteKb: (id: string) => void;
  onIndexFile: (kbId: string, name: string, content: string, size: number) => Promise<void>;
}

export default function SidebarLeft({
  sessions,
  activeSessionId,
  knowledgeBases,
  activeKbId,
  onSelectSession,
  onSelectKb,
  onCreateSession,
  onDeleteSession,
  onOpenIndexModal,
  onDeleteKb,
  onIndexFile,
}: SidebarLeftProps) {
  const [sessionSearch, setSessionSearch] = useState<string>('');
  const [expandedKb, setExpandedKb] = useState<string | null>(null);

  const filteredSessions = sessions.filter(session => 
    session.title.toLowerCase().includes(sessionSearch.toLowerCase())
  );

  return (
    <aside id="sidebar-left" className="w-56 bg-[#111111] border-r border-[#222222] flex flex-col h-full text-[#E4E4E7] select-none">
      {/* Brand & Action Bar */}
      <div className="p-4 border-b border-[#222222] flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <div className="w-5 h-5 rounded bg-zinc-800 flex items-center justify-center border border-zinc-700 shadow-md">
            <span className="font-mono font-bold text-white text-[10px]">DX</span>
          </div>
          <div>
            <h1 className="text-white font-semibold font-mono tracking-tight text-xs select-text">DroxLLM</h1>
            <p className="text-[8px] text-[#71717A] font-mono tracking-wider uppercase">Sovereign Shell</p>
          </div>
        </div>
        {/* Glow indicator widget */}
        <div className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]"></div>
      </div>

      {/* Action Center Trigger Section */}
      <div className="p-3 grid grid-cols-2 gap-2 border-b border-[#222222] bg-[#0A0A0A]">
        <button
          id="btn-new-session"
          onClick={onCreateSession}
          className="flex items-center justify-center space-x-1 py-1.5 px-2 bg-[#27272A] text-white hover:bg-[#323236] text-[10px] rounded border border-[#222222] font-semibold transition-all cursor-pointer"
        >
          <Plus className="w-3 h-3" />
          <span>New Session</span>
        </button>

        <button
          id="btn-index-dir"
          onClick={onOpenIndexModal}
          className="flex items-center justify-center space-x-1 py-1.5 px-2 bg-[#1C1C1F] text-blue-400 border border-blue-900/40 hover:bg-blue-900/10 hover:border-blue-400 text-[10px] rounded font-semibold transition-all cursor-pointer"
        >
          <FolderPlus className="w-3 h-3" />
          <span>Index Dir</span>
        </button>
      </div>

      {/* Area 1: Sessions Archive */}
      <div className="flex-1 flex flex-col min-h-0 border-b border-[#222222]">
        <div className="px-4 pt-3 pb-2 text-[10px] uppercase font-mono tracking-widest text-[#71717A] font-bold flex items-center justify-between">
          <span>Session Archive</span>
          <span className="text-[10px] bg-[#222222] px-1.5 rounded-full font-sans text-zinc-400 font-normal">
            {filteredSessions.length}
          </span>
        </div>

        {/* Search Input */}
        <div className="mx-3 mb-2 relative">
          <Search className="w-3.5 h-3.5 absolute left-2 top-2 text-zinc-500" />
          <input
            id="session-search"
            type="text"
            placeholder="Search archive..."
            value={sessionSearch}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSessionSearch(e.target.value)}
            className="w-full bg-[#0A0A0A] border border-[#222222] rounded py-1 pl-7 pr-3 text-xs text-[#E4E4E7] placeholder-[#71717A] focus:outline-none focus:border-blue-500/50"
          />
        </div>

        {/* Sessions Scrollable List */}
        <div className="flex-1 overflow-y-auto px-2 space-y-1">
          {filteredSessions.length === 0 ? (
            <div className="text-center py-6 text-[11px] text-[#71717A] font-mono select-text">
              No archives indexed
            </div>
          ) : (
            filteredSessions.map((session) => (
              <div
                id={`session-item-${session.id}`}
                key={session.id}
                onClick={() => onSelectSession(session.id)}
                className={`group flex items-center justify-between p-2 rounded text-xs cursor-pointer transition-all ${
                  activeSessionId === session.id
                    ? 'bg-[#1C1C1F] text-blue-400 border border-[#27272A]'
                    : 'hover:bg-[#1C1C1F]/60 text-zinc-400 hover:text-[#E4E4E7]'
                }`}
              >
                <div className="flex items-center space-x-2 truncate flex-1 pr-1">
                  <MessageSquare className={`w-3 h-3 shrink-0 ${activeSessionId === session.id ? 'text-blue-400' : 'text-[#71717A]'}`} />
                  <span className="truncate font-sans font-medium select-text">{session.title}</span>
                </div>
                <button
                  id={`btn-delete-session-${session.id}`}
                  onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
                    e.stopPropagation();
                    onDeleteSession(session.id);
                  }}
                  className="opacity-0 group-hover:opacity-100 p-1 hover:text-red-400 rounded transition-opacity"
                  title="Wipe record"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Area 2: Index Manager (RAG Active Knowledge Bases) */}
      <div className="h-64 flex flex-col min-h-0 bg-[#0A0A0A]">
        <div className="px-4 pt-3 pb-2 text-[10px] uppercase font-mono tracking-widest text-[#71717A] font-bold flex items-center justify-between">
          <span className="flex items-center space-x-1">
            <Database className="w-3 h-3 text-blue-500" />
            <span>Index Manager</span>
          </span>
          <span className="font-mono text-[9px] text-[#71717A]">
            LOCAL
          </span>
        </div>

        <div className="flex-1 overflow-y-auto px-2 space-y-1">
          {/* None Option */}
          <div
            id="kb-item-none"
            onClick={() => onSelectKb(null)}
            className={`flex items-center space-x-2 p-2 rounded text-xs cursor-pointer transition-all ${
              activeKbId === null
                ? 'bg-[#1C1C1F] text-zinc-300 border border-[#27272A]'
                : 'hover:bg-[#1C1C1F]/40 text-zinc-500 hover:text-zinc-400'
            }`}
          >
            <div className="w-1.5 h-1.5 rounded-full bg-red-400" />
            <span className="font-mono text-[10px]">No Active Vector Context</span>
            {activeKbId === null && <Check className="w-3 h-3 ml-auto text-zinc-400" />}
          </div>

          {knowledgeBases.map((kb) => (
            <div
              id={`kb-item-${kb.id}`}
              key={kb.id}
              className={`group flex flex-col p-2 rounded cursor-pointer transition-all ${
                activeKbId === kb.id
                  ? 'bg-[#1C1C1F] text-blue-400 border border-blue-900/30'
                  : 'hover:bg-[#1C1C1F]/40 text-zinc-400 hover:text-zinc-300'
              }`}
              onClick={() => onSelectKb(kb.id)}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2 truncate">
                  <Database className={`w-3.5 h-3.5 shrink-0 ${activeKbId === kb.id ? 'text-blue-400' : 'text-[#71717A]'}`} />
                  <span className="text-xs truncate font-mono select-text">{kb.name}</span>
                </div>
                <div className="flex items-center space-x-1 opacity-60 group-hover:opacity-100">
                  <button
                    id={`btn-kb-expand-${kb.id}`}
                    onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
                      e.stopPropagation();
                      setExpandedKb(expandedKb === kb.id ? null : kb.id);
                    }}
                    className="p-1 hover:text-blue-400"
                  >
                    {expandedKb === kb.id ? (
                      <ChevronDown className="w-3 h-3" />
                    ) : (
                      <ChevronRight className="w-3 h-3" />
                    )}
                  </button>
                  <button
                    id={`btn-delete-kb-${kb.id}`}
                    onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
                      e.stopPropagation();
                      onDeleteKb(kb.id);
                    }}
                    className="p-1 hover:text-red-400 transition-colors"
                    title="Nuke index"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* Progress Bar-like index representation inside central sidebar */}
              {activeKbId === kb.id && (
                <div className="w-full mt-1.5 pr-1 select-none">
                  <div className="w-full h-1 bg-[#27272A] rounded-full overflow-hidden">
                    <div className="w-[85%] h-full bg-blue-600"></div>
                  </div>
                  <div className="text-[9px] text-[#71717A] mt-1 font-mono">
                    {kb.fileCount} Elements • {kb.sizeFormatted}
                  </div>
                </div>
              )}

              {/* Collapsible files summary */}
              {expandedKb === kb.id && (
                <div onClick={(e: React.MouseEvent<HTMLDivElement>) => e.stopPropagation()} className="mt-1">
                  <FileTree kb={kb} onIndexFile={onIndexFile} />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Area 3: Compiled Sovereign Client Binary (Windows .exe) */}
      <div className="p-3 border-t border-[#222222] bg-[#0E0E10] flex flex-col space-y-2">
        <div className="flex items-center space-x-1.5 text-[9px] uppercase font-mono tracking-wider text-[#A1A1AA] font-bold">
          <div className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse"></div>
          <span>Executable Target</span>
        </div>
        <p className="text-[10px] text-[#71717A] leading-relaxed font-sans">
          Your compiled high-performance Windows desktop/server binary <span className="text-[#38BDF8] font-mono font-medium">DroxLLM.exe</span> is ready.
        </p>
        <a
          href="/api/download/droxllm"
          download="DroxLLM.exe"
          target="_blank"
          rel="noopener noreferrer"
          className="w-full flex items-center justify-center space-x-1.5 py-1.5 px-2 bg-linear-to-r from-blue-700 to-indigo-700 hover:from-blue-600 hover:to-indigo-600 text-white text-[10.5px] font-mono font-semibold rounded shadow-md border border-[#3B82F6]/30 transition-all cursor-pointer text-center"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Download DroxLLM.exe</span>
        </a>
      </div>
    </aside>
  );
}