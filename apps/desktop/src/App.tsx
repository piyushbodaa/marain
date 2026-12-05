import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { CURRICULUM, getAllChapters, getChapterById } from './data/curriculum';
import { LAB_REGISTRY, type LabId } from './labs';
import type {
  ApiKeyStatusMap,
  ApiSettings,
  ClearApiKeyResult,
  ProviderId,
  SaveApiKeyResult,
  UserProgress,
} from './types/ipc';
import {
  CHAPTER_READ_XP,
  createDefaultProgress,
  EMPTY_API_KEY_STATUS,
  loadPersistedProgress,
  QUIZ_PASS_THRESHOLD,
  savePersistedProgress,
  updateStreakOnActivity,
} from './utils/progress';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Sidebar, type NavSection } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { HomeDashboard } from './components/HomeDashboard';
import { LearnPage } from './components/LearnPage';
import { LabHostPage } from './components/LabHostPage';
import { GlossaryPage } from './components/GlossaryPage';
import { SettingsModal } from './components/SettingsModal';

export default function App() {
  const [progress, setProgress] = useState<UserProgress>(() => createDefaultProgress());
  const progressRef = useRef<UserProgress>(progress);
  progressRef.current = progress;

  const [hydrated, setHydrated] = useState(false);
  const userMutatedBeforeHydrationRef = useRef(false);

  const [apiKeyStatus, setApiKeyStatus] = useState<ApiKeyStatusMap>(() => ({
    ...EMPTY_API_KEY_STATUS,
  }));
  // Browser-preview fallback ONLY (never persisted to localStorage or disk)
  const [sessionApiKeys, setSessionApiKeys] = useState<Partial<Record<ProviderId, string>>>({});

  const [activeSection, setActiveSection] = useState<NavSection>('home');
  const [activeLabId, setActiveLabId] = useState<LabId | null>(null);
  const [selectedChapterId, setSelectedChapterId] = useState<string | null>(null);
  const [selectedModuleId, setSelectedModuleId] = useState<string | null>(null);
  const [glossarySearch, setGlossarySearch] = useState('');
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);

  const [xpPulseKey, setXpPulseKey] = useState(0);
  const [xpToast, setXpToast] = useState<string | null>(null);
  const [justCompletedLabId, setJustCompletedLabId] = useState<LabId | null>(null);

  const mainScrollRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const commitProgress = useCallback((updater: (prev: UserProgress) => UserProgress) => {
    userMutatedBeforeHydrationRef.current = true;
    const next = updater(progressRef.current);
    progressRef.current = next;
    setProgress(next);
    return next;
  }, []);

  // Cleanup toast timer on unmount
  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Hydrate persisted progress and encrypted API key status on mount
  useEffect(() => {
    let active = true;

    loadPersistedProgress()
      .then((loaded) => {
        if (!active) return;
        if (!userMutatedBeforeHydrationRef.current) {
          progressRef.current = loaded;
          setProgress(loaded);
        } else {
          // Preserve early user interactions made before async hydration finished
          const current = progressRef.current;
          const merged: UserProgress = {
            ...loaded,
            xp: Math.max(loaded.xp, current.xp),
            completedChapters: Array.from(
              new Set([...loaded.completedChapters, ...current.completedChapters])
            ),
            completedLabs: Array.from(
              new Set([...loaded.completedLabs, ...current.completedLabs])
            ),
            bookmarkedChapters: Array.from(
              new Set([...loaded.bookmarkedChapters, ...current.bookmarkedChapters])
            ),
            completedQuizzes: { ...loaded.completedQuizzes, ...current.completedQuizzes },
            completedMasteryChecks: {
              ...loaded.completedMasteryChecks,
              ...current.completedMasteryChecks,
            },
            lastChapterId: current.lastChapterId ?? loaded.lastChapterId,
            theme: current.theme,
            checklistDismissed: loaded.checklistDismissed || current.checklistDismissed,
            apiConfig: current.apiConfig,
          };
          progressRef.current = merged;
          setProgress(merged);
        }
      })
      .catch(() => {
        // Keep safe default progress on storage error
      })
      .finally(() => {
        if (active) {
          setHydrated(true);
        }
      });

    if (window.zero2ai?.getApiKeyStatus) {
      window.zero2ai
        .getApiKeyStatus()
        .then((status) => {
          if (active && status) {
            setApiKeyStatus(status);
          }
        })
        .catch(() => {});
    }

    return () => {
      active = false;
    };
  }, []);

  // Persist progress changes after hydration
  useEffect(() => {
    if (!hydrated) return;
    savePersistedProgress(progress);
  }, [progress, hydrated]);

  // Apply light/dark Tailwind class on documentElement
  useEffect(() => {
    const root = document.documentElement;
    if (progress.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [progress.theme]);

  // Scroll main viewport to top on view/chapter switch
  useEffect(() => {
    mainScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeSection, selectedChapterId, activeLabId]);

  const showToast = useCallback((message: string) => {
    setXpToast(message);
    setXpPulseKey((k) => k + 1);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setXpToast((curr) => (curr === message ? null : curr));
    }, 3200);
  }, []);

  const allChapters = useMemo(() => getAllChapters(), []);
  const validChapterIdSet = useMemo(
    () => new Set(allChapters.map((c) => c.id)),
    [allChapters]
  );
  const totalChapters = allChapters.length;
  const completedValidChapterCount = useMemo(
    () => progress.completedChapters.filter((id) => validChapterIdSet.has(id)).length,
    [progress.completedChapters, validChapterIdSet]
  );

  // Combine persisted non-secret config with live keychain / in-memory status
  const effectiveApiConfig: ApiSettings = useMemo(() => {
    const provider = progress.apiConfig.provider;
    const savedInKeychain = Boolean(apiKeyStatus[provider]?.hasKey);
    const sessionKey = provider === 'ollama' ? '' : sessionApiKeys[provider] || '';
    const hasSavedKey = provider === 'ollama' ? true : savedInKeychain || sessionKey.length > 0;
    return {
      ...progress.apiConfig,
      apiKey: sessionKey,
      hasSavedKey,
    };
  }, [progress.apiConfig, apiKeyStatus, sessionApiKeys]);

  const handleSaveApiKey = useCallback(
    async (provider: ProviderId, apiKey: string): Promise<SaveApiKeyResult> => {
      const trimmed = apiKey.trim();
      if (!trimmed) {
        return { ok: false, encrypted: false, error: 'API key cannot be empty.' };
      }

      if (window.zero2ai?.saveApiKey) {
        const res = await window.zero2ai.saveApiKey(provider, trimmed);
        if (res.ok && window.zero2ai.getApiKeyStatus) {
          const fresh = await window.zero2ai.getApiKeyStatus().catch(() => null);
          if (fresh) {
            setApiKeyStatus(fresh);
          } else {
            setApiKeyStatus((prev) => ({
              ...prev,
              [provider]: { hasKey: true, last4: res.last4, encrypted: res.encrypted },
            }));
          }
        }
        return res;
      }

      // Browser preview fallback: in-memory session map only, never localStorage
      const last4 = trimmed.slice(-4);
      setSessionApiKeys((prev) => ({ ...prev, [provider]: trimmed }));
      setApiKeyStatus((prev) => ({
        ...prev,
        [provider]: { hasKey: true, last4, encrypted: false },
      }));
      return { ok: true, encrypted: false, last4 };
    },
    []
  );

  const handleClearApiKey = useCallback(
    async (provider: ProviderId): Promise<ClearApiKeyResult> => {
      if (window.zero2ai?.clearApiKey) {
        const res = await window.zero2ai.clearApiKey(provider);
        if (window.zero2ai.getApiKeyStatus) {
          const fresh = await window.zero2ai.getApiKeyStatus().catch(() => null);
          if (fresh) {
            setApiKeyStatus(fresh);
            return res;
          }
        }
        setApiKeyStatus((prev) => ({
          ...prev,
          [provider]: { hasKey: false },
        }));
        return res;
      }

      setSessionApiKeys((prev) => {
        const next = { ...prev };
        delete next[provider];
        return next;
      });
      setApiKeyStatus((prev) => ({
        ...prev,
        [provider]: { hasKey: false },
      }));
      return { ok: true };
    },
    []
  );

  const handleOpenChapter = useCallback(
    (chapterId: string) => {
      setSelectedChapterId(chapterId);
      setActiveSection('learn');
      commitProgress((prev) => ({ ...prev, lastChapterId: chapterId }));
    },
    [commitProgress]
  );

  const handleOpenModule = useCallback((moduleId: string) => {
    setSelectedChapterId(null);
    setSelectedModuleId(moduleId);
    setActiveSection('learn');
  }, []);

  const handleSelectLab = useCallback((labId: LabId) => {
    setActiveLabId(labId);
    setJustCompletedLabId(null);
    setActiveSection('lab');
  }, []);

  const handleCompleteChapter = useCallback(
    (chapterId: string, xpReward: number = CHAPTER_READ_XP) => {
      const current = progressRef.current;
      if (current.completedChapters.includes(chapterId)) {
        return;
      }
      const awardXp = Math.max(0, Math.round(xpReward));
      commitProgress((prev) => {
        if (prev.completedChapters.includes(chapterId)) return prev;
        const streak = updateStreakOnActivity(prev);
        return {
          ...prev,
          xp: prev.xp + awardXp,
          streakDays: streak.streakDays,
          lastActiveDate: streak.lastActiveDate,
          completedChapters: [...prev.completedChapters, chapterId],
          lastChapterId: chapterId,
        };
      });
      showToast(`Chapter marked read! +${awardXp} XP`);
    },
    [commitProgress, showToast]
  );

  const handleCompleteQuiz = useCallback(
    (chapterId: string, score: number, total: number, xpEarned: number) => {
      const passed = total > 0 && score / total >= QUIZ_PASS_THRESHOLD - 1e-9;
      if (!passed) {
        return;
      }

      const current = progressRef.current;
      const alreadyRead = current.completedChapters.includes(chapterId);
      const prevRecord = current.completedQuizzes[chapterId];
      const prevBestQuizXp = prevRecord?.xpEarned ?? 0;

      const readBonusDelta = alreadyRead ? 0 : CHAPTER_READ_XP;
      const quizXpDelta = Math.max(0, xpEarned - prevBestQuizXp);
      const totalDeltaXp = readBonusDelta + quizXpDelta;

      commitProgress((prev) => {
        const streak = updateStreakOnActivity(prev);
        const hasRead = prev.completedChapters.includes(chapterId);
        const existingQuiz = prev.completedQuizzes[chapterId];
        return {
          ...prev,
          xp: prev.xp + totalDeltaXp,
          streakDays: streak.streakDays,
          lastActiveDate: streak.lastActiveDate,
          completedChapters: hasRead
            ? prev.completedChapters
            : [...prev.completedChapters, chapterId],
          completedQuizzes: {
            ...prev.completedQuizzes,
            [chapterId]: {
              score: Math.max(score, existingQuiz?.score ?? 0),
              total,
              xpEarned: Math.max(xpEarned, existingQuiz?.xpEarned ?? 0),
            },
          },
          lastChapterId: chapterId,
        };
      });

      if (totalDeltaXp > 0) {
        const label = prevRecord ? 'Quiz improved' : 'Quiz passed';
        showToast(`${label} (${score}/${total})! +${totalDeltaXp} XP`);
      }
    },
    [commitProgress, showToast]
  );

  const handleCompleteMasteryCheck = useCallback(
    (
      moduleId: string,
      score: number,
      total: number,
      passThreshold: number,
      xpReward: number
    ) => {
      const passed = total > 0 && score / total >= passThreshold - 1e-9;
      const targetXp = passed ? xpReward : 0;
      const current = progressRef.current;
      const prevRecord = current.completedMasteryChecks[moduleId];
      const prevBestXp = prevRecord?.xpEarned ?? 0;
      const deltaXp = Math.max(0, targetXp - prevBestXp);

      commitProgress((prev) => {
        const existing = prev.completedMasteryChecks[moduleId];
        const streak = passed ? updateStreakOnActivity(prev) : null;
        return {
          ...prev,
          xp: prev.xp + deltaXp,
          streakDays: streak ? streak.streakDays : prev.streakDays,
          lastActiveDate: streak ? streak.lastActiveDate : prev.lastActiveDate,
          completedMasteryChecks: {
            ...prev.completedMasteryChecks,
            [moduleId]: {
              score: Math.max(score, existing?.score ?? 0),
              total,
              passed: Boolean(existing?.passed || passed),
              xpEarned: Math.max(targetXp, existing?.xpEarned ?? 0),
            },
          },
        };
      });

      if (deltaXp > 0) {
        showToast(`Unit Mastery Check passed (${score}/${total})! +${deltaXp} XP`);
      }
    },
    [commitProgress, showToast]
  );

  const handleCompleteLab = useCallback(
    (labId: LabId, xp: number) => {
      const current = progressRef.current;
      if (current.completedLabs.includes(labId)) {
        return;
      }
      commitProgress((prev) => {
        if (prev.completedLabs.includes(labId)) {
          return prev;
        }
        const streak = updateStreakOnActivity(prev);
        return {
          ...prev,
          xp: prev.xp + xp,
          streakDays: streak.streakDays,
          lastActiveDate: streak.lastActiveDate,
          completedLabs: [...prev.completedLabs, labId],
        };
      });
      setJustCompletedLabId(labId);
      showToast(`Lab completed! +${xp} XP`);
    },
    [commitProgress, showToast]
  );

  const handleToggleBookmark = useCallback(
    (chapterId: string) => {
      commitProgress((prev) => {
        const exists = prev.bookmarkedChapters.includes(chapterId);
        return {
          ...prev,
          bookmarkedChapters: exists
            ? prev.bookmarkedChapters.filter((id) => id !== chapterId)
            : [...prev.bookmarkedChapters, chapterId],
        };
      });
    },
    [commitProgress]
  );

  const handleToggleTheme = useCallback(() => {
    commitProgress((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  }, [commitProgress]);

  const handleSaveApiConfig = useCallback(
    (nextConfig: ApiSettings) => {
      commitProgress((prev) => ({
        ...prev,
        apiConfig: {
          mode: nextConfig.mode,
          provider: nextConfig.provider,
          apiKey: '',
          model: nextConfig.model,
          ollamaUrl: nextConfig.ollamaUrl,
        },
      }));
    },
    [commitProgress]
  );

  const handleResetProgress = useCallback(() => {
    commitProgress((prev) => ({
      ...createDefaultProgress(),
      theme: prev.theme,
      apiConfig: prev.apiConfig,
    }));
    setJustCompletedLabId(null);
    showToast('Progress reset — fresh start!');
  }, [commitProgress, showToast]);

  const activeLab = useMemo(
    () => LAB_REGISTRY.find((l) => l.id === activeLabId) ?? LAB_REGISTRY[0],
    [activeLabId]
  );

  const headerMeta = useMemo(() => {
    if (activeSection === 'home') {
      return {
        title: 'Home Learning Path',
        subtitle: CURRICULUM.tagline,
      };
    }
    if (activeSection === 'learn') {
      if (selectedChapterId) {
        const found = getChapterById(selectedChapterId);
        if (found) {
          return {
            title: `Module ${String(found.module.number).padStart(2, '0')} · ${found.module.title}`,
            subtitle: `Chapter ${found.chapter.number}: ${found.chapter.title}`,
          };
        }
      }
      return {
        title: 'Varsity Chapters & Mastery Checks',
        subtitle: 'Plain-English AI modules designed for zero coding background',
      };
    }
    if (activeSection === 'lab' && activeLab) {
      return {
        title: activeLab.title,
        subtitle: activeLab.subtitle,
      };
    }
    if (activeSection === 'glossary') {
      return {
        title: 'AI Glossary',
        subtitle: `${CURRICULUM.glossary.length} everyday definitions & analogies`,
      };
    }
    return {
      title: 'API & Learning Mode',
      subtitle: 'Practice Mode (Free) or Bring Your Own Key / Local Ollama',
    };
  }, [activeSection, selectedChapterId, activeLab]);

  return (
    <ErrorBoundary label="Marain Studio">
      <div className="flex h-screen w-screen overflow-hidden bg-[#FAFAF7] text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        {/* Left Navigation Sidebar */}
        <Sidebar
          activeSection={activeSection}
          activeLabId={activeLabId}
          labs={LAB_REGISTRY}
          progress={progress}
          apiConfig={effectiveApiConfig}
          completedChapterCount={completedValidChapterCount}
          totalChapters={totalChapters}
          totalGlossaryTerms={CURRICULUM.glossary.length}
          onSelectSection={(sec) => {
            setActiveSection(sec);
            if (sec === 'learn') {
              setSelectedChapterId(null);
              setSelectedModuleId(null);
            } else if (sec === 'glossary') {
              setGlossarySearch('');
            }
          }}
          onSelectLab={handleSelectLab}
        />

        {/* Right Workspace Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar
            title={headerMeta.title}
            subtitle={headerMeta.subtitle}
            progress={progress}
            apiConfig={effectiveApiConfig}
            xpPulseKey={xpPulseKey}
            onToggleTheme={handleToggleTheme}
            onOpenSettings={() => {
              if (activeSection === 'lab') {
                setSettingsModalOpen(true);
              } else {
                setActiveSection('settings');
              }
            }}
          />

          {/* Main Content Viewport */}
          <main
            ref={mainScrollRef}
            className={`min-h-0 flex-1 ${activeSection === 'lab' ? 'overflow-hidden' : 'overflow-y-auto'}`}
          >
            <ErrorBoundary resetKey={`${activeSection}-${selectedChapterId || ''}-${activeLabId || ''}`}>
              {activeSection === 'home' && (
                <HomeDashboard
                  curriculum={CURRICULUM}
                  labs={LAB_REGISTRY}
                  progress={progress}
                  onOpenChapter={handleOpenChapter}
                  onOpenModule={handleOpenModule}
                  onOpenLab={handleSelectLab}
                  onDismissChecklist={() =>
                    commitProgress((prev) => ({ ...prev, checklistDismissed: true }))
                  }
                />
              )}

              {activeSection === 'learn' && (
                <LearnPage
                  curriculum={CURRICULUM}
                  labs={LAB_REGISTRY}
                  progress={progress}
                  selectedChapterId={selectedChapterId}
                  selectedModuleId={selectedModuleId}
                  onSelectChapter={(id) => {
                    setSelectedChapterId(id);
                    if (id) {
                      commitProgress((prev) => ({ ...prev, lastChapterId: id }));
                    }
                  }}
                  onSelectModule={setSelectedModuleId}
                  onCompleteChapter={handleCompleteChapter}
                  onCompleteQuiz={handleCompleteQuiz}
                  onCompleteMasteryCheck={handleCompleteMasteryCheck}
                  onToggleBookmark={handleToggleBookmark}
                  onOpenLab={handleSelectLab}
                  onOpenGlossaryTerm={(termText) => {
                    setGlossarySearch(termText);
                    setActiveSection('glossary');
                  }}
                />
              )}

              {activeSection === 'lab' && activeLab && (
                <LabHostPage
                  lab={activeLab}
                  allLabs={LAB_REGISTRY}
                  completedLabs={progress.completedLabs}
                  apiConfig={effectiveApiConfig}
                  justCompletedLabId={justCompletedLabId}
                  onCompleteLab={handleCompleteLab}
                  onSelectLab={handleSelectLab}
                  onOpenSettings={() => setSettingsModalOpen(true)}
                  onBackHome={() => setActiveSection('home')}
                />
              )}

              {activeSection === 'glossary' && (
                <GlossaryPage terms={CURRICULUM.glossary} initialSearch={glossarySearch} />
              )}

              {activeSection === 'settings' && (
                <SettingsModal
                  apiConfig={effectiveApiConfig}
                  apiKeyStatus={apiKeyStatus}
                  totalChapters={totalChapters}
                  totalLabs={LAB_REGISTRY.length}
                  onSaveConfig={handleSaveApiConfig}
                  onSaveApiKey={handleSaveApiKey}
                  onClearApiKey={handleClearApiKey}
                  onResetProgress={handleResetProgress}
                />
              )}
            </ErrorBoundary>
          </main>
        </div>

        {/* Settings Overlay Modal when triggered inside a Lab */}
        {settingsModalOpen && (
          <SettingsModal
            asModal
            apiConfig={effectiveApiConfig}
            apiKeyStatus={apiKeyStatus}
            totalChapters={totalChapters}
            totalLabs={LAB_REGISTRY.length}
            onSaveConfig={handleSaveApiConfig}
            onSaveApiKey={handleSaveApiKey}
            onClearApiKey={handleClearApiKey}
            onResetProgress={handleResetProgress}
            onClose={() => setSettingsModalOpen(false)}
          />
        )}

        {/* Floating XP Toast */}
        {xpToast && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-2xl border border-emerald-300 bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-xl"
          >
            <Sparkles className="h-4 w-4 text-amber-300" />
            <span>{xpToast}</span>
          </div>
        )}
      </div>
    </ErrorBoundary>
  );
}
