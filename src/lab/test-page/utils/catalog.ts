import type { Group, Snapshot, TestObject, RegressionScenarioView } from '../types/contract';

export function belongs(groups: Group[], id?: string, parent?: string): boolean {
  if (!parent) return true;
  const seen = new Set<string>();
  while (id && !seen.has(id)) {
    if (id === parent) return true;
    seen.add(id);
    id = groups.find((g) => g.id === id)?.parentId;
  }
  return false;
}
export function scenesFor(data: Snapshot, obj: TestObject) {
  return data.scenarios.filter((s) => s.objectId === obj.id);
}
export function defaultScene(data: Snapshot, obj: TestObject, preferred?: string) {
  const all = scenesFor(data, obj);
  return all.find((s) => s.id === preferred) ?? all.find((s) => s.id === obj.defaultSceneId) ?? all[0];
}
export function matches(text: string, ...values: (string | undefined)[]) {
  const query = text.trim().toLowerCase();
  return !query || values.some((v) => v?.toLowerCase().includes(query));
}
export function sceneText(scene: RegressionScenarioView) {
  return [
    scene.id,
    scene.label,
    scene.note,
    ...(scene.tags ?? []),
    ...scene.checks.flatMap((c) => [c.title, c.id, c.caseId, c.source]),
  ];
}
export function objectText(obj: TestObject) {
  return [obj.name, obj.id, ...(obj.tags ?? [])];
}
export function groupText(data: Snapshot, id?: string) {
  return data.groups.filter((g) => belongs(data.groups, id, g.id)).flatMap((g) => [g.name, g.id]);
}
