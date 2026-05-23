export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  files?: { name: string; size: number }[];
  contextRetrieved?: { filePath: string; snippet: string; startLine: number; endLine: number }[];
}

export interface ChatSession {
  id: string;
  title: string;
  createdAt: string;
  messages: ChatMessage[];
  activeModel: string;
  activePresetId?: string;
}

export interface PresetPrompt {
  id: string;
  name: string;
  prompt: string;
  description: string;
  isDefault?: boolean;
}

export interface FileChunk {
  text: string;
  startLine: number;
  endLine: number;
}

export interface FileIndex {
  path: string;
  name: string;
  size: number;
  sizeFormatted: string;
  mime: string;
  chunks: FileChunk[];
}

export interface KnowledgeBase {
  id: string;
  name: string;
  fileCount: number;
  sizeFormatted: string;
  originalPath: string;
  files: FileIndex[];
}

export interface ModelParams {
  seed: number;
  num_predict: number;
  top_k: number;
  top_p: number;
  min_p: number;
  num_ctx: number;
  temperature: number;
  repeat_penalty: number;
  repeat_last_n: number;
  num_gpu: number;
  stop: string;
}

export interface OllamaModel {
  name: string;
  size: string;
  modified: string;
  digest?: string;
}

export interface AppSettings {
  ollamaUrl: string;
  useEmulation: boolean;
  activeModel: string;
  embeddingModel: string;
  params: ModelParams;
  agentTerminalAccess: boolean;
}

export interface DatabaseState {
  sessions: ChatSession[];
  presets: PresetPrompt[];
  knowledgeBases: KnowledgeBase[];
  settings: AppSettings;
}
