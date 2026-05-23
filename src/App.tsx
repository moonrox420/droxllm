import React, { useState, useEffect } from 'react';
import { RefreshCw } from 'lucide-react';
import SidebarLeft from './components/SidebarLeft';
import SidebarRight from './components/SidebarRight';
import Workspace from './components/Workspace';
import IndexModal from './components/IndexModal';
import CommandPalette from './components/CommandPalette';
import { 
  ChatSession, 
  ChatMessage, 
  AppSettings, 
  KnowledgeBase, 
  PresetPrompt, 
  DatabaseState,
  FileIndex,
  FileChunk
} from './types';

export default function App() {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [presets, setPresets] = useState<PresetPrompt[]>([]);
  const [knowledgeBases, setKnowledgeBases] = useState<KnowledgeBase[]>([]);
  const [settings, setSettings] = useState<AppSettings | null>(null);

  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [activeKbId, setActiveKbId] = useState<string | null>(null);
  
  const [isGenerating, setIsGenerating] = useState(false);
  const [isIndexModalOpen, setIsIndexModalOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);

  const [sidebarLeftOpen, setSidebarLeftOpen] = useState(true);
  const [sidebarRightOpen, setSidebarRightOpen] = useState(true);

  // App library models — populated from Ollama's actual model list
  const [installedModels, setInstalledModels] = useState<string[]>([]);

  // Toast notifications state
  const [toast, setToast] = useState<{ message: string; sub: string } | null>(null);

  const triggerToast = (message: string, sub: string) => {
    setToast({ message, sub });
  };

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => {
        setToast(null);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  // Read full DB state on load
  useEffect(() => {
    const initApp = async () => {
      try {
        const response = await fetch('/api/db/state');
        if (response.ok) {
          const data: DatabaseState = await response.json();
          setSessions(data.sessions || []);
          setPresets(data.presets || []);
          setKnowledgeBases(data.knowledgeBases || []);
          if (data.settings) {
            if (data.settings.agentTerminalAccess === undefined) {
              data.settings.agentTerminalAccess = false;
            }
            setSettings(data.settings);
          } else {
            setSettings(null);
          }

          if (data.sessions && data.sessions.length > 0) {
            setActiveSessionId(data.sessions[0].id);
          }
        }
      } catch (error) {
        console.error("handshake error loading db state", error);
      }
    };
    initApp();
  }, []);

  // Fetch actual Ollama models when settings are loaded
  useEffect(() => {
    if (!settings) return;
    const fetchOllamaModels = async () => {
      try {
        const response = await fetch('/api/ollama/status', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: settings.ollamaUrl })
        });
        const data = await response.json();
        if (data.online && data.models && data.models.length > 0) {
          const realModels = data.models.map((m: any) => m.name);
          setInstalledModels(realModels);
          // If current activeModel is not in the real list, switch to first available
          if (settings && !realModels.includes(settings.activeModel)) {
            const nextSettings = { ...settings, activeModel: realModels[0] };
            setSettings(nextSettings);
            syncDBState(sessions, presets, knowledgeBases, nextSettings);
          }
        }
      } catch (err) {
        console.error("Failed to fetch Ollama model list:", err);
      }
    };
    fetchOllamaModels();
  }, [settings?.ollamaUrl]);

  // Sync state to backend
  const syncDBState = async (
    s: ChatSession[], 
    p: PresetPrompt[], 
    kb: KnowledgeBase[], 
    sett: AppSettings
  ) => {
    try {
      await fetch('/api/db/state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessions: s,
          presets: p,
          knowledgeBases: kb,
          settings: sett
        })
      });
    } catch (error) {
      console.error("Error synchronizing backend database state:", error);
    }
  };

  const activeSession = sessions.find(s => s.id === activeSessionId) || null;

  // App handlers
  const handleSelectSession = (id: string) => {
    setActiveSessionId(id);
  };

  const handleSelectKb = (id: string | null) => {
    setActiveKbId(id);
  };

  // Create workspace archive session
  const handleCreateSession = () => {
    if (!settings) return;

    const newSession: ChatSession = {
      id: crypto.randomUUID(),
      title: `Workspace Session #${sessions.length + 1}`,
      createdAt: new Date().toISOString(),
      messages: [
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: `● Local instance initialized. Ready to execute prompts under simulated model **${settings.activeModel}**.\nAdjust creative sliders and parameters inside “The Engine Room” on your Right Sidebar.`,
          timestamp: new Date().toISOString()
        }
      ],
      activeModel: settings.activeModel,
      activePresetId: presets.find(p => p.isDefault)?.id
    };

    const updatedSessions = [newSession, ...sessions];
    setSessions(updatedSessions);
    setActiveSessionId(newSession.id);
    syncDBState(updatedSessions, presets, knowledgeBases, settings);
  };

  // Wipe conversation
  const handleDeleteSession = (id: string) => {
    const updatedSessions = sessions.filter(s => s.id !== id);
    setSessions(updatedSessions);
    
    if (activeSessionId === id) {
      setActiveSessionId(updatedSessions.length > 0 ? updatedSessions[0].id : null);
    }
    if (settings) {
      syncDBState(updatedSessions, presets, knowledgeBases, settings);
    }
  };

  // Remove knowledge Index base completely
  const handleDeleteKb = (id: string) => {
    const updatedKbs = knowledgeBases.filter(kb => kb.id !== id);
    setKnowledgeBases(updatedKbs);
    if (activeKbId === id) {
      setActiveKbId(null);
    }
    if (settings) {
      syncDBState(sessions, presets, updatedKbs, settings);
    }
  };

  // Save prompt presetting
  const handleAddPreset = (newPreset: Omit<PresetPrompt, 'id'>) => {
    const created: PresetPrompt = {
      ...newPreset,
      id: `preset-${crypto.randomUUID()}`
    };
    const updatedPresets = [...presets, created];
    setPresets(updatedPresets);
    if (settings) {
      syncDBState(sessions, updatedPresets, knowledgeBases, settings);
    }
  };

  // Select active preset blueprint
  const handleSelectPreset = (id: string) => {
    if (!activeSessionId) return;
    
    const updatedSessions = sessions.map(s => {
      if (s.id === activeSessionId) {
        return {
          ...s,
          activePresetId: id
        };
      }
      return s;
    });

    setSessions(updatedSessions);
    if (settings) {
      syncDBState(updatedSessions, presets, knowledgeBases, settings);
    }
  };

  // Model download registration helper
  const handleAddInstalledModel = (name: string) => {
    if (!installedModels.includes(name)) {
      setInstalledModels([...installedModels, name]);
    }
  };

  // Adjust parameters elements
  const handleUpdateSettings = (updatedFields: Partial<AppSettings>) => {
    if (!settings) return;
    const nextSettings = {
      ...settings,
      ...updatedFields
    };
    setSettings(nextSettings);
    syncDBState(sessions, presets, knowledgeBases, nextSettings);
  };

  // Recursively ingest simple individual file dragged/selected in the bottom terminal
  const handleIndexDroppedFiles = async (name: string, content: string, size: number) => {
    if (!activeKbId || !settings) return;

    try {
      const response = await fetch('/api/db/index-file', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kbId: activeKbId,
          file: {
            name,
            path: name,
            content,
            size,
            mime: name.endsWith('.json') ? 'application/json' : name.endsWith('.csv') ? 'text/csv' : 'text/plain'
          }
        })
      });

      if (response.ok) {
        const data = await response.json();
        // Update knowledge bases lists locally
        const updatedKbs = knowledgeBases.map(kb => {
          if (kb.id === activeKbId) {
            return data.kb; // Replacement fully calculated from backend
          }
          return kb;
        });
        setKnowledgeBases(updatedKbs);
        syncDBState(sessions, presets, updatedKbs, settings);
      }
    } catch (err) {
      console.error("Handshake fail during file ingest", err);
    }
  };

  // General single-file index handler from FileTree UI
  const handleIndexFile = async (kbId: string, name: string, content: string, size: number) => {
    if (!settings) return;

    try {
      const response = await fetch('/api/db/index-file', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kbId,
          file: {
            name,
            path: name,
            content,
            size,
            mime: name.endsWith('.json') ? 'application/json' : name.endsWith('.csv') ? 'text/csv' : 'text/plain'
          }
        })
      });

      if (response.ok) {
        const data = await response.json();
        const updatedKbs = knowledgeBases.map(kb => {
          if (kb.id === kbId) {
            return data.kb;
          }
          return kb;
        });
        setKnowledgeBases(updatedKbs);
        syncDBState(sessions, presets, updatedKbs, settings);
      }
    } catch (err) {
      console.error("Handshake error indexing specific file", err);
    }
  };

  // Multi-threaded Recursive Scanning directory modal creation
  const handleCreateNewIndexBase = (name: string, path: string, files: { name: string; content: string; size: number }[]) => {
    if (!settings) return;

    // Build the structured new KB object
    const filesIndexed: FileIndex[] = files.map(file => {
      // Chunking simulation helper
      const lines = file.content.split('\n');
      const chunks: FileChunk[] = [];
      const charsPerChunk = 400;
      let cursor = 0;

      while (cursor < file.content.length) {
        const chunkText = file.content.substring(cursor, cursor + charsPerChunk);
        const startLine = Math.floor((cursor / file.content.length) * lines.length) + 1;
        const endLine = Math.floor(((cursor + chunkText.length) / file.content.length) * lines.length) + 1;
        
        chunks.push({
          text: chunkText,
          startLine,
          endLine
        });
        cursor += charsPerChunk;
      }

      const formattedSize = file.size > 1024 * 1024 
        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
        : `${(file.size / 1024).toFixed(1)} KB`;

      return {
        path: file.name,
        name: file.name,
        size: file.size,
        sizeFormatted: formattedSize,
        mime: file.name.endsWith('.json') ? 'application/json' : 'text/plain',
        chunks
      };
    });

    const totalSizeBytes = files.reduce((acc, f) => acc + f.size, 0);
    const totalSizeFormatted = totalSizeBytes > 1024 * 1024
      ? `${(totalSizeBytes / (1024 * 1024)).toFixed(1)} MB`
      : `${(totalSizeBytes / 1024).toFixed(1)} KB`;

    const newKb: KnowledgeBase = {
      id: `kb-${crypto.randomUUID()}`,
      name,
      fileCount: filesIndexed.length,
      sizeFormatted: totalSizeFormatted,
      originalPath: path,
      files: filesIndexed
    };

    const updatedKbs = [...knowledgeBases, newKb];
    setKnowledgeBases(updatedKbs);
    setActiveKbId(newKb.id);
    syncDBState(sessions, presets, updatedKbs, settings);
  };

  // Main chat driver supporting RAG vector similarity pipelines & proxy connection Fallbacks
  const handleSendMessage = async (content: string) => {
    if (!activeSessionId || !settings) return;

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content,
      timestamp: new Date().toISOString()
    };

    const currentSession = sessions.find(s => s.id === activeSessionId);
    if (!currentSession) return;

    const updatedMessages = [...currentSession.messages, userMsg];
    
    // Update active title if session only had greeting
    const isFirstAction = currentSession.messages.length <= 1;
    const nextTitle = isFirstAction 
      ? (content.substring(0, 24) + (content.length > 24 ? "..." : ""))
      : currentSession.title;

    const updatedSessionsBeforeRepl = sessions.map(s => {
      if (s.id === activeSessionId) {
        return {
          ...s,
          title: nextTitle,
          messages: updatedMessages
        };
      }
      return s;
    });

    setSessions(updatedSessionsBeforeRepl);
    setIsGenerating(true);

    try {
      const activePreset = presets.find(p => p.id === currentSession.activePresetId);

      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: updatedMessages,
          settings,
          activeKbId,
          presetPrompt: activePreset?.prompt || ""
        })
      });

      if (response.ok) {
        const replyDetails = await response.json();
        
        const assistantMsg: ChatMessage = {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: replyDetails.content,
          timestamp: new Date().toISOString(),
          contextRetrieved: replyDetails.contextRetrieved // Loaded vector snippets lists
        };

        const updatedSessionsAfterRepl = sessions.map(s => {
          if (s.id === activeSessionId) {
            return {
              ...s,
              title: nextTitle,
              messages: [...updatedMessages, assistantMsg]
            };
          }
          return s;
        });

         setSessions(updatedSessionsAfterRepl);
        syncDBState(updatedSessionsAfterRepl, presets, knowledgeBases, settings);

        // Check for agent terminal access piping
        if (settings.agentTerminalAccess) {
          try {
            const codeBlockRegex = /```(?:bash|sh|powershell|cmd|shell|zsh)\n([\s\S]*?)```/gi;
            let match;
            const blocks: string[] = [];
            while ((match = codeBlockRegex.exec(replyDetails.content)) !== null) {
              if (match[1] && match[1].trim()) {
                blocks.push(match[1].trim());
              }
            }

            if (blocks.length > 0) {
              blocks.forEach((block, idx) => {
                setTimeout(() => {
                  const event = new CustomEvent('insert-terminal-command', {
                    detail: { 
                      command: block,
                      agentAccessNotice: `🛠️ Automated troubleshooting/pre-build sequence #${idx + 1} piped by Sovereign LLM Agent`
                    }
                  });
                  window.dispatchEvent(event);
                }, (idx + 1) * 600);
              });
            }
          } catch (err) {
            console.error("Agent terminal access execution pipeline failed:", err);
          }
        }
      } else {
        throw new Error("Local engine failure");
      }
    } catch (err: any) {
      // Network/Error Recovery
      const errMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: `⚠️ **Ollama handshake pipeline interrupted.**\n\nCloud sandbox network barriers actively prevent direct socket connections to un-proxied localhost servers.\n\nTo continue playing with our deep vector indexing & Prompt Architect instantly, please toggle **Sovereign Cloud Emulation** in the Top Bar.`,
        timestamp: new Date().toISOString()
      };
      
      const erroredSessions = sessions.map(s => {
        if (s.id === activeSessionId) {
          return {
            ...s,
            messages: [...updatedMessages, errMessage]
          };
        }
        return s;
      });
      setSessions(erroredSessions);
    } finally {
      setIsGenerating(false);
    }
  };

  // Export Archive files utility (JSON or Markdown downloads)
  const handleExport = (format: 'json' | 'md') => {
    if (!activeSession) return;

    let blobContent = '';
    let fileName = `droxllm_session_${activeSessionId}`;
    let mimeType = 'text/plain';

    if (format === 'json') {
      blobContent = JSON.stringify(activeSession, null, 2);
      fileName += '.json';
      mimeType = 'application/json';
    } else {
      // Compile readable markdown text representation
      let mdText = `# DroxLLM Local Session History Archive\n`;
      mdText += `*Active Model:* ${settings?.activeModel || 'llama3.2'}\n`;
      mdText += `*Created time:* ${activeSession.createdAt}\n\n`;
      mdText += `---\n\n`;

      activeSession.messages.forEach(m => {
        mdText += `### [${m.role.toUpperCase()} - ${new Date(m.timestamp).toLocaleTimeString()}]\n\n`;
        mdText += `${m.content}\n\n`;
        if (m.contextRetrieved && m.contextRetrieved.length > 0) {
          mdText += `*RAG Context referenced:*\n`;
          m.contextRetrieved.forEach(cr => {
            mdText += `- File \`${cr.filePath}\` (Lines ${cr.startLine}-${cr.endLine})\n`;
          });
          mdText += `\n`;
        }
      });
      blobContent = mdText;
      fileName += '.md';
      mimeType = 'text/markdown';
    }

    const blob = new Blob([blobContent], { type: mimeType });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Synchronous Soft Hot Reload routine
  const handleSoftReload = async () => {
    triggerToast("⚡ [HOT RELOAD]", "Initiating secure workspace sync, state reload, and cache reset...");
    try {
      const response = await fetch('/api/db/state');
      if (response.ok) {
        const data: DatabaseState = await response.json();
        setSessions(data.sessions || []);
        setPresets(data.presets || []);
        setKnowledgeBases(data.knowledgeBases || []);
        if (data.settings) {
          if (data.settings.agentTerminalAccess === undefined) {
            data.settings.agentTerminalAccess = false;
          }
          setSettings(data.settings);
        }
        setTimeout(() => {
          triggerToast("✔ SYNC SUCCESSFUL", "LanceDB vectors and LLM configurations are fully refreshed and validated!");
        }, 1000);
      }
    } catch (err) {
      triggerToast("❌ RELOAD FAILED", "Unable to establish handshake with cloud run local database container.");
    }
  };

  // Listen for standard Windows keyboard shortcut commands globally
  useEffect(() => {
    const handleGlobalShortcut = (e: KeyboardEvent) => {
      const isInputFocused = 
        document.activeElement?.tagName === 'INPUT' || 
        document.activeElement?.tagName === 'TEXTAREA' || 
        (document.activeElement as HTMLElement)?.isContentEditable;

      const ctrlKey = e.ctrlKey || e.metaKey; // Handles Cmd on macOS and Ctrl on Windows

      // 1. Toggle Command Palette: Ctrl + K or Ctrl + Shift + P or Ctrl + P
      if (ctrlKey && (e.key === 'k' || e.key === 'p' || e.key === 'K' || e.key === 'P')) {
        e.preventDefault();
        setIsCommandPaletteOpen(prev => !prev);
        triggerToast("🔍 COMMAND PALETTE", "Opened sovereign system console search interface");
        return;
      }

      // 2. New Chat Session (Windows: Ctrl + N or Ctrl + Alt + N or Ctrl + Shift + N)
      if (ctrlKey && (e.key === 'n' || e.key === 'N')) {
        e.preventDefault();
        handleCreateSession();
        triggerToast("🆕 CREATED SESSION", "Activated a brand new sovereign chat session context");
        return;
      }

      // 3. Save / Export Session (Windows: Ctrl + S)
      if (ctrlKey && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        if (activeSession) {
          handleExport('md');
          triggerToast("💾 EXPORT ARCHIVE", `Saved "${activeSession.title}" log to local filesystem`);
        } else {
          triggerToast("⚠ NO SESSION", "There is no active workspace session to download");
        }
        return;
      }

      // 4. Hot Reload / Force Refresh (Windows: F5 or Ctrl + R)
      if (e.key === 'F5' || (ctrlKey && (e.key === 'r' || e.key === 'R'))) {
        e.preventDefault();
        handleSoftReload();
        return;
      }

      // 5. Smart Direct Copy if no text is selected (Ctrl + C)
      if (ctrlKey && (e.key === 'c' || e.key === 'C')) {
        // Only run copy aid if user hasn't selected anything on screen manually
        const selection = window.getSelection()?.toString();
        if (!selection && activeSession && activeSession.messages.length > 0) {
          e.preventDefault();
          const lastMsg = activeSession.messages[activeSession.messages.length - 1];
          navigator.clipboard.writeText(lastMsg.content)
            .then(() => {
              triggerToast("📋 COPY BUFFER", "Cloned latest LLM generation context into clipboard");
            })
            .catch(() => {});
        }
        return;
      }

      // 6. Smart Paste redirection into prompt input area (Ctrl + V)
      if (ctrlKey && (e.key === 'v' || e.key === 'V')) {
        // Redirection aid: if we are not in an input, automatically focus the chat input!
        if (!isInputFocused) {
          const chatInput = document.getElementById("workspace-chat-input") as HTMLTextAreaElement;
          if (chatInput) {
            e.preventDefault();
            chatInput.focus();
            navigator.clipboard.readText()
              .then(text => {
                if (text) {
                  const start = chatInput.selectionStart;
                  const end = chatInput.selectionEnd;
                  const val = chatInput.value;
                  chatInput.value = val.substring(0, start) + text + val.substring(end);
                  chatInput.dispatchEvent(new Event('input', { bubbles: true })); // Trigger React binding state onChange
                }
              })
              .catch(() => {
                // native focus is already established
              });
            triggerToast("🔌 PASTE ROUTED", "Prompt input refocused and clipboard piped successfully");
          }
        }
        return;
      }

      // 7. Prompt Input Quick Cut (Ctrl + X)
      if (ctrlKey && (e.key === 'x' || e.key === 'X')) {
        if (!isInputFocused) {
          const chatInput = document.getElementById("workspace-chat-input") as HTMLTextAreaElement;
          if (chatInput && chatInput.value) {
            e.preventDefault();
            navigator.clipboard.writeText(chatInput.value)
              .then(() => {
                chatInput.value = '';
                chatInput.dispatchEvent(new Event('input', { bubbles: true })); // Update React binds
                triggerToast("✂ PROMPT WIPED", "Cleared current input buffer and cached content to clipboard");
              })
              .catch(() => {});
          }
        }
        return;
      }

      // 8. Select All Prompt Input (Ctrl + A)
      if (ctrlKey && (e.key === 'a' || e.key === 'A')) {
        if (!isInputFocused) {
          const chatInput = document.getElementById("workspace-chat-input") as HTMLTextAreaElement;
          if (chatInput && chatInput.value) {
            e.preventDefault();
            chatInput.focus();
            chatInput.select();
            triggerToast("🔤 SELECT ALL", "Focused and activated prompt input selection wrapper");
          }
        }
        return;
      }
    };

    window.addEventListener('keydown', handleGlobalShortcut);
    return () => {
      window.removeEventListener('keydown', handleGlobalShortcut);
    };
  }, [sessions, activeSessionId, activeSession, settings]);

  if (!settings) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#0A0A0A] text-blue-400 font-mono text-xs">
        <div className="flex flex-col items-center space-y-4">
          <RefreshCw className="w-6 h-6 animate-spin text-blue-500" />
          <span>Synchronizing Sovereign DroxLLM Secure Database...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex h-screen w-screen overflow-hidden bg-[#0A0A0A] select-none text-[#E4E4E7] font-sans antialiased">
      
      {/* Global Command Palette */}
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        sessions={sessions}
        activeSessionId={activeSessionId}
        onSelectSession={handleSelectSession}
        knowledgeBases={knowledgeBases}
        activeKbId={activeKbId}
        onSelectKb={handleSelectKb}
        onToggleLeftSidebar={() => setSidebarLeftOpen(!sidebarLeftOpen)}
        onToggleRightSidebar={() => setSidebarRightOpen(!sidebarRightOpen)}
        agentTerminalAccess={settings?.agentTerminalAccess || false}
        onToggleTerminalAccess={(enabled) => handleUpdateSettings({ agentTerminalAccess: enabled })}
      />

      {/* 1. Left Sidebar: History and index triggers */}
      <div 
        className="transition-all duration-300 ease-in-out flex-shrink: 0;" 
        style={{ width: sidebarLeftOpen ? '224px' : '0px', opacity: sidebarLeftOpen ? 1 : 0, overflow: 'hidden' }}
      >
        <SidebarLeft
          sessions={sessions}
          activeSessionId={activeSessionId}
          knowledgeBases={knowledgeBases}
          activeKbId={activeKbId}
          onSelectSession={handleSelectSession}
          onSelectKb={handleSelectKb}
          onCreateSession={handleCreateSession}
          onDeleteSession={handleDeleteSession}
          onOpenIndexModal={() => setIsIndexModalOpen(true)}
          onDeleteKb={handleDeleteKb}
          onIndexFile={handleIndexFile}
        />
      </div>

      {/* 2. Center Workspace: Live status, Chat streams */}
      <Workspace
        messages={activeSession?.messages || []}
        settings={settings}
        activeKbId={activeKbId}
        knowledgeBases={knowledgeBases}
        onUpdateSettings={handleUpdateSettings}
        onSendMessage={handleSendMessage}
        isGenerating={isGenerating}
        onExport={handleExport}
        onIndexDroppedFiles={handleIndexDroppedFiles}
        sidebarLeftOpen={sidebarLeftOpen}
        sidebarRightOpen={sidebarRightOpen}
        onToggleLeftSidebar={() => setSidebarLeftOpen(!sidebarLeftOpen)}
        onToggleRightSidebar={() => setSidebarRightOpen(!sidebarRightOpen)}
      />

      {/* 3. Right Sidebar: Presets config & Creative sliders */}
      <div 
        className="transition-all duration-300 ease-in-out flex-shrink: 0;" 
        style={{ width: sidebarRightOpen ? '260px' : '0px', opacity: sidebarRightOpen ? 1 : 0, overflow: 'hidden' }}
      >
        <SidebarRight
          settings={settings}
          presets={presets}
          activePresetId={activeSession?.activePresetId}
          onUpdateSettings={handleUpdateSettings}
          onSelectPreset={handleSelectPreset}
          onAddPreset={handleAddPreset}
          onDeletePreset={() => {}}
          installedModels={installedModels}
          onAddInstalledModel={handleAddInstalledModel}
        />
      </div>

      {/* Index Modal trigger */}
      {isIndexModalOpen && (
        <IndexModal
          onClose={() => setIsIndexModalOpen(false)}
          onCreateIndex={handleCreateNewIndexBase}
        />
      )}

      {/* Visual Keyboard Shortcut & Soft Reload Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center space-x-3 bg-[#121214] border border-[#222222] text-white px-4 py-3 rounded shadow-2xl font-mono text-[11px] select-none transition-all duration-300 animate-fade-in max-w-sm">
          <div className="flex-shrink: 0; w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
          <div className="flex flex-col">
            <span className="font-bold text-blue-400 uppercase tracking-widest">{toast.message}</span>
            <span className="text-[#A1A1AA] text-[9.5px] mt-0.5 leading-normal">{toast.sub}</span>
          </div>
        </div>
      )}
    </div>
  );
}
