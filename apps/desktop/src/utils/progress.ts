import type {
  ApiKeyStatusMap,
  ApiSettings,
  MasteryCheckProgressEntry,
  ProviderId,
  QuizProgressEntry,
  UserProgress,
} from '../types/ipc';

const STORAGE_KEY = 'marain_studio_progress_v1';
const LEGACY_STORAGE_KEY = 'zero2ai_studio_progress_v1';

const VALID_PROVIDERS: ReadonlySet<ProviderId> = new Set([
  'openai',
  'anthropic',
  'gemini',
  'ollama',
]);
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const CHAPTER_READ_XP = 10;
export const QUIZ_PASS_THRESHOLD = 2 / 3; // >= 67% (e.g. 2/3 or 3/4)

export const DEFAULT_API_CONFIG: ApiSettings = {
  mode: 'practice',
  provider: 'gemini',
  apiKey: '',
  model: 'gemini-2.5-flash',
  ollamaUrl: 'http://localhost:11434',
};

export const EMPTY_API_KEY_STATUS: ApiKeyStatusMap = {
  openai: { hasKey: false },
  anthropic: { hasKey: false },
  gemini: { hasKey: false },
  ollama: { hasKey: true, encrypted: false },
};

export function createDefaultProgress(): UserProgress {
  return {
    xp: 0,
    streakDays: 0,
    lastActiveDate: null,
    completedChapters: [],
    completedQuizzes: {},
    completedMasteryChecks: {},
    completedLabs: [],
    bookmarkedChapters: [],
    lastChapterId: null,
    theme: 'light',
    checklistDismissed: false,
    apiConfig: { ...DEFAULT_API_CONFIG },
  };
}

export function isApiConfigByokReady(
  apiConfig: ApiSettings,
  apiKeyStatus?: ApiKeyStatusMap | null
): boolean {
  if (apiConfig.mode !== 'byok') return false;
  if (apiConfig.provider === 'ollama') return true;
  if (apiKeyStatus?.[apiConfig.provider]?.hasKey) return true;
  return Boolean(apiConfig.hasSavedKey) || apiConfig.apiKey.trim().length > 0;
}

export interface LevelInfo {
  level: number;
  title: string;
  minXp: number;
  nextXp: number | null;
  progressPct: number;
  xpToNext: number;
}

const LEVELS: Array<{ level: number; title: string; minXp: number }> = [
  { level: 1, title: 'Curious Beginner', minXp: 0 },
  { level: 2, title: 'Prompt Explorer', minXp: 150 },
  { level: 3, title: 'Token Whisperer', minXp: 400 },
  { level: 4, title: 'Agent Architect', minXp: 750 },
  { level: 5, title: 'AI Builder', minXp: 1200 },
];

