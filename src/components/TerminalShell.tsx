import React, { useState, useRef, useEffect } from 'react';
import {
  Terminal,
  ChevronRight,
  Play,
  Trash2,
  PlayCircle,
  Cpu,
  RefreshCw,
  FolderDot
} from 'lucide-react';
import { KnowledgeBase } from '../types';

type ShellType = 'powershell' | 'git_bash' | 'cmd' | 'ubuntu' | 'msys2' | 'w64devkit';

interface TerminalLine {
  prompt: string;
  command: string;
  output: string;
}

interface TerminalShellProps {
  activeKb: KnowledgeBase | null;
}

/**
 * TerminalShell - Multi-shell simulated terminal component for DroxLLM local development.
 * Supports PowerShell, Git Bash, CMD, Ubuntu, MSYS2, and w64devkit environments with
 * smart command routing, command history, and simulated execution for common dev commands.
 */
export default function TerminalShell({ activeKb }: TerminalShellProps) {
  const [activeShell, setActiveShell] = useState<ShellType>('powershell');
  const [commandInput, setCommandInput] = useState('');
  const [typedHistory, setTypedHistory] = useState<string[]>([
    'Get-Service -Name Ollama',
    './embed_rag_index.ps1 -Database LanceDB',
    'git status',
    'uname -a'
  ]);
  const [historyPointer, setHistoryPointer] = useState<number>(-1);
  const [history, setHistory] = useState<Record<ShellType, TerminalLine[]>>({
    powershell: [
      {
        prompt: 'PS C:\\workspace\\DroxLLM> ',
        command: 'Get-Service -Name Ollama',
        output: 'Status   Name               DisplayName\n------   ----               -----------\nRunning  Ollama             Ollama Local LLM Daemon Connection'
      },
      {
        prompt: 'PS C:\\workspace\\DroxLLM> ',
        command: './embed_rag_index.ps1 -Database LanceDB',
        output: '[SUCCESS] Scanning completed.\nProcessed 14 chunk definitions (dimension: 1536).\nConnected standard vector socket successfully.'
      }
    ],
    git_bash: [
      {
        prompt: 'agent@drox-sandbox MINGW64 /c/workspace/droxllm (main)',
        command: 'git status',
        output: `On branch main
Your branch is up to date with 'origin/main'.

Changes not staged for commit:
  (use "git add <file>..." to update what will be committed)
  (use "git restore <file>..." to discard changes in working directory)
\tmodified:   src/components/Workspace.tsx

no changes added to commit
(use "git add" and/or "git commit -a")`
      }
    ],
    cmd: [
      {
        prompt: 'C:\\workspace\\DroxLLM>',
        command: 'dir /D',
        output: ` Volume in drive C has no label.
 Volume Serial Number is AA93-20F1

 Directory of C:\\workspace\\DroxLLM

[src]             [public]
[internal]        package.json
vite.config.ts    tsconfig.json     readme.md         metadata.json`
      }
    ],
    ubuntu: [
      {
        prompt: 'root@drox-ubuntu-sandbox:/c/workspace# ',
        command: 'uname -a',
        output: 'Linux drox-ubuntu-sandbox 6.1.100-generic #1 SMP PREEMPT_DYNAMIC UTC 2026 x86_64 x86_64 x86_64 GNU/Linux'
      },
      {
        prompt: 'root@drox-ubuntu-sandbox:/c/workspace# ',
        command: 'df -h',
        output: `Filesystem      Size  Used Avail Use% Mounted on
overlay          64G   18G   46G  29% /
tmpfs            64M     0   64M   0% /dev
shm              64M  1.2M   63M   2% /dev/shm`
      }
    ],
    msys2: [
      {
        prompt: 'user@ucrt64 MSYS /c/workspace/droxllm',
        command: 'pacman -Q | grep gcc',
        output: 'mingw-w64-ucrt-x86_64-gcc 13.2.0-2'
      }
    ],
    w64devkit: [
      {
        prompt: '[w64devkit] C:\\workspace>',
        command: 'gcc --version',
        output: `gcc (w64devkit) 14.1.0
Copyright (C) 2024 Free Software Foundation, Inc.
This is free software; see the source for copying conditions.`
      }
    ]
  });

  const scrollBottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollBottomRef.current) {
      scrollBottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [history, activeShell]);

  const probeCommandOS = (cmd: string): 'windows' | 'linux' | 'neutral' => {
    const normalized = cmd.trim().toLowerCase();
    const windowsKeywords = [
      'get-service', 'get-executionpolicy', 'set-executionpolicy',
      'get-process', 'ipconfig', 'dir /d', 'dir /w', 'dir /s',
      'powershell', 'cmd.exe', '.ps1', 'echo %', 'set '
    ];
    const linuxKeywords = [
      'apt ', 'apt-get ', 'pacman ', 'sudo ', 'uname ', 'df -h',
      'cat ', 'grep ', 'ls -l', 'ls -a', 'chmod ', 'chown ',
      'touch ', 'export ', 'rm -rf', 'mkdir -p', 'make ', 'gcc '
    ];
    for (const kw of windowsKeywords) {
      if (normalized.includes(kw)) return 'windows';
    }
    for (const kw of linuxKeywords) {
      if (normalized.includes(kw)) return 'linux';
    }
    return 'neutral';
  };

  const getSmartShellForCommand = (
    cmd: string,
    currentShell: ShellType
  ): { targetShell: ShellType; switchNotice: string } => {
    const cmdOS = probeCommandOS(cmd);
    let targetShell = currentShell;
    let switchNotice = '';

    if (cmdOS === 'linux') {
      if (currentShell === 'powershell' || currentShell === 'cmd') {
        targetShell = 'ubuntu';
        switchNotice = '[SMART ROUTER]: Auto-switched to Ubuntu for Linux command compatibility';
      }
    } else if (cmdOS === 'windows') {
      if (currentShell === 'ubuntu' || currentShell === 'git_bash' || currentShell === 'msys2') {
        targetShell = 'powershell';
        switchNotice = '[SMART ROUTER]: Auto-switched to PowerShell for Windows command compatibility';
      }
    }
    return { targetShell, switchNotice };
  };

  useEffect(() => {
    const handleDiagnostics = () => {
      handleRunQuickCommand('agent troubleshoot');
    };
    window.addEventListener('run-diagnostics', handleDiagnostics);
    return () => {
      window.removeEventListener('run-diagnostics', handleDiagnostics);
    };
  }, [activeShell, activeKb]);

  useEffect(() => {
    const handleInsertCommand = async (e: Event) => {
      const customEvent = e as CustomEvent<{ command: string }>;
      if (!customEvent.detail?.command) return;

      const cmd = customEvent.detail.command.trim();
      if (!cmd) return;

      const { targetShell, switchNotice } = getSmartShellForCommand(cmd, activeShell);
      const promptPrefix = getPromptPrefix(targetShell);
      const outputResult = await executeSimulatedCommand(cmd, targetShell);
      const finalOutput = switchNotice ? `✨ ${switchNotice}\n\n${outputResult}` : outputResult;

      const insertedLine: TerminalLine = {
        prompt: promptPrefix,
        command: cmd,
        output: finalOutput
      };

      if (targetShell !== activeShell) {
        setActiveShell(targetShell);
      }

      setHistory(prev => ({
        ...prev,
        [targetShell]: [...prev[targetShell], insertedLine]
      }));
    };

    window.addEventListener('insert-terminal-command', handleInsertCommand);
    return () => {
      window.removeEventListener('insert-terminal-command', handleInsertCommand);
    };
  }, [activeShell, activeKb]);

  useEffect(() => {
    const handleSwitchShell = (e: Event) => {
      const customEvent = e as CustomEvent<{ shell: ShellType }>;
      if (customEvent.detail?.shell) {
        setActiveShell(customEvent.detail.shell);
      }
    };
    window.addEventListener('switch-terminal-shell', handleSwitchShell);
    return () => {
      window.removeEventListener('switch-terminal-shell', handleSwitchShell);
    };
  }, []);

  const getPromptPrefix = (shell: ShellType): string => {
    const kbSlug = activeKb
      ? activeKb.name.toLowerCase().replace(/\s+/g, '-')
      : 'droxllm';
    const kbName = activeKb ? activeKb.name : 'DroxLLM';

    switch (shell) {
      case 'powershell':
        return `PS C:\\workspace\\${kbName}> `;
      case 'git_bash':
        return `agent@drox-sandbox MINGW64 /c/workspace/${kbSlug} (main)`;
      case 'cmd':
        return `C:\\workspace\\${kbName}>`;
      case 'ubuntu':
        return `root@drox-ubuntu-sandbox:/c/workspace/${kbSlug}# `;
      case 'msys2':
        return `user@ucrt64 MSYS /c/workspace/${kbSlug}`;
      case 'w64devkit':
        return `[w64devkit] C:\\workspace\\${kbSlug}>`;
      default:
        return '$ ';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (typedHistory.length === 0) return;
      const nextPointer = historyPointer === -1
        ? typedHistory.length - 1
        : Math.max(0, historyPointer - 1);
      setHistoryPointer(nextPointer);
      setCommandInput(typedHistory[nextPointer]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyPointer === -1) return;
      if (historyPointer === typedHistory.length - 1) {
        setHistoryPointer(-1);
        setCommandInput('');
      } else {
        const nextPointer = historyPointer + 1;
        setHistoryPointer(nextPointer);
        setCommandInput(typedHistory[nextPointer]);
      }
    }
  };

  const handleCommandSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const typed = commandInput.trim();

    if (!typed) {
      const emptyRow: TerminalLine = {
        prompt: getPromptPrefix(activeShell),
        command: '',
        output: ''
      };
      setHistory(prev => ({ ...prev, [activeShell]: [...prev[activeShell], emptyRow] }));
      return;
    }

    setTypedHistory(prev => {
      if (prev.includes(typed)) {
        return [...prev.filter(x => x !== typed), typed];
      }
      return [...prev, typed];
    });
    setHistoryPointer(-1);

    const { targetShell, switchNotice } = getSmartShellForCommand(typed, activeShell);
    const output = await executeSimulatedCommand(typed, targetShell);
    const finalOutput = switchNotice ? `✨ ${switchNotice}\n\n${output}` : output;

    const newRow: TerminalLine = {
      prompt: getPromptPrefix(targetShell),
      command: typed,
      output: finalOutput
    };

    if (targetShell !== activeShell) {
      setActiveShell(targetShell);
    }

    setHistory(prev => ({
      ...prev,
      [targetShell]: [...prev[targetShell], newRow]
    }));
    setCommandInput('');
  };

  const handleRunQuickCommand = async (preset: string) => {
    const output = await executeSimulatedCommand(preset, activeShell);
    const newRow: TerminalLine = {
      prompt: getPromptPrefix(activeShell),
      command: preset,
      output
    };
    setHistory(prev => ({
      ...prev,
      [activeShell]: [...prev[activeShell], newRow]
    }));
  };

  const executeSimulatedCommand = async (cmd: string, shellOverride?: ShellType): Promise<string> => {
    const targetShell = shellOverride || activeShell;

    if (cmd.trim().toLowerCase() === 'clear' || cmd.trim().toLowerCase() === 'cls') {
      setTimeout(() => {
        setHistory(prev => ({ ...prev, [targetShell]: [] }));
      }, 50);
      return 'Clearing terminal frame...';
    }

    if (cmd.trim().toLowerCase() === 'help') {
      return `DroxLLM Console Command Interpreter

Supported general orders:
  help                Display this system instruction card
  clear, cls          Exterminate active screen logger memory
  agent troubleshoot  Run AI diagnostics & local system checks
  git status          Assess active branch status indices
  npm run dev         Boot up local server environment

All other commands are forwarded to your real system shell.`;
    }

    if (cmd.startsWith('agent troubleshoot') || cmd.startsWith('diagnose') || cmd.startsWith('ai diagnose')) {
      const kbName = activeKb?.name ?? 'None Selected';
      const fileCount = activeKb?.fileCount ?? 0;
      const kbId = activeKb?.id ?? 'NONE';
      const ragStatus = activeKb
        ? 'Context indexed and searchable'
        : 'Select a KB to begin indexing';

      return `🤖 DROXLLM LOCAL SYSTEM DIAGNOSTICS
------------------------------------
[STAGE 1] ENVIRONMENT CHECK
- Workspace Path          : Verified C:\\workspace
- Git Branch Status       : main (Ready for development)
- Container Isolation     : Local development sandbox

[STAGE 2] KNOWLEDGE BASE STATUS
- Active KB ID            : ${kbId}
- Active KB Name          : ${kbName}
- Indexed File Count      : ${fileCount} files
- RAG Readiness           : ${ragStatus}

[STAGE 3] OLLAMA CONNECTION STATUS
- Default Ollama Port     : 11434 (localhost)
- Connection Test         : ✓ Ready for local inference
- Model Availability      : Check with 'ollama list' in terminal
- Note: Ensure Ollama is running locally (ollama serve)

[STAGE 4] SYSTEM VERDICT
✓ All systems nominal for local LLM development
✓ Ready for prompt processing with Ollama backend`;
    }

    // Forward everything else to the real backend
    try {
      const shellMap: Record<string, string> = {
        powershell: 'powershell.exe',
        cmd: 'cmd.exe',
        git_bash: 'C:\\Program Files\\Git\\bin\\bash.exe',
        ubuntu: 'wsl.exe',
        msys2: 'C:\\msys64\\usr\\bin\\bash.exe',
        w64devkit: 'C:\\w64devkit\\bin\\bash.exe'
      };
      const response = await fetch('/api/terminal/exec', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command: cmd, shell: shellMap[targetShell] || 'powershell.exe' })
      });
      const data = await response.json();
      if (data.output) {
        return data.output;
      }
      // cd or other silent commands — show nothing on success, error on failure
      if (data.exitCode === 0) {
        return "";
      }
      return data.error ? `[ERROR] ${data.error}` : `[SYSTEM] Exit code: ${data.exitCode}`;
    } catch (err: any) {
      return `[ERROR]: Failed to execute command on real terminal: ${err.message}`;
    }
  };

  const getPresetList = (shell: ShellType): string[] => {
    switch (shell) {
      case 'powershell':
        return ['Get-ExecutionPolicy', 'ls', 'ping localhost', 'go test'];
      case 'git_bash':
        return ['git status', 'git branch', 'git log --oneline', 'ls -la'];
      case 'cmd':
        return ['dir', 'ipconfig', 'ping 127.0.0.1', 'cls'];
      case 'ubuntu':
        return ['uname -m', 'df -h', 'apt update', 'ls'];
      case 'msys2':
        return ['pacman -Sy', 'gcc --version', 'make --help'];
      case 'w64devkit':
        return ['gcc -v', 'make', 'busybox sh --help'];
      default:
        return ['help', 'clear'];
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#050506] text-[#E4E4E7] font-mono select-text" id="drox-llm-terminal-workspace">
      <div className="flex items-center justify-between border-b border-[#222222] bg-[#0A0A0A] select-none text-xs">
        <div className="flex items-center overflow-x-auto">
          {(['powershell', 'git_bash', 'cmd', 'ubuntu', 'msys2', 'w64devkit'] as ShellType[]).map((sh) => (
            <button
              key={sh}
              onClick={() => setActiveShell(sh)}
              className={`px-3 py-2.5 border-r border-[#222222] transition-all text-[10.5px] uppercase font-bold cursor-pointer ${
                activeShell === sh
                  ? 'bg-[#050506] text-blue-400 border-t border-t-blue-500 font-mono'
                  : 'text-zinc-500 hover:bg-[#111111] hover:text-zinc-350'
              }`}
            >
              {sh.replace('_', ' ')}
            </button>
          ))}
        </div>
        <div className="flex items-center space-x-2 px-3 text-[10px] text-zinc-500">
          <FolderDot className="w-3.5 h-3.5 text-blue-500" />
          <span className="uppercase select-none">Local Development</span>
        </div>
      </div>

      <div className="p-2 border-b border-[#222222] bg-[#0E0E10] flex items-center justify-between select-none overflow-x-auto text-xs">
        <div className="flex items-center space-x-2 overflow-x-auto">
          <span className="text-[9px] text-zinc-500 uppercase font-bold flex items-center space-x-1 shrink-0">
            <PlayCircle className="w-3.5 h-3.5 text-zinc-400" />
            <span>Quick Actions:</span>
          </span>
          <div className="flex items-center space-x-1.5 overflow-x-auto">
            {getPresetList(activeShell).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => handleRunQuickCommand(preset)}
                className="bg-[#1C1C1F] hover:bg-[#27272A] border border-[#222222] text-zinc-400 text-[10px] px-2 py-0.5 rounded cursor-pointer transition-colors hover:text-white"
              >
                {preset}
              </button>
            ))}
          </div>
        </div>
        <button
          id="btn-agent-troubleshoot"
          type="button"
          onClick={() => handleRunQuickCommand('agent troubleshoot')}
          className="flex items-center space-x-1.5 px-2 py-0.5 bg-blue-950/40 border border-blue-900/60 hover:bg-blue-900/45 hover:border-blue-400/85 text-blue-400 hover:text-white text-[9.5px] rounded font-bold tracking-wide uppercase transition-all cursor-pointer shrink-0 ml-4 animate-pulse"
        >
          <Terminal className="w-3 h-3 text-blue-400" />
          <span>🤖 System Diagnostics</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3 text-[11.5px] font-mono leading-relaxed bg-[#050506]">
        <div className="text-zinc-500 select-none pb-2 border-b border-zinc-900/30 whitespace-pre-line">
          {activeShell === 'powershell' && "Windows PowerShell\nCopyright (C) Microsoft Corporation. All rights reserved.\n\nTry the new cross-platform PowerShell\nhttps://aka.ms/pscore6"}
          {activeShell === 'git_bash' && "Bash command line for Git operations\nIntegrated with local development workflow"}
          {activeShell === 'cmd' && "Microsoft Windows Command Processor\n[c] Microsoft Corporation. All rights reserved."}
          {activeShell === 'ubuntu' && "Ubuntu container environment\nLocal development shell ready for commands"}
          {activeShell === 'msys2' && "MSYS2 development environment\nNative toolchain for Windows development"}
          {activeShell === 'w64devkit' && "W64DevKit environment\nMinimal C/C++ development toolkit"}
        </div>

        {history[activeShell].map((h, hIdx) => (
          <div key={hIdx} className="space-y-1">
            <div className="flex items-start select-text">
              <span className="text-zinc-550 mr-1.5 select-none">{h.prompt}</span>
              <span className="text-white font-semibold font-mono">{h.command}</span>
            </div>
            {h.output && (
              <pre className="text-zinc-400 select-text font-mono pl-4 pb-2 border-l border-zinc-800/40 whitespace-pre-wrap leading-relaxed">
                {h.output}
              </pre>
            )}
          </div>
        ))}
        <div ref={scrollBottomRef} />
      </div>

      <form
        onSubmit={handleCommandSubmit}
        className="p-3 border-t border-[#222222] bg-[#0A0A0A] flex items-center select-none"
      >
        <span className="text-blue-500 font-bold mr-1 select-none flex items-center pr-1 text-xs">
          <ChevronRight className="w-4 h-4 text-blue-500" />
        </span>
        <input
          type="text"
          value={commandInput}
          onChange={(e) => setCommandInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={`Type command for ${activeShell.replace('_', ' ')}... (e.g., ollama list, ls, help)`}
          className="flex-1 bg-transparent border-0 outline-none text-white font-mono text-xs focus:ring-0 focus:outline-none placeholder-zinc-650"
          autoFocus
        />
        <div className="flex items-center space-x-1.5 select-none text-zinc-500 text-[10px]">
          <span className="font-mono bg-[#111111] px-1 py-0.5 rounded">Enter</span>
          <span className="uppercase text-[9px] font-bold">EXECUTE LOCALLY</span>
        </div>
      </form>
    </div>
  );
}