import React, { useState, useEffect, useRef } from 'react';
import { 
  Search, 
  Terminal, 
  Database, 
  Cpu, 
  ChevronRight, 
  Layout, 
  MessageSquare,
  Sparkles,
  Command
} from 'lucide-react';
import { ChatSession, KnowledgeBase } from '../types';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  sessions: ChatSession[];
  activeSessionId: string | null;
  onSelectSession: (id: string) => void;
  knowledgeBases: KnowledgeBase[];
  activeKbId: string | null;
  onSelectKb: (id: string | null) => void;
  onToggleLeftSidebar: () => void;
  onToggleRightSidebar: () => void;
  agentTerminalAccess: boolean;
  onToggleTerminalAccess: (enabled: boolean) => void;
}

interface PaletteAction {
  id: string;
  category: 'shells' | 'knowledge_base' | 'ai_diagnostics' | 'view_tabs' | 'archives';
  title: string;
  shortcut?: string;
  icon: React.ComponentType<any>;
  run: () => void;
}

export default function CommandPalette({
  isOpen,
  onClose,
  sessions,
  activeSessionId,
  onSelectSession,
  knowledgeBases,
  activeKbId,
  onSelectKb,
  onToggleLeftSidebar,
  onToggleRightSidebar,
  agentTerminalAccess,
  onToggleTerminalAccess
}: CommandPaletteProps) {
  const [search, setSearch] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Close command palette on Escape or clicking outside
  useEffect(() => {
    if (!isOpen) return;

    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    
    // Auto-focus the input
    setTimeout(() => {
      inputRef.current?.focus();
    }, 50);

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // Custom events for external integrations (like switching tabs or executing commands)
  const dispatchCommand = (eventName: string, detail: any = {}) => {
    window.dispatchEvent(new CustomEvent(eventName, { detail }));
    onClose();
  };

  const actionsSet: PaletteAction[] = [
    // 1. AI Action commands & diagnostics
    {
      id: 'ai-diag',
      category: 'ai_diagnostics',
      title: 'Run AI Diagnostics (Drox-Prober)',
      shortcut: 'AI',
      icon: Cpu,
      run: () => {
        // Dispatch run diagnostics trigger on Workspace/Terminal
        window.dispatchEvent(new CustomEvent('run-diagnostics'));
        // Trigger a visual confirmation notice in Terminal Shell
        window.dispatchEvent(new CustomEvent('insert-terminal-command', {
          detail: { command: 'echo "✨ [COMMAND PALETTE]: AI Sovereign Diagnostic probe deployed successfully."' }
        }));
        onClose();
      }
    },
    {
      id: 'clear-term',
      category: 'ai_diagnostics',
      title: 'Clear Active Terminal Frame lines',
      shortcut: 'CLS',
      icon: Sparkles,
      run: () => {
        window.dispatchEvent(new CustomEvent('insert-terminal-command', {
          detail: { command: 'clear' }
        }));
        onClose();
      }
    },
    {
      id: 'agent-terminal-toggle',
      category: 'ai_diagnostics',
      title: `Agent Shell Access: ${agentTerminalAccess ? '✔ ENABLED' : '❌ DISABLED (Restricted)'} (Toggle)`,
      shortcut: 'ACCESS',
      icon: Cpu,
      run: () => {
        onToggleTerminalAccess(!agentTerminalAccess);
        window.dispatchEvent(new CustomEvent('insert-terminal-command', {
          detail: { command: `echo "🤖 [AGENT ACCESS PIPELINE]: Direct shell access capability toggled to: ${!agentTerminalAccess ? 'ENABLED' : 'DISABLED'}"` }
        }));
        onClose();
      }
    },

    // 2. Switching shells
    {
      id: 'shell-ps',
      category: 'shells',
      title: 'Switch Shell focus: Windows PowerShell (default)',
      shortcut: 'PS',
      icon: Terminal,
      run: () => dispatchCommand('switch-terminal-shell', { shell: 'powershell' })
    },
    {
      id: 'shell-ubuntu',
      category: 'shells',
      title: 'Switch Shell focus: Ubuntu Sandbox Subsystem',
      shortcut: 'SH',
      icon: Terminal,
      run: () => dispatchCommand('switch-terminal-shell', { shell: 'ubuntu' })
    },
    {
      id: 'shell-bash',
      category: 'shells',
      title: 'Switch Shell focus: Git Bash Compiler',
      shortcut: 'BASH',
      icon: Terminal,
      run: () => dispatchCommand('switch-terminal-shell', { shell: 'git_bash' })
    },
    {
      id: 'shell-cmd',
      category: 'shells',
      title: 'Switch Shell focus: CMD command prompt prompt',
      shortcut: 'CMD',
      icon: Terminal,
      run: () => dispatchCommand('switch-terminal-shell', { shell: 'cmd' })
    },

    // 3. Navigation View tabs
    {
      id: 'tab-chat',
      category: 'view_tabs',
      title: 'Active Tab View: Open Chat & Terminal workspace',
      icon: MessageSquare,
      run: () => dispatchCommand('switch-workspace-tab', { tab: 'chat' })
    },
    {
      id: 'tab-debug',
      category: 'view_tabs',
      title: 'Active Tab View: Open Code Debugger suite',
      icon: Cpu,
      run: () => dispatchCommand('switch-workspace-tab', { tab: 'debugger' })
    },
    {
      id: 'tab-git',
      category: 'view_tabs',
      title: 'Active Tab View: Open Git Portal logs',
      icon: Layout,
      run: () => dispatchCommand('switch-workspace-tab', { tab: 'git' })
    },
    {
      id: 'toggle-left',
      category: 'view_tabs',
      title: 'Sidebar Action: Toggle Left Session Archive & databases',
      icon: Layout,
      run: () => { onToggleLeftSidebar(); onClose(); }
    },
    {
      id: 'toggle-right',
      category: 'view_tabs',
      title: 'Sidebar Action: Toggle Right Engine parameter room',
      icon: Layout,
      run: () => { onToggleRightSidebar(); onClose(); }
    },

    // 4. Switch Knowledge bases
    {
      id: 'kb-none',
      category: 'knowledge_base',
      title: 'Reset Active Vector Context: Set No Active Context',
      icon: Database,
      run: () => { onSelectKb(null); onClose(); }
    },
    ...knowledgeBases.map(kb => ({
      id: `kb-select-${kb.id}`,
      category: 'knowledge_base' as const,
      title: `Switch active RAG context: ${kb.name} (${kb.fileCount} items)`,
      icon: Database,
      run: () => { onSelectKb(kb.id); onClose(); }
    })),

    // 5. Switch Sessions
    ...sessions.map(s => ({
      id: `session-select-${s.id}`,
      category: 'archives' as const,
      title: `Activate Session history: ${s.title}`,
      icon: MessageSquare,
      run: () => { onSelectSession(s.id); onClose(); }
    }))
  ];

  // Filter actions based on text query
  const filteredActions = actionsSet.filter(action =>
    action.title.toLowerCase().includes(search.toLowerCase()) ||
    action.category.toLowerCase().includes(search.toLowerCase())
  );

  // Keyboard navigation for items
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => (prev + 1) % filteredActions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => (prev - 1 + filteredActions.length) % filteredActions.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredActions[selectedIndex]) {
        filteredActions[selectedIndex].run();
      }
    }
  };

  return (
    <div id="command-palette-modal" className="fixed inset-0 z-50 flex items-start justify-center pt-24 bg-black/85 backdrop-blur-sm select-none animate-fadeIn">
      <div 
        ref={containerRef}
        className="width: 580px; bg-[#0E0E11]/95 border border-zinc-800 rounded shadow-2xl shadow-black/95 text-[#E4E4E7] flex flex-col overflow-hidden max-height: 440px;"
      >
        {/* Search header bar */}
        <div className="flex items-center space-x-3 px-4 py-3 border-b border-zinc-850 bg-[#070709] w-full">
          <Search className="w-4 h-4 text-blue-400 select-none width: 580px;" />
          <input
            ref={inputRef}
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Type console commands, switch shells, toggle sidebars... (CMD+K or Ctrl+K)"
            className="flex-1 bg-transparent border-0 outline-none placeholder-zinc-500 font-sans text-xs select-text focus:ring-0"
          />
          <div className="flex items-center space-x-1 select-none pointer-events-none bg-zinc-850 px-1.5 py-0.5 rounded text-[9px] text-zinc-400 border border-zinc-700/60 font-mono">
            <span>ESC</span>
          </div>
        </div>

        {/* Results Stream Area */}
        <div className="flex-1 overflow-y-auto p-2 space-y-2 select-text scrollbar-thin scrollbar-thumb-zinc-800">
          {filteredActions.length === 0 ? (
            <div className="py-6 text-center text-[10.5px] font-mono text-zinc-500">
              No matching sandbox command processes found
            </div>
          ) : (
            // Group indices
            ['ai_diagnostics', 'shells', 'knowledge_base', 'view_tabs', 'archives'].map(category => {
              const matchedItems = filteredActions.filter(x => x.category === category);
              if (matchedItems.length === 0) return null;

              const categoryLabels: Record<string, string> = {
                ai_diagnostics: '🧠 AI Operations & Diagnostics',
                shells: '💻 Interactive Terminal Shells',
                knowledge_base: '💽 Active RAG Vector Contexts',
                view_tabs: '🔧 Workspace Layouts & View Toggles',
                archives: '📜 Workspace Session History Archive'
              };

              return (
                <div key={category} className="space-y-1">
                  <div className="px-3 pt-1 pb-0.5 text-[9px] uppercase tracking-wider text-blue-500/90 font-bold font-mono">
                    {categoryLabels[category]}
                  </div>
                  <div className="space-y-0.5">
                    {matchedItems.map(item => {
                      const absoluteIndex = filteredActions.indexOf(item);
                      const isSelected = absoluteIndex === selectedIndex;
                      const Icon = item.icon;

                      return (
                        <div
                          id={`palette-item-${item.id}`}
                          key={item.id}
                          onClick={() => item.run()}
                          onMouseEnter={() => setSelectedIndex(absoluteIndex)}
                          className={`flex items-center justify-between px-3 py-1.5 rounded cursor-pointer transition-colors ${
                            isSelected 
                              ? 'bg-blue-600/15 border border-blue-500/20 text-blue-400 font-medium' 
                              : 'text-zinc-400'
                          }`}
                        >
                          <div className="flex items-center space-x-2.5 truncate flex-1 min-w-0">
                            <Icon className={`w-3.5 h-3.5 flex-shrink: 0; ${isSelected ? 'text-blue-400' : 'text-zinc-500'}`} />
                            <span className="text-[11px] font-sans truncate">{item.title}</span>
                          </div>
                          {item.shortcut && (
                            <span className="text-[8.5px] font-mono font-semibold bg-[#1a1a1f] px-1.5 py-0.5 rounded border border-zinc-800 text-zinc-400">
                              {item.shortcut}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Action Center Footer Navigation Indicator */}
        <div className="bg-[#070709] border-t border-zinc-850 py-1.5 px-4 font-mono text-[9px] text-zinc-500 select-none flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <span className="flex items-center space-x-1">
              <span>↑↓</span> <span>Navigate</span>
            </span>
            <span className="flex items-center space-x-1">
              <span>Enter</span> <span>Execute</span>
            </span>
          </div>
          <div className="flex items-center space-x-1">
            <Command className="w-2.5 h-2.5 text-zinc-500" />
            <span>DroxLLM Prompting Terminal</span>
          </div>
        </div>
      </div>
    </div>
  );
}