export function getLevelInfo(xp: number): LevelInfo {
  const safeXp = Number.isFinite(xp) ? Math.max(0, Math.floor(xp)) : 0;
  let current = LEVELS[0];
  let next: { level: number; title: string; minXp: number } | null = LEVELS[1];

  for (let i = 0; i < LEVELS.length; i++) {
    if (safeXp >= LEVELS[i].minXp) {
      current = LEVELS[i];
      next = LEVELS[i + 1] ?? null;
    }
  }

  if (!next) {
    return {
      level: current.level,
      title: current.title,
      minXp: current.minXp,
      nextXp: null,
      progressPct: 100,
      xpToNext: 0,
    };
  }

  const span = next.minXp - current.minXp;
  const gained = Math.max(0, safeXp - current.minXp);
  return {
    level: current.level,
    title: current.title,
    minXp: current.minXp,
    nextXp: next.minXp,
    progressPct: Math.min(100, Math.round((gained / span) * 100)),
    xpToNext: Math.max(0, next.minXp - safeXp),
  };
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseCalendarDayNumber(iso: string): number | null {
  if (!ISO_DATE_RE.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return Math.floor(dt.getTime() / 86_400_000);
}

/**
 * Returns the live streak count as of today.
 * - Returns 0 for brand-new users or if more than 1 calendar day has elapsed.
 * - Preserves the streak on same day, yesterday, 1-day backward timezone shift, or clock glitch.
 */
export function getEffectiveStreakDays(
  progress: UserProgress,
  todayIso: string = getTodayIso()
): number {
  if (!progress.lastActiveDate || progress.streakDays <= 0) {
    return 0;
  }
  const prevDay = parseCalendarDayNumber(progress.lastActiveDate);
  const currDay = parseCalendarDayNumber(todayIso);
  if (prevDay === null || currDay === null) {
    return 0;
  }
  const diffDays = currDay - prevDay;
  if (diffDays > 1) {
    return 0;
  }
  return progress.streakDays;
}

export function updateStreakOnActivity(
  progress: UserProgress,
  todayIso: string = getTodayIso()
): {
  streakDays: number;
  lastActiveDate: string;
} {
  if (!progress.lastActiveDate) {
    return { streakDays: 1, lastActiveDate: todayIso };
  }
  if (progress.lastActiveDate === todayIso) {
    return { streakDays: Math.max(1, progress.streakDays), lastActiveDate: todayIso };
  }

  const prevDay = parseCalendarDayNumber(progress.lastActiveDate);
  const currDay = parseCalendarDayNumber(todayIso);
  if (prevDay === null || currDay === null) {
    return { streakDays: 1, lastActiveDate: todayIso };
  }

  const diffDays = currDay - prevDay;

  if (diffDays === 1) {
    return { streakDays: Math.max(1, progress.streakDays) + 1, lastActiveDate: todayIso };
  }
  if (diffDays < 0) {
    // Backward timezone travel or clock glitch: never reset an active streak
    return {
      streakDays: Math.max(1, progress.streakDays),
      lastActiveDate: diffDays === -1 ? todayIso : progress.lastActiveDate,
    };
  }
  return { streakDays: 1, lastActiveDate: todayIso };
}

function sanitizeCompletedQuizzes(raw: unknown): Record<string, QuizProgressEntry> {
  const clean: Record<string, QuizProgressEntry> = Object.create(null);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(key) || !val || typeof val !== 'object' || Array.isArray(val)) {
      continue;
    }
    const rec = val as Record<string, unknown>;
    const rawTotal = typeof rec.total === 'number' && Number.isFinite(rec.total) ? Math.floor(rec.total) : 0;
    const rawScore = typeof rec.score === 'number' && Number.isFinite(rec.score) ? Math.floor(rec.score) : 0;
    const rawXp = typeof rec.xpEarned === 'number' && Number.isFinite(rec.xpEarned) ? Math.floor(rec.xpEarned) : 0;
    if (rawTotal <= 0) continue;
    clean[key] = {
      score: Math.min(rawTotal, Math.max(0, rawScore)),
      total: rawTotal,
      xpEarned: Math.max(0, rawXp),
    };
  }
  return { ...clean };
}

function sanitizeCompletedMasteryChecks(raw: unknown): Record<string, MasteryCheckProgressEntry> {
  const clean: Record<string, MasteryCheckProgressEntry> = Object.create(null);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(key) || !val || typeof val !== 'object' || Array.isArray(val)) {
      continue;
    }
    const rec = val as Record<string, unknown>;
    const rawTotal = typeof rec.total === 'number' && Number.isFinite(rec.total) ? Math.floor(rec.total) : 0;
    const rawScore = typeof rec.score === 'number' && Number.isFinite(rec.score) ? Math.floor(rec.score) : 0;
    const rawXp = typeof rec.xpEarned === 'number' && Number.isFinite(rec.xpEarned) ? Math.floor(rec.xpEarned) : 0;
    if (rawTotal <= 0) continue;
    clean[key] = {
      score: Math.min(rawTotal, Math.max(0, rawScore)),
      total: rawTotal,
      passed: Boolean(rec.passed),
      xpEarned: Math.max(0, rawXp),
    };
  }
  return { ...clean };
}

function sanitizeApiConfig(raw: unknown): ApiSettings {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_API_CONFIG };
  }
  const obj = raw as Record<string, unknown>;
  const provider: ProviderId =
    typeof obj.provider === 'string' && VALID_PROVIDERS.has(obj.provider as ProviderId)
      ? (obj.provider as ProviderId)
      : DEFAULT_API_CONFIG.provider;
  const mode: 'practice' | 'byok' = obj.mode === 'byok' ? 'byok' : 'practice';
  const model =
    typeof obj.model === 'string' && obj.model.trim().length > 0
      ? obj.model.trim().slice(0, 128)
      : DEFAULT_API_CONFIG.model;
  const ollamaUrl =
    typeof obj.ollamaUrl === 'string' && obj.ollamaUrl.trim().length > 0
      ? obj.ollamaUrl.trim().slice(0, 200)
      : DEFAULT_API_CONFIG.ollamaUrl;

  return {
    mode,
    provider,
    apiKey: '', // Never hydrate plaintext API keys from progress storage
    model,
    ollamaUrl,
  };
}

