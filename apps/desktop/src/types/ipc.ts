export type ProviderId = 'openai' | 'anthropic' | 'gemini' | 'ollama';

export type LabId =
  | 'tokenizer'
  | 'api-credits'
  | 'harness-agent'
  | 'claude-cli'
  | 'website-builder'
  | 'app-builder';

export interface ApiKeyStatusEntry {
  hasKey: boolean;
  last4?: string;
  encrypted?: boolean;
}

export type ApiKeyStatusMap = Record<ProviderId, ApiKeyStatusEntry>;

export interface SaveApiKeyResult {
  ok: boolean;
  encrypted: boolean;
  last4?: string;
  error?: string;
}

export interface ClearApiKeyResult {
  ok: boolean;
}

export interface ApiSettings {
  mode: 'practice' | 'byok';
  provider: ProviderId;
  /**
   * Transient in-memory key only (never persisted to disk or localStorage).
   * In the Electron desktop app, keys are stored encrypted via Electron safeStorage
   * in the main process and injected automatically on provider calls.
   */
  apiKey: string;
  /**
   * True when the selected provider has a stored key in Electron safeStorage
   * (or an in-memory session key in browser preview), or provider is ollama.
   */
  hasSavedKey?: boolean;
  model: string;
  ollamaUrl: string;
}

export interface QuizProgressEntry {
  score: number;
  total: number;
  xpEarned: number;
}

export interface MasteryCheckProgressEntry {
  score: number;
  total: number;
  passed: boolean;
  xpEarned: number;
}

export interface UserProgress {
  xp: number;
  streakDays: number;
  lastActiveDate: string | null; // YYYY-MM-DD
  completedChapters: string[];
  completedQuizzes: Record<string, QuizProgressEntry>;
  completedMasteryChecks: Record<string, MasteryCheckProgressEntry>;
  completedLabs: string[];
  bookmarkedChapters: string[];
  lastChapterId: string | null;
  theme: 'light' | 'dark';
  checklistDismissed: boolean;
  apiConfig: ApiSettings;
}

export interface ExportProjectResult {
  ok: boolean;
  path: string;
  error?: string;
  simulated?: boolean;
}

export interface OpenPathResult {
  ok: boolean;
  error?: string;
}

export interface SafeCommandResult {
  ok: boolean;
  stdout: string;
  stderr: string;
  exitCode: number;
  cwd: string;
  simulated?: boolean;
}

export interface ProviderCallRequest {
  provider: ProviderId;
  apiKey?: string;
  baseUrl?: string;
  model: string;
  systemPrompt?: string;
  prompt: string;
}

export interface ProviderCallResponse {
  ok: boolean;
  text?: string;
  inputTokens?: number;
  outputTokens?: number;
  latencyMs?: number;
  rawStatus?: number;
  error?: string;
  simulated?: boolean;
}

export interface EnvironmentInfo {
  platform: string;
  homeDir: string;
  defaultWorkspace: string;
  installedTools: {
    node: boolean;
    git: boolean;
    claude: boolean;
    ollama: boolean;
  };
  isDesktopApp?: boolean;
}

export interface Zero2AIBridge {
  exportProject: (
    folderName: string,
    files: Record<string, string>
  ) => Promise<ExportProjectResult>;
  openPath: (targetPath: string) => Promise<OpenPathResult>;
  runSafeCommand: (command: string, cwd?: string) => Promise<SafeCommandResult>;
  testProviderCall: (req: ProviderCallRequest) => Promise<ProviderCallResponse>;
  getEnvironmentInfo: () => Promise<EnvironmentInfo>;
  loadProgress: () => Promise<UserProgress | null>;
  saveProgress: (progress: UserProgress) => Promise<void>;
  saveApiKey: (provider: ProviderId, apiKey: string) => Promise<SaveApiKeyResult>;
  clearApiKey: (provider: ProviderId) => Promise<ClearApiKeyResult>;
  getApiKeyStatus: () => Promise<ApiKeyStatusMap>;
  registerPreview?: (html: string) => Promise<string>;
}

export type MarainBridge = Zero2AIBridge;

declare global {
  interface Window {
    zero2ai?: Zero2AIBridge;
    marain?: MarainBridge;
  }
}
