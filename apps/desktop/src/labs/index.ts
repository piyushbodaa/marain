import { getLabMetadataById } from '../data/curriculum';
import type { LabDefinition, LabId } from './types';
import { TokenizerLab } from './TokenizerLab';
import { ApiCreditsLab } from './ApiCreditsLab';
import { HarnessAgentLab } from './HarnessAgentLab';
import { ClaudeCliLab } from './ClaudeCliLab';
import { WebsiteBuilderLab } from './WebsiteBuilderLab';
import { AppBuilderLab } from './AppBuilderLab';

export type {
  LabId,
  ApiConfig,
  LabProps,
  LabDefinition,
  LabMissionItem,
  ApiProvider,
  ExportProjectResult,
  OpenPathResult,
  SafeCommandResult,
  ProviderCallRequest,
  ProviderCallResponse,
  EnvironmentInfo,
  Zero2AIBridgeAPI,
  MarainBridge,
} from './types';

export {
  exportProject,
  openPath,
  runSafeCommand,
  testProviderCall,
  getEnvironmentInfo,
  isDesktopBridgeAvailable,
  isByokReady,
  buildProviderCallRequest,
} from './bridge';

export {
  TokenizerLab,
  ApiCreditsLab,
  HarnessAgentLab,
  ClaudeCliLab,
  WebsiteBuilderLab,
  AppBuilderLab,
};

function buildLabDefinition(
  id: LabId,
  badge: string,
  fallback: { title: string; subtitle: string; xpReward: number; estimatedMinutes: number },
  component: LabDefinition['component']
): LabDefinition {
  const meta = getLabMetadataById(id);
  return {
    id,
    title: meta?.title ?? fallback.title,
    subtitle: meta?.subtitle ?? fallback.subtitle,
    description: meta?.description,
    badge,
    estimatedMinutes: meta?.estimatedMinutes ?? fallback.estimatedMinutes,
    xpReward: meta?.xpReward ?? fallback.xpReward,
    component,
  };
}

export const LAB_REGISTRY: LabDefinition[] = [
  buildLabDefinition(
    'tokenizer',
    'Foundations',
    {
      title: 'Token & Context Playground',
      subtitle: 'See how AI slices text into tokens and fills its working desk',
      xpReward: 75,
      estimatedMinutes: 10,
    },
    TokenizerLab
  ),
  buildLabDefinition(
    'api-credits',
    'Money & Safety',
    {
      title: 'API Keys & AI Credits Lab',
      subtitle: 'Compare subscriptions vs. pay-as-you-go pricing and spot leaked keys',
      xpReward: 75,
      estimatedMinutes: 10,
    },
    ApiCreditsLab
  ),
  buildLabDefinition(
    'harness-agent',
    'Agents',
    {
      title: 'Harness & Agent Simulator',
      subtitle: 'Compare a raw text-only model against an AI agent with real tools',
      xpReward: 80,
      estimatedMinutes: 12,
    },
    HarnessAgentLab
  ),
  buildLabDefinition(
    'claude-cli',
    'CLI & Git',
    {
      title: 'Claude Code CLI Dojo',
      subtitle: 'Practice terminal commands, diff approvals, and safe undo without fear',
      xpReward: 90,
      estimatedMinutes: 15,
    },
    ClaudeCliLab
  ),
  buildLabDefinition(
    'website-builder',
    'Build a Website',
    {
      title: 'Website Builder Studio',
      subtitle: 'Turn a structured mini-spec into a live website and export it to disk',
      xpReward: 100,
      estimatedMinutes: 15,
    },
    WebsiteBuilderLab
  ),
  buildLabDefinition(
    'app-builder',
    'Build an App',
    {
      title: 'App Builder & Debug Studio',
      subtitle: 'Build a real stateful app, inject a bug, and fix it like a pro',
      xpReward: 100,
      estimatedMinutes: 15,
    },
    AppBuilderLab
  ),
];
