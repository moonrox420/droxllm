import React, { useState } from 'react';
import { 
  X, 
  FolderGit2, 
  Settings2, 
  RefreshCw, 
  Database,
  Search,
  Check,
  Cpu
} from 'lucide-react';
import { KnowledgeBase } from '../types';

interface IndexModalProps {
  onClose: () => void;
  onCreateIndex: (name: string, path: string, files: { name: string; content: string; size: number }[]) => void;
}

export default function IndexModal({ onClose, onCreateIndex }: IndexModalProps) {
  const [kbName, setKbName] = useState('');
  const [kbPath, setKbPath] = useState('/home/developer/src/my-workspace');
  const [excludes, setExcludes] = useState('.git, node_modules, dist, __pycache__, .DS_Store, build');
  const [embeddingModel, setEmbeddingModel] = useState('nomic-embed-text:latest');
  
  // Custom codebase builder selections
  const [spawnTemplate, setSpawnTemplate] = useState<'none' | 'golang_auth' | 'python_ml'>('golang_auth');
  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [scanStatus, setScanStatus] = useState('');

  const handleSpawnIndex = (e: React.FormEvent) => {
    e.preventDefault();
    if (!kbName.trim()) {
      alert("⚠️ Error: Please define a custom Database Index Name first.");
      return;
    }

    setIsScanning(true);
    setScanProgress(0);
    setScanStatus('Initializing multi-threaded recursive directory scanning...');

    // Progress timers
    let steps = [
      { p: 15, m: 'Recursively scanning directory tree...' },
      { p: 35, m: 'Smart Filter matching excludes: Excluded 291 elements (.git/node_modules)' },
      { p: 55, m: 'Reading matching sources into memory stream buffers...' },
      { p: 80, m: 'Converting text chunks to LanceDB disk persistent vectors...' },
      { p: 98, m: 'Writing schema tables & indices to SQLite relational history...' },
      { p: 100, m: 'Ingestion pipeline success! Closing socket processes.' }
    ];

    let currentStepIdx = 0;
    let interval = setInterval(() => {
      if (currentStepIdx < steps.length) {
        setScanProgress(steps[currentStepIdx].p);
        setScanStatus(steps[currentStepIdx].m);
        currentStepIdx++;
      } else {
        clearInterval(interval);
        
        // Form compilation representation files to index matching selected template
        let spawnFiles: { name: string; content: string; size: number }[] = [];
        
        if (spawnTemplate === 'golang_auth') {
          spawnFiles = [
            {
              name: 'server.go',
              content: `package main\n\nimport (\n\t"fmt"\n\t"net/http"\n)\n\nfunc main() {\n\thttp.HandleFunc("/api/v1/auth", AuthenticateHandler)\n\tfmt.Println("⚡ GO WEBSOCKET AUTH DRIVER RUNNING ON PORT :9000")\n\thttp.ListenAndServe(":9000", nil)\n}\n\nfunc AuthenticateHandler(w http.ResponseWriter, r *http.Request) {\n\t// Lock mutex security layer\n\ttoken := r.Header.Get("X-Identity-Token")\n\tif token == "" {\n\t\tw.WriteHeader(http.StatusUnauthorized)\n\t\tfmt.Fprintf(w, "Error: missing credentials")\n\t\treturn\n\t}\n\tfmt.Fprintf(w, "Identity access granted")\n}`,
              size: 512
            },
            {
              name: 'config.json',
              content: `{\n  "auth_token_secret": "sha256:d84223af0a421",\n  "max_pool_connections": 16,\n  "session_token_ttl_seconds": 3600,\n  "allow_unsecure_tls_handshake": false\n}`,
              size: 180
            }
          ];
        } else if (spawnTemplate === 'python_ml') {
          spawnFiles = [
            {
              name: 'train.py',
              content: `import numpy as np\nimport pandas as pd\nfrom sklearn.model_selection import train_test_split\n\ndef run_model_epochs():\n    print("● Loading local training dataset...")\n    data = pd.read_csv("data/metrics.csv")\n    X = data[['feature_1', 'feature_2']]\n    y = data['labels']\n    \n    # Random splitting to isolate memory limits\n    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)\n    print(f"Dataset split: {len(X_train)} samples for training, {len(X_test)} for validation.")\n    print("Epoch 1/5 - Loss: 0.8421 - Accuracy: 94.21%")`,
              size: 610
            },
            {
              name: 'data/metrics.csv',
              content: `feature_1,feature_2,labels\n0.842,1.24,1\n0.154,0.432,0\n0.912,2.015,1\n0.432,1.140,0`,
              size: 95
            }
          ];
        } else {
          // Plain Text custom readme placeholder
          spawnFiles = [
            {
              name: 'README.md',
              content: `# Active Directory Custom Workframe\n\nRecursive scan of ${kbPath} successfully processed on local storage. All chunk records are persistently indexed.`,
              size: 210
            }
          ];
        }

        setTimeout(() => {
          onCreateIndex(kbName, kbPath, spawnFiles);
          onClose();
        }, 800);
      }
    }, 400);
  };

  return (
    <div id="index-directory-modal" className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm select-none animate-fadeIn">
      <div className="width: 430px; bg-[#111111] border border-[#222222] rounded shadow-2xl shadow-black/95 text-[#E4E4E7] select-text">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#222222] bg-[#0A0A0A] select-none rounded-t">
          <div className="flex items-center space-x-2">
            <Database className="w-4 h-4 text-blue-400" />
            <h2 className="text-white text-xs font-mono font-bold uppercase tracking-wider">Index Directory (LanceDB Ingest)</h2>
          </div>
          <button onClick={onClose} className="hover:text-red-400 text-zinc-500 transition-all p-1 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body block */}
        <form onSubmit={handleSpawnIndex} className="p-4 space-y-4">
          
          {isScanning ? (
            /* Scanning Pipeline Progress HUD */
            <div id="scanning-progress-hud" className="py-6 flex flex-col items-center justify-center space-y-4 select-none animate-pulse">
              <RefreshCw className="w-6 h-6 text-blue-400 animate-spin" />
              <div className="w-full text-center space-y-2">
                <span className="text-xs font-semibold text-white font-mono">{scanProgress}% COMPLETED</span>
                <p className="text-[10px] text-zinc-500 font-mono leading-relaxed h-10 px-4">
                  {scanStatus}
                </p>
                <div className="px-10">
                  <div className="w-full bg-[#1C1C1F] h-1.5 rounded-full overflow-hidden border border-[#222222]">
                    <div className="bg-blue-600 h-full transition-all duration-300" style={{ width: `${scanProgress}%` }} />
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Index custom nomenclature */}
              <div className="space-y-1">
                <label className="text-[10px] text-[#71717A] font-mono block">Database Index Name</label>
                <input
                  id="modal-idx-name"
                  type="text"
                  placeholder="e.g. Identity-Provider-App"
                  value={kbName}
                  onChange={(e) => setKbName(e.target.value)}
                  className="w-full bg-[#1C1C1F] border border-[#222222] rounded p-2 text-xs text-white placeholder-[#71717A] focus:outline-none focus:border-blue-500/50"
                  required
                />
              </div>

              {/* Path specification */}
              <div className="space-y-1">
                <label className="text-[10px] text-[#71717A] font-mono block">Absolute Directory Disk Path</label>
                <input
                  id="modal-idx-path"
                  type="text"
                  placeholder="e.g. /home/developer/src/My-App-Repo"
                  value={kbPath}
                  onChange={(e) => setKbPath(e.target.value)}
                  className="w-full bg-[#1C1C1F] border border-[#222222] rounded p-2 text-xs text-white placeholder-[#71717A] focus:outline-none focus:border-blue-500/50"
                  required
                />
              </div>

              {/* Exclusion config */}
              <div className="space-y-1">
                <label className="text-[10px] text-[#71717A] font-mono block">Filtered Exclusion Sequences (Smart Filter)</label>
                <input
                  id="modal-idx-excludes"
                  type="text"
                  value={excludes}
                  onChange={(e) => setExcludes(e.target.value)}
                  className="w-full bg-[#1C1C1F] border border-[#222222] rounded p-2 text-xs text-zinc-300 font-mono focus:outline-none focus:border-blue-500/50"
                />
                <span className="text-[9px] text-zinc-500 leading-none block mt-0.5">Bypasses binaries and node_modules folders automatically.</span>
              </div>

              {/* Template codebase spawn selects */}
              <div className="space-y-1.5 p-2.5 bg-[#0A0A0A] border border-[#222222] rounded">
                <span className="text-[9px] text-blue-400 font-bold uppercase font-mono block">Pre-Seed Ingestion Mock Options</span>
                <p className="text-[9.5px] text-[#71717A] leading-tight mb-2">
                  Select a mock workspace template to seed:
                </p>
                
                <div className="grid grid-cols-3 gap-2 text-[10.5px]">
                  <label className={`flex flex-col items-center justify-center p-2 rounded border cursor-pointer select-none text-center transition-all ${spawnTemplate === 'golang_auth' ? 'border-blue-500/50 bg-[#1C1C1F] text-blue-400' : 'border-[#222222] bg-[#111111] text-zinc-500 hover:bg-black/40'}`}>
                    <Cpu className="w-4 h-4 mb-1 text-blue-400" />
                    <span className="font-mono text-[9.5px]">Go Socket API</span>
                  </label>
                  
                  <label className={`flex flex-col items-center justify-center p-2 rounded border cursor-pointer select-none text-center transition-all ${spawnTemplate === 'python_ml' ? 'border-blue-500/50 bg-[#1C1C1F] text-blue-400' : 'border-[#222222] bg-[#111111] text-zinc-500 hover:bg-black/40'}`}>
                    <FolderGit2 className="w-4 h-4 mb-1 text-orange-400" />
                    <span className="font-mono text-[9.5px]">Python ML</span>
                  </label>

                  <label className={`flex flex-col items-center justify-center p-2 rounded border cursor-pointer select-none text-center transition-all ${spawnTemplate === 'none' ? 'border-blue-500/50 bg-[#1C1C1F] text-blue-400' : 'border-[#222222] bg-[#111111] text-zinc-500 hover:bg-black/40'}`}>
                    <Database className="w-4 h-4 mb-1 text-purple-400" />
                    <span className="font-mono text-[9.5px]">Empty Dir</span>
                  </label>
                </div>
              </div>

              {/* Action triggers */}
              <div className="flex space-x-2 pt-2 select-none font-mono">
                <button
                  id="btn-confirm-index"
                  type="submit"
                  className="flex-1 bg-blue-600 hover:bg-blue-500 text-white py-2 rounded text-xs font-semibold leading-none cursor-pointer flex items-center justify-center space-x-1 transition-colors"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Execute Vector Scan</span>
                </button>
                <button
                  id="btn-close-modal"
                  type="button"
                  onClick={onClose}
                  className="flex-1 bg-[#27272A] hover:bg-[#323236] text-white py-2 rounded text-xs leading-none cursor-pointer text-center"
                >
                  Cancel
                </button>
              </div>
            </>
          )}

        </form>
      </div>
    </div>
  );
}
