import React, { useState } from 'react';
import { 
  Folder, 
  FolderOpen, 
  FileCode, 
  FileText, 
  Database, 
  RefreshCw, 
  Check, 
  Plus, 
  Play
} from 'lucide-react';
import { FileIndex, KnowledgeBase } from '../types';

interface FileTreeProps {
  kb: KnowledgeBase;
  onIndexFile: (kbId: string, name: string, content: string, size: number) => Promise<void>;
}

interface FileNode {
  name: string;
  path: string;
  isFolder: boolean;
  isIndexed: boolean;
  sizeFormatted?: string;
  children: Record<string, FileNode>;
}

export default function FileTree({ kb, onIndexFile }: FileTreeProps) {
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({
    'data': true // expand standard folders by default
  });
  const [indexingFiles, setIndexingFiles] = useState<Record<string, boolean>>({});
  const [justIndexed, setJustIndexed] = useState<Record<string, boolean>>({});

  // Mock workspace files that are "available on disk" but NOT yet indexed
  // in this knowledge base, allowing users to trigger 'one-click' indexing!
  const unindexedPool = [
    { name: 'db_worker.go', content: 'package main\nimport "database/sql"\nfunc RunWorker() { /* Process LanceDB SQLite Queue records */ }', size: 384 },
    { name: 'docker-compose.yml', content: 'version: "3.8"\nservices:\n  ollama:\n    image: ollama/ollama:latest\n    ports:\n      - "11434:11434"', size: 210 },
    { name: 'package.json', content: '{\n  "name": "droxllm-sovereign",\n  "version": "1.0.0"\n}', size: 145 },
    { name: 'tests/validation_test.py', content: 'def test_vector_similarity():\n    assert 0.98 > 0.85\n', size: 120 }
  ];

  // Helper to construct a nested folder tree
  const buildTree = (): FileNode => {
    const root: FileNode = {
      name: 'root',
      path: '',
      isFolder: true,
      isIndexed: false,
      children: {}
    };

    // 1. Add already indexed files
    kb.files.forEach(file => {
      const parts = file.path.split('/');
      let current = root;
      let currentPath = '';

      parts.forEach((part, index) => {
        currentPath = currentPath ? `${currentPath}/${part}` : part;
        const isLast = index === parts.length - 1;

        if (!current.children[part]) {
          current.children[part] = {
            name: part,
            path: currentPath,
            isFolder: !isLast,
            isIndexed: isLast,
            sizeFormatted: isLast ? file.sizeFormatted : undefined,
            children: {}
          };
        } else {
          // If folder already exists, ensure it is set as folder
          if (!isLast) {
            current.children[part].isFolder = true;
          } else {
            current.children[part].isIndexed = true;
            current.children[part].sizeFormatted = file.sizeFormatted;
          }
        }
        current = current.children[part];
      });
    });

    // 2. Insert unindexed mock files if they don't already exist in kb.files
    unindexedPool.forEach(file => {
      const alreadyIndexed = kb.files.some(f => f.path === file.name);
      if (alreadyIndexed) return;

      const parts = file.name.split('/');
      let current = root;
      let currentPath = '';

      parts.forEach((part, index) => {
        currentPath = currentPath ? `${currentPath}/${part}` : part;
        const isLast = index === parts.length - 1;

        if (!current.children[part]) {
          current.children[part] = {
            name: part,
            path: currentPath,
            isFolder: !isLast,
            isIndexed: false, // is NOT indexed yet
            sizeFormatted: isLast ? `${(file.size / 1024).toFixed(1)} KB` : undefined,
            children: {}
          };
        }
        current = current.children[part];
      });
    });

    return root;
  };

  const handleToggleFolder = (path: string) => {
    setExpandedFolders(prev => ({
      ...prev,
      [path]: !prev[path]
    }));
  };

  const triggerOneClickIndex = async (filename: string, isReindex: boolean = false) => {
    if (indexingFiles[filename]) return;

    setIndexingFiles(prev => ({ ...prev, [filename]: true }));

    // Simulate processing
    await new Promise(resolve => setTimeout(resolve, 800));

    // Get content and size from existing file index or unindexed database pool
    let fileMeta = unindexedPool.find(f => f.name === filename);
    if (!fileMeta) {
      // It is already indexed, so we are re-indexing
      const existing = kb.files.find(f => f.path === filename);
      fileMeta = {
        name: filename,
        content: `// Re-indexed content of active trace file ${filename} with latest embeddings\n`,
        size: existing?.size || 256
      };
    }

    try {
      await onIndexFile(kb.id, fileMeta.name, fileMeta.content, fileMeta.size);
      
      // Dispatch a helpful sandbox console command system event to log the event in the terminal shell!
      const sysEvent = new CustomEvent('insert-terminal-command', {
        detail: { command: `echo "[DATABASE INGEST]: ${isReindex ? 'Re-indexed' : 'Optimized & indexed'} file '${filename}' into sqlite and LanceDB vectors successfully!"` }
      });
      window.dispatchEvent(sysEvent);

      setJustIndexed(prev => ({ ...prev, [filename]: true }));
      setTimeout(() => {
        setJustIndexed(prev => ({ ...prev, [filename]: false }));
      }, 2500);

    } catch (err) {
      console.error(err);
    } finally {
      setIndexingFiles(prev => ({ ...prev, [filename]: false }));
    }
  };

  const renderNode = (node: FileNode, depth: number = 0) => {
    // Render child nodes
    const sortedKeys = Object.keys(node.children).sort((a, b) => {
      const nodeA = node.children[a];
      const nodeB = node.children[b];
      if (nodeA.isFolder && !nodeB.isFolder) return -1;
      if (!nodeA.isFolder && nodeB.isFolder) return 1;
      return a.localeCompare(b);
    });

    return (
      <div key={node.path || 'root'} className="space-y-0.5" id={`node-${node.path.replace(/[/.]/g, '-')}`}>
        {node.path && (
          <div 
            className={`group flex items-center justify-between py-1 px-1.5 rounded text-[11px] font-mono transition-colors ${
              node.isFolder 
                ? 'hover:bg-[#151518]/60 text-zinc-300 cursor-pointer' 
                : node.isIndexed
                  ? 'hover:bg-[#1C1C1F]/80 text-zinc-350'
                  : 'hover:bg-[#18181b]/50 text-zinc-640 opacity-55'
            }`}
            style={{ paddingLeft: `${depth * 10}px` }}
            onClick={() => node.isFolder && handleToggleFolder(node.path)}
          >
            <div className="flex items-center space-x-1.5 truncate flex-1 min-w-0">
              {node.isFolder ? (
                <>
                  {expandedFolders[node.path] ? (
                    <FolderOpen className="w-3.5 h-3.5 text-blue-500/80 flex-shrink: 0;" />
                  ) : (
                    <Folder className="w-3.5 h-3.5 text-zinc-600 flex-shrink: 0;" />
                  )}
                  <span className="truncate font-semibold select-none">{node.name}</span>
                </>
              ) : (
                <>
                  {node.name.endsWith('.json') || node.name.endsWith('.yml') || node.name.endsWith('.csv') ? (
                    <FileText className={`w-3 h-3 shrink-0 ${node.isIndexed ? 'text-zinc-400' : 'text-zinc-600'}`} />
                  ) : (
                    <FileCode className={`w-3 h-3 shrink-0 ${node.isIndexed ? 'text-blue-400/80' : 'text-zinc-600'}`} />
                  )}
                  <span className="truncate select-all">      
                    {node.name}
                  </span>
                  {node.sizeFormatted && (
                    <span className="text-[8.5px] text-zinc-500 font-normal">({node.sizeFormatted})</span>
                  )}
                </>
              )}
            </div>

            {/* Ingestion & Action status badges */}
            {!node.isFolder && (
              <div className="flex items-center space-x-1 pl-1 select-none opacity-40 group-hover:opacity-100 transition-opacity">
                {indexingFiles[node.path] ? (
                  <RefreshCw className="w-3 h-3 text-blue-400 animate-spin" />
                ) : justIndexed[node.path] ? (
                  <Check className="w-3 h-3 text-emerald-400" />
                ) : node.isIndexed ? (
                  <button
                    type="button"
                    title="Already indexed in LanceDB. Click to Re-index"
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerOneClickIndex(node.path, true);
                    }}
                    className="p-0.5 hover:bg-zinc-800 rounded text-blue-400"
                  >
                    <Database className="w-3 h-3" />
                  </button>
                ) : (
                  <button
                    type="button"
                    title="Not indexed. One-click instantly scans and indexes to LanceDB"
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerOneClickIndex(node.path, false);
                    }}
                    className="p-0.5 bg-blue-900/40 text-blue-300 hover:bg-blue-600 hover:text-white rounded flex items-center justify-center border border-blue-700/50"
                  >
                    <Plus className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Render folders expanded children recursively */}
        {(node.path === '' || expandedFolders[node.path]) && sortedKeys.length > 0 && (
          <div className="space-y-0.5">
            {sortedKeys.map(key => renderNode(node.children[key], depth + 1))}
          </div>
        )}
      </div>
    );
  };

  const rootNode = buildTree();

  return (
    <div id="file-tree-container" className="mt-2 pr-1 space-y-1 select-text border-l border-[#222222]/85 pl-2">
      <div className="font-size: 9px; uppercase tracking-wider text-zinc-500 flex items-center justify-between mb-1 text-[8px] font-bold">
        <span>Folders & Code Files</span>
        <span className="text-zinc-600">Click + to Index file</span>
      </div>
      <div className="max-h-56 overflow-y-auto space-y-0.5 scrollbar-thin scrollbar-thumb-zinc-800">
        {Object.keys(rootNode.children).map(key => renderNode(rootNode.children[key], 0))}
      </div>
    </div>
  );
}
