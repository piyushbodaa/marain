import type { LabId } from './ipc';

export type CalloutType = 'tip' | 'myth' | 'example' | 'warning';

export interface ChapterAnalogy {
  title: string;
  body: string;
}

export interface SectionCallout {
  type: CalloutType;
  title: string;
  body: string;
}

export interface Visual {
  id: string;
  source: string;
  reference?: string;
  caption: string;
  alt: string;
  seconds?: number;
}

export interface ChapterSection {
  visual?: Visual;
  heading: string;
  body: string;
  callout?: SectionCallout | null;
}

export type QuizQuestionType = 'multiple_choice' | 'true_false' | 'spot_mistake';

export interface QuizQuestion {
  visual?: Visual;
  id: string;
  type: QuizQuestionType;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface MasteryCheck {
  id: string;
  title: string;
  subtitle: string;
  passThreshold: number;
  xpReward: number;
  estimatedMinutes: number;
  questions: QuizQuestion[];
}

export interface Chapter {
  visual: Visual;
  id: string;
  moduleId: string;
  number: number;
  title: string;
  readMinutes: number;
  xpReward: number;
  summary: string;
  analogy: ChapterAnalogy;
  sections: ChapterSection[];
  keyTakeaways: string[];
  glossaryTermIds: string[];
  relatedLabId?: LabId | null;
  quiz: QuizQuestion[];
}

export interface CurriculumModule {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  icon: string;
  accentHex: string;
  estimatedMinutes: number;
  recommendedLabId?: LabId | null;
  chapters: Chapter[];
  masteryCheck: MasteryCheck;
}

export type GlossaryCategory =
  | 'foundations'
  | 'tokens'
  | 'money'
  | 'agents'
  | 'cli'
  | 'building';

export interface GlossaryTerm {
  visual: Visual;
  id: string;
  term: string;
  shortDef: string;
  analogy: string;
  category: GlossaryCategory;
  example: string;
}

export interface LabInfo {
  id: LabId;
  title: string;
  subtitle: string;
  difficulty: 'Beginner' | 'Hands-On' | 'Builder' | string;
  estimatedMinutes: number;
  xpReward: number;
  moduleId: string;
  description: string;
  desktopOnly: boolean;
}

export type LabMetadata = LabInfo;

export interface CurriculumData {
  version: string;
  appName: string;
  tagline: string;
  modules: CurriculumModule[];
  glossary: GlossaryTerm[];
  labs: LabInfo[];
}
