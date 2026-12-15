/**
 * Agent registry access layer (R2 · Agent First).
 * The JSON files are the single source; the CI guard
 * (scripts/check-agents-registry.mjs) enforces schema + version drift rules.
 */
import registryData from './registry.json';
import categoriesData from './categories.json';
import workflowsData from './workflows.json';
import permissionsData from './permissions.json';

export interface AgentEntry {
  id: string;
  name: string;
  nameZh?: string;
  description: string;
  category: 'BUILD' | 'THINK' | 'MEASURE' | 'CREATE';
  domain: string;
  capabilities: string[];
  inputs?: string[];
  outputs?: string[];
  repository: string;
  documentation?: string;
  runtime: string;
  requiredDependencies?: string[];
  permissions: string;
  dataSensitivity: 'PUBLIC' | 'PERSONAL' | 'HEALTH' | 'PRIVATE';
  executionMode: 'skill' | 'static' | 'local' | 'app';
  maturityLevel: 'L0' | 'L1' | 'L2' | 'L3' | 'L4';
  verificationStatus: string;
  statusNote: string;
  version: string;
  lastVerified: string;
  tests?: string[];
  workflows: string[];
}

export const agents = registryData.agents as AgentEntry[];
export const agentCategories = categoriesData;
export const agentWorkflows = workflowsData.workflows;
export const agentPermissions = permissionsData;

/** Badge treatment per verification status (honest states only). */
export const statusBadge: Record<string, { cls: string; label: string }> = {
  VERIFIED: { cls: 'badge--verified', label: 'VERIFIED' },
  CODE_DERIVED: { cls: 'badge--code', label: 'CODE_DERIVED' },
  DOCUMENTED: { cls: 'badge--doc', label: 'DOCUMENTED' },
  ASSUMED: { cls: 'badge--doc', label: 'ASSUMED' },
  PENDING: { cls: 'badge--pending', label: 'PENDING' },
  BLOCKED: { cls: 'badge--blocked', label: 'BLOCKED' },
  NOT_TESTED: { cls: 'badge--pending', label: 'NOT_TESTED' },
  NOT_APPLICABLE: { cls: 'badge--doc', label: 'N/A' },
};

export const sensitivityBadge: Record<string, string> = {
  PUBLIC: 'badge',
  PERSONAL: 'badge badge--sensitivity-personal',
  HEALTH: 'badge badge--sensitivity-health',
  PRIVATE: 'badge badge--sensitivity-private',
};

export function repoName(repository: string): string {
  return repository.replace('https://github.com/zhubao315/', '');
}
