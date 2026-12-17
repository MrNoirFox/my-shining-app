import type { ComponentType } from 'react';
import type { ParamSchema } from './param-schema';

export type RegressionStatus = 'ok' | 'fail' | 'blocked' | 'todo';
export type RegressionCategory = string;
export type RegressionCheckStepView = { action: string; points: string[]; detailAt?: number };
export type RegressionCheckView = {
  id: string;
  caseId: string;
  title: string;
  kind: 'assertion' | 'visual' | 'interaction';
  source: string;
  steps: RegressionCheckStepView[];
};
export type RegressionScenarioView = {
  id: string;
  objectId: string;
  label: string;
  note: string;
  status: RegressionStatus;
  checks: RegressionCheckView[];
  args: Record<string, unknown>;
  tags?: string[];
  sampleUrl?: string;
};
export type VisualRunView = {
  runId: string;
  baseline?: string;
  actual?: string;
  diff?: string;
  diffRatio?: number;
};
export type RegressionCheckResultView = {
  runId: string;
  checkId: string;
  caseId: string;
  kind: RegressionCheckView['kind'];
  status: RegressionStatus;
  message?: string;
  ms: number;
  at: number;
  steps: { ok: boolean; label: string; detail?: string; ms?: number }[];
  visual?: VisualRunView;
};
export type RegressionResultView = {
  caseId: string;
  groupName: string;
  category: RegressionCategory;
  label: string;
  status: RegressionStatus;
  message?: string;
  // 归档自带当时的场景和检查结果，独立于当前目录
  scene: RegressionScenarioView;
  results: RegressionCheckResultView[];
};
export type RegressionReportSummaryView = {
  id: string;
  runId: string;
  status: RegressionStatus;
  at: number;
  total: number;
  passed: number;
  failed: number;
  blocked: number;
  durationMs: number;
};
export type RegressionReportView = {
  summary: RegressionReportSummaryView;
  rows: RegressionResultView[];
};

export interface Group {
  id: string;
  name: string;
  parentId?: string;
}
export interface TestObject {
  id: string;
  name: string;
  groupId: string;
  tags?: string[];
  defaultSceneId?: string;
  noPreviewReason?: string;
}
export type PreviewProps = {
  scene: RegressionScenarioView;
  args: Record<string, unknown>;
  environment: Record<string, string>;
};
export interface Preview {
  Render: ComponentType<PreviewProps>;
  schema?: ParamSchema;
  validate?(args: PreviewProps['args']): string | undefined;
  options?: { id: string; label: string; values: string[] }[];
  widths?: number[];
}
export interface CoverageRow {
  id: string;
  title: string;
  source: string;
  reason: string;
  groupId?: string;
  objectId?: string;
  sceneId?: string;
  scope: '模块' | '对象' | '必要场景' | '规则';
  coverage: '已覆盖' | '部分覆盖' | '未覆盖' | '待明确' | '不适用';
  status?: RegressionStatus;
  caseIds: string[];
}
export interface Snapshot {
  groups: Group[];
  objects: TestObject[];
  scenarios: RegressionScenarioView[];
  coverage: { rows: CoverageRow[]; validCases: number } | null;
  reports: RegressionReportSummaryView[];
  runId: string | null;
  results: RegressionCheckResultView[];
}
export type RunPlan = { full: true } | { full: false; caseIds: string[]; checkIds: string[] };
export interface TestAdapter {
  name: string;
  previews: Readonly<Record<string, Preview | undefined>>;
  load(): Promise<Snapshot>;
  run(plan: RunPlan, progress: (done: number, total: number) => void): Promise<Snapshot>;
  report(id: string): Promise<RegressionReportView>;
  approve?(caseId: string, runId: string): Promise<{ ok: boolean; message?: string }>;
}
