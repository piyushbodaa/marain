import type React from 'react';
import type { ApiSettings, LabId } from '../types/ipc';

export type {
  ApiSettings as ApiConfig,
  ProviderId as ApiProvider,
  ExportProjectResult,
  OpenPathResult,
  SafeCommandResult,
  ProviderCallRequest,
  ProviderCallResponse,
  EnvironmentInfo,
  LabId,
  Zero2AIBridge as Zero2AIBridgeAPI,
  MarainBridge,
} from '../types/ipc';

export interface LabMissionItem {
  id: string;
  label: string;
  done: boolean;
}

export interface LabProps {
  onCompleteLab: (labId: LabId, xp: number) => void;
  completedLabs: string[];
  apiConfig: ApiSettings;
  onOpenSettings: () => void;
}

export interface LabDefinition {
  id: LabId;
  title: string;
  subtitle: string;
  description?: string;
  badge: string;
  estimatedMinutes?: number;
  xpReward: number;
  component: React.FC<LabProps>;
}