export function normalizeProgress(raw: Partial<UserProgress> | null | undefined): UserProgress {
  const base = createDefaultProgress();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;

  const validDate =
    typeof raw.lastActiveDate === 'string' && parseCalendarDayNumber(raw.lastActiveDate) !== null
      ? raw.lastActiveDate
      : null;

  const normalizedStreak =
    typeof raw.streakDays === 'number' && Number.isFinite(raw.streakDays)
      ? Math.max(0, Math.floor(raw.streakDays))
      : base.streakDays;

  return {
    xp:
      typeof raw.xp === 'number' && Number.isFinite(raw.xp)
        ? Math.max(0, Math.floor(raw.xp))
        : base.xp,
    streakDays: validDate ? normalizedStreak : 0,
    lastActiveDate: validDate,
    completedChapters: Array.isArray(raw.completedChapters)
      ? Array.from(new Set(raw.completedChapters.filter((v): v is string => typeof v === 'string')))
      : [],
    completedQuizzes: sanitizeCompletedQuizzes(raw.completedQuizzes),
    completedMasteryChecks: sanitizeCompletedMasteryChecks(raw.completedMasteryChecks),
    completedLabs: Array.isArray(raw.completedLabs)
      ? Array.from(new Set(raw.completedLabs.filter((v): v is string => typeof v === 'string')))
      : [],
    bookmarkedChapters: Array.isArray(raw.bookmarkedChapters)
      ? Array.from(new Set(raw.bookmarkedChapters.filter((v): v is string => typeof v === 'string')))
      : [],
    lastChapterId: typeof raw.lastChapterId === 'string' ? raw.lastChapterId : null,
    theme: raw.theme === 'dark' ? 'dark' : 'light',
    checklistDismissed: Boolean(raw.checklistDismissed),
    apiConfig: sanitizeApiConfig(raw.apiConfig),
  };
}

export function stripSecretsForPersistence(progress: UserProgress): UserProgress {
  return {
    ...progress,
    apiConfig: {
      mode: progress.apiConfig.mode,
      provider: progress.apiConfig.provider,
      apiKey: '',
      model: progress.apiConfig.model,
      ollamaUrl: progress.apiConfig.ollamaUrl,
    },
  };
}

export async function loadPersistedProgress(): Promise<UserProgress> {
  try {
    const bridge = window.marain ?? window.zero2ai;
    if (bridge?.loadProgress) {
      const fromDisk = await bridge.loadProgress();
      if (fromDisk) {
        return normalizeProgress(fromDisk);
      }
    }
  } catch {
    // Fall back to localStorage
  }

  try {
    const rawNew = window.localStorage.getItem(STORAGE_KEY);
    if (rawNew) {
      const parsed = JSON.parse(rawNew) as Partial<UserProgress>;
      const normalized = normalizeProgress(parsed);
      // Scrub if any legacy apiKey had somehow been saved in localStorage
      if (parsed?.apiConfig && typeof parsed.apiConfig.apiKey === 'string' && parsed.apiConfig.apiKey) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stripSecretsForPersistence(normalized)));
      }
      return normalized;
    }

    const rawLegacy = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (rawLegacy) {
      const parsed = JSON.parse(rawLegacy) as Partial<UserProgress>;
      const normalized = normalizeProgress(parsed);
      // Migrate to marain key and remove legacy key (stripping any plaintext apiKey)
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stripSecretsForPersistence(normalized)));
      window.localStorage.removeItem(LEGACY_STORAGE_KEY);
      return normalized;
    }
  } catch {
    // Ignore parse/storage errors
  }

  return createDefaultProgress();
}

export async function savePersistedProgress(progress: UserProgress): Promise<void> {
  const safePayload = stripSecretsForPersistence(progress);

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(safePayload));
  } catch {
    // Ignore storage quota errors
  }

  try {
    const bridge = window.marain ?? window.zero2ai;
    if (bridge?.saveProgress) {
      await bridge.saveProgress(safePayload);
    }
  } catch {
    // Ignore IPC errors in web preview
  }
}
