import React, { useState } from 'react';
import { 
  Download, 
  Cpu, 
  Sliders, 
  Sparkles, 
  Plus, 
  RefreshCw, 
  Settings2,
  Bookmark,
  Check,
  X,
  HelpCircle,
  Dices
} from 'lucide-react';
import { AppSettings, ModelParams, PresetPrompt } from '../types';

interface SidebarRightProps {
  settings: AppSettings;
  presets: PresetPrompt[];
  activePresetId: string | undefined;
  onUpdateSettings: (settings: Partial<AppSettings>) => void;
  onSelectPreset: (id: string) => void;
  onAddPreset: (preset: Omit<PresetPrompt, 'id'>) => void;
  onDeletePreset: (id: string) => void;
  installedModels: string[];
  onAddInstalledModel: (name: string) => void;
}

export default function SidebarRight({
  settings,
  presets,
  activePresetId,
  onUpdateSettings,
  onSelectPreset,
  onAddPreset,
  onDeletePreset,
  installedModels,
  onAddInstalledModel,
}: SidebarRightProps) {
  // Pull model simulation states
  const [pullInput, setPullInput] = useState('');
  const [isPulling, setIsPulling] = useState(false);
  const [pullProgress, setPullProgress] = useState(0);
  const [pullStatusText, setPullStatusText] = useState('');
  const [pullSpeed, setPullSpeed] = useState('0 MB/s');

  // Custom Prompt Builder states
  const [isCreatingPreset, setIsCreatingPreset] = useState(false);
  const [newPresetName, setNewPresetName] = useState('');
  const [newPresetPrompt, setNewPresetPrompt] = useState('');
  const [newPresetDesc, setNewPresetDesc] = useState('');

  // Local state for active settings parameters to make sliders instant
  const params = settings.params;

  const handleParamChange = (key: keyof ModelParams, value: any) => {
    onUpdateSettings({
      params: {
        ...params,
        [key]: value
      }
    });
  };

  const activePreset = presets.find(p => p.id === activePresetId);

  // Pull Model Simulator
  const handlePullModel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pullInput.trim()) return;

    const targetModelName = pullInput.trim().toLowerCase();
    setIsPulling(true);
    setPullProgress(0);
    setPullStatusText('connecting to ollama.ai registry...');
    setPullSpeed('0 MB/s');

    // Multi-phase progress bar simulator
    let interval = setInterval(() => {
      setPullProgress(prev => {
        const speedFloat = (Math.random() * 10 + 8).toFixed(1);
        setPullSpeed(`${speedFloat} MB/s`);

        if (prev < 15) {
          setPullStatusText(`manifest download verified: ${targetModelName}`);
          return prev + 2;
        } else if (prev < 90) {
          const loadedBytes = (prev * 0.043).toFixed(2);
          setPullStatusText(`pulling layer sha256:1f421 (${loadedBytes}GB / 4.3GB)`);
          return prev + Math.floor(Math.random() * 5) + 2;
        } else if (prev < 98) {
          setPullStatusText('extracting layer payloads onto GPU disk structure...');
          return prev + 1;
        } else {
          setPullStatusText(`success! model [${targetModelName}] is now compiled`);
          clearInterval(interval);
          setTimeout(() => {
            setIsPulling(false);
            onAddInstalledModel(targetModelName);
            onUpdateSettings({ activeModel: targetModelName });
            setPullInput('');
          }, 1500);
          return 100;
        }
      });
    }, 250);
  };

  // Preset addition
  const handleSavePreset = () => {
    if (!newPresetName.trim() || !newPresetPrompt.trim()) return;
    onAddPreset({
      name: newPresetName.trim(),
      prompt: newPresetPrompt.trim(),
      description: newPresetDesc.trim() || 'Custom prompt Preset',
      isDefault: false
    });
    setNewPresetName('');
    setNewPresetPrompt('');
    setNewPresetDesc('');
    setIsCreatingPreset(false);
  };

  const handleRandomizeSeed = () => {
    const randomInt = Math.floor(Math.random() * 1048576);
    handleParamChange('seed', randomInt);
  };

  return (
    <aside id="sidebar-right" className="width: 260px; bg-[#111111] border-l border-[#222222] flex flex-col h-full text-[#E4E4E7] select-none text-xs">
      
      {/* Scrollable control area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        
        {/* Module A: Model Controller */}
        <section className="space-y-3">
          <div className="text-[10px] uppercase tracking-widest text-[#71717A] font-bold">
            Model Controller
          </div>

          <div className="space-y-3 select-text">
            {/* Active Model Selector */}
            <div className="space-y-1">
              <label className="text-[10px] text-[#71717A] font-mono">Active Inference LLM</label>
              <div className="relative">
                <select
                  id="active-model-select"
                  value={settings.activeModel}
                  onChange={(e) => onUpdateSettings({ activeModel: e.target.value })}
                  className="w-full bg-[#1C1C1F] border border-[#222222] text-blue-400 font-semibold rounded p-2 focus:outline-none focus:border-blue-500/50 appearance-none cursor-pointer"
                >
                  {installedModels.map((m) => (
                    <option key={m} value={m} className="bg-[#1C1C1F] text-zinc-300">{m}</option>
                  ))}
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-zinc-500">
                  <Cpu className="w-3.5 h-3.5" />
                </div>
              </div>
            </div>

            {/* Pull Model Block */}
            <form onSubmit={handlePullModel} className="space-y-1.5 pt-1">
              <div className="flex space-x-1">
                <input
                  id="pull-model-input"
                  type="text"
                  placeholder="Pull gemma2, phi3..."
                  value={pullInput}
                  disabled={isPulling}
                  onChange={(e) => setPullInput(e.target.value)}
                  className="flex-1 bg-[#1C1C1F] border border-[#222222] text-[#E4E4E7] placeholder-[#71717A] rounded px-2 py-1.5 text-xs focus:outline-none focus:border-blue-500/50"
                />
                <button
                  id="btn-pull-model"
                  type="submit"
                  disabled={isPulling || !pullInput.trim()}
                  className="bg-[#27272A] text-white border border-[#222222] hover:text-blue-400 font-mono text-[10.5px] px-2.5 hover:bg-[#323236] rounded transition-all disabled:opacity-40 flex items-center space-x-1 cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span>Pull</span>
                </button>
              </div>

              {/* Pulling status overlay */}
              {isPulling && (
                <div id="pull-progress-block" className="mt-2 bg-[#0A0A0A] border border-blue-900/30 rounded p-2.5 font-mono text-[10px] space-y-1 select-text">
                  <div className="flex justify-between text-blue-400">
                    <span className="truncate max-width: 130px;">{pullStatusText}</span>
                    <span>{pullProgress}%</span>
                  </div>
                  <div className="w-full bg-[#27272A] h-1 rounded-full overflow-hidden">
                    <div 
                      className="bg-blue-600 h-full transition-all duration-300" 
                      style={{ width: `${pullProgress}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[#71717A] text-[9px]">
                    <span>Speed: {pullSpeed}</span>
                    <span>MD5: verified</span>
                  </div>
                </div>
              )}
            </form>
          </div>
        </section>

        {/* Module B: Parameter Suite */}
        <section className="space-y-4">
          <div className="text-[10px] uppercase tracking-widest text-[#71717A] font-bold">
            Parameter Suite
          </div>

          <div id="parameter-suite" className="space-y-4">
            
            {/* 1. Temp Slider */}
            <div className="space-y-2">
              <div className="flex justify-between text-[11px]">
                <span className="text-zinc-400">Temperature</span>
                <span className="font-mono text-blue-400 font-semibold">{params.temperature}</span>
              </div>
              <input
                id="param-temperature"
                type="range"
                min="0.0"
                max="1.5"
                step="0.1"
                value={params.temperature}
                onChange={(e) => handleParamChange('temperature', parseFloat(e.target.value))}
                className="w-full h-1 bg-[#222222] rounded-lg appearance-none cursor-pointer accent-blue-500"
              />
            </div>

            {/* 2. Ctx window size */}
            <div className="space-y-2">
              <div className="flex justify-between text-[11px]">
                <span className="text-zinc-400">Context Size (tokens)</span>
                <span className="font-mono text-blue-400 font-semibold">{params.num_ctx}</span>
              </div>
              <input
                id="param-num-ctx"
                type="range"
                min="1024"
                max="16384"
                step="512"
                value={params.num_ctx}
                onChange={(e) => handleParamChange('num_ctx', parseInt(e.target.value))}
                className="w-full h-1 bg-[#222222] rounded-lg appearance-none cursor-pointer accent-blue-500"
              />
            </div>

            {/* 3. GPU Levels layers to GPU */}
            <div className="space-y-2">
              <div className="flex justify-between text-[11px]">
                <span className="text-zinc-400">GPU Layer Split</span>
                <span className="font-mono text-blue-400 font-semibold">{params.num_gpu} / 99</span>
              </div>
              <input
                id="param-num-gpu"
                type="range"
                min="0"
                max="99"
                step="1"
                value={params.num_gpu}
                onChange={(e) => handleParamChange('num_gpu', parseInt(e.target.value))}
                className="w-full h-1 bg-[#222222] rounded-lg appearance-none cursor-pointer accent-blue-500"
              />
            </div>

            {/* 4. Token Predict limit */}
            <div className="space-y-2">
              <div className="flex justify-between text-[11px]">
                <span className="text-zinc-400">Max Predictions</span>
                <span className="font-mono text-blue-400 font-semibold">{params.num_predict}</span>
              </div>
              <input
                id="param-num-predict"
                type="range"
                min="256"
                max="4096"
                step="256"
                value={params.num_predict}
                onChange={(e) => handleParamChange('num_predict', parseInt(e.target.value))}
                className="w-full h-1 bg-[#222222] rounded-lg appearance-none cursor-pointer accent-blue-500"
              />
            </div>

            {/* 5. Seed block */}
            <div className="space-y-1 select-text">
              <label className="text-[10px] text-[#71717A] font-mono block">Deterministic Seed</label>
              <div className="flex space-x-1">
                <input
                  id="param-seed"
                  type="number"
                  value={params.seed}
                  onChange={(e) => handleParamChange('seed', parseInt(e.target.value) || 0)}
                  className="flex-1 bg-[#1C1C1F] border border-[#222222] text-white rounded px-2 py-1 text-xs focus:outline-none focus:border-blue-500/50"
                />
                <button
                  id="btn-randomize-seed"
                  onClick={handleRandomizeSeed}
                  title="Randomize integer"
                  className="bg-[#1C1C1F] border border-[#222222] hover:border-blue-500 hover:text-blue-400 p-2 rounded cursor-pointer"
                >
                  <Dices className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Advanced parameters lists */}
            <div className="pt-3 border-t border-[#222222] space-y-2 select-text">
              <span className="text-[10px] text-[#71717A] font-mono tracking-wider uppercase block">Penalties & Probabilities</span>
              
              <div className="grid grid-cols-2 gap-2 text-[10.5px]">
                <div className="bg-[#1C1C1F] border border-[#222222] rounded p-1.5 text-center">
                  <span className="text-[9px] font-mono text-zinc-500 block">rep_penalty</span>
                  <span className="text-blue-400 font-mono font-semibold">{params.repeat_penalty}</span>
                </div>
                <div className="bg-[#1C1C1F] border border-[#222222] rounded p-1.5 text-center">
                  <span className="text-[9px] font-mono text-zinc-500 block">top_p</span>
                  <span className="text-blue-400 font-mono font-semibold">{params.top_p}</span>
                </div>
              </div>
            </div>

          </div>
        </section>

        {/* Module C: Prompt Architect */}
        <section className="space-y-3">
          <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-widest text-[#71717A] font-bold">
            <span>Prompt Architect</span>
            <button
              id="btn-mod-preset"
              onClick={() => setIsCreatingPreset(!isCreatingPreset)}
              className="hover:text-blue-400 transition-colors cursor-pointer"
              title="Add Custom Prompt"
            >
              {isCreatingPreset ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            </button>
          </div>

          <div className="space-y-2 select-text">
            {isCreatingPreset ? (
              <div className="bg-[#1C1C1F] border border-[#222222] rounded p-3 space-y-2.5">
                <div className="space-y-1">
                  <span className="text-[9px] font-mono text-[#71717A]">Preset Name</span>
                  <input
                    id="new-preset-name"
                    type="text"
                    placeholder="Code Review Mode..."
                    value={newPresetName}
                    onChange={(e) => setNewPresetName(e.target.value)}
                    className="w-full bg-[#0A0A0A] border border-[#222222] px-2 py-1 rounded text-white focus:outline-none focus:border-blue-500/50"
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-[9px] font-mono text-[#71717A]">Description</span>
                  <input
                    id="new-preset-desc"
                    type="text"
                    placeholder="Brief scope..."
                    value={newPresetDesc}
                    onChange={(e) => setNewPresetDesc(e.target.value)}
                    className="w-full bg-[#0A0A0A] border border-[#222222] px-2 py-1 rounded text-white focus:outline-none focus:border-blue-500/50"
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-[9px] font-mono text-[#71717A]">Instructions</span>
                  <textarea
                    id="new-preset-prompt"
                    placeholder="Define instructions..."
                    value={newPresetPrompt}
                    onChange={(e) => setNewPresetPrompt(e.target.value)}
                    rows={3}
                    className="w-full bg-[#0A0A0A] border border-[#222222] p-2 rounded text-white font-mono text-[10px] focus:outline-none resize-none"
                  />
                </div>
                <div className="flex space-x-2 pt-1 font-mono text-[10px]">
                  <button
                    id="btn-save-preset"
                    onClick={handleSavePreset}
                    disabled={!newPresetName.trim() || !newPresetPrompt.trim()}
                    className="flex-1 bg-[#1C1C1F] text-blue-400 hover:text-blue-300 py-1 rounded font-semibold disabled:opacity-40 border border-[#222222]"
                  >
                    Save
                  </button>
                  <button
                    id="btn-cancel-preset"
                    onClick={() => setIsCreatingPreset(false)}
                    className="flex-1 bg-[#27272A] text-zinc-400 hover:text-white py-1 rounded"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <label className="text-[10px] text-[#71717A] font-mono">Select Prompt Presets</label>
                <div className="relative">
                  <select
                    id="preset-prompt-select"
                    value={activePresetId || ''}
                    onChange={(e) => onSelectPreset(e.target.value)}
                    className="w-full bg-[#1C1C1F] border border-[#222222] text-zinc-300 rounded p-2 focus:outline-none focus:border-blue-500/50 appearance-none cursor-pointer"
                  >
                    {presets.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-zinc-500">
                    <Bookmark className="w-3.5 h-3.5" />
                  </div>
                </div>

                {activePreset && (
                  <div className="bg-[#1C1C1F] border border-[#222222] rounded p-2.5 select-text hover:border-blue-500/30 transition-colors">
                    <p className="text-blue-400 text-[11px] font-semibold border-b border-[#222222] pb-1 mb-1">{activePreset.name}</p>
                    <p className="text-[#71717A] leading-relaxed text-[10px] mb-1">{activePreset.description}</p>
                    <div className="bg-[#0A0A0A] p-1.5 rounded border border-[#222222]/55">
                      <span className="text-[8px] uppercase font-mono text-[#71717A] block mb-0.5">Instructions Blueprint:</span>
                      <p className="text-zinc-500 font-mono text-[9px] line-clamp-2 leading-tight">{activePreset.prompt}</p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

      </div>

      {/* Industrial disclaimer active status footer */}
      <footer className="p-4 border-t border-[#222222] bg-[#0F0F11]">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse"></div>
          <span className="text-[10px] text-zinc-400 uppercase tracking-tighter">SOVEREIGN LINK SECURE</span>
        </div>
        <div className="text-[9px] text-[#71717A] font-mono leading-none">
          NO EXTERNAL TELEMETRY ACTIVE. ALL DATA IS LOCAL.
        </div>
      </footer>
    </aside>
  );
}
