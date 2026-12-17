import { Component, useState, type ReactNode } from 'react';
import type { TestObject, Preview, RegressionScenarioView as Scene } from '../types/contract';
import type { ParamType } from '../types/param-schema';
import { isRecord } from '../utils/lab-payload';
import { STATUS_TEXT } from '../utils/regression';
import { PreviewFrame } from './preview/preview-frame';
import { LabPanelTabs } from './lab/lab-panel-tabs';
import { SchemaForm } from './lab/schema-form';
import { Copy } from './copy';

class Boundary extends Component<{ children: ReactNode }> {
  state = { error: '' };
  static getDerivedStateFromError(error: unknown) {
    return { error: String(error) };
  }
  render() {
    return this.state.error ? <p role="alert">{this.state.error}，请重置示例。</p> : this.props.children;
  }
}
function valid(value: unknown, type: ParamType): boolean {
  if (type.kind === 'json' || (type.nullable && value === null)) return true;
  if (type.kind === 'enum') return !!type.values?.some((v) => v === value);
  if (type.kind === 'array')
    return Array.isArray(value) && value.every((v) => !type.item || valid(v, type.item));
  if (type.kind === 'object')
    return (
      isRecord(value) &&
      (type.fields ?? []).every((f) =>
        Object.hasOwn(value, f.name) ? valid(value[f.name], f.type) : !f.required
      )
    );
  return typeof value === type.kind && (type.kind !== 'number' || Number.isFinite(value));
}
interface Props {
  object: TestObject;
  scenes: Scene[];
  scene: Scene;
  preview: Preview;
  select: (scene: Scene) => void;
  onDetail: () => void;
  onRun: () => void;
  busy: boolean;
  panel: boolean;
  setPanel: (open: boolean) => void;
}
export function PagePreview({
  object,
  scenes,
  scene,
  preview,
  select,
  onDetail,
  onRun,
  busy,
  panel,
  setPanel,
}: Props) {
  const { Render, options = [], widths = [], schema } = preview;
  const defaults = () => Object.fromEntries(options.map((o) => [o.id, o.values[0] ?? '']));
  const [environment, setEnvironment] = useState<Record<string, string>>(defaults);
  const [width, setWidth] = useState('');
  const [args, setArgs] = useState(() => structuredClone(scene.args));
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const reset = () => {
    setArgs(structuredClone(scene.args));
    setEnvironment(defaults());
    setWidth('');
    setError('');
    setRevision((v) => v + 1);
  };
  const update = (next: unknown) => {
    if (!isRecord(next) || (schema && !valid(next, { kind: 'object', fields: schema.fields }))) {
      setError('参数类型或必填字段有误，保留上次有效值');
      return;
    }
    const message = preview.validate?.(next);
    setError(message ?? '');
    if (!message) setArgs(next);
  };
  return (
    <div className="testLabBody" data-panel={panel ? 'open' : 'closed'}>
      <div className="workStage">
        <div className="workTools">
          <strong title={object.name}>{object.name}</strong>
          <select
            className="paramInput"
            aria-label="选择场景"
            value={scene.id}
            onChange={(e) => {
              const hit = scenes.find((s) => s.id === e.target.value);
              if (hit) select(hit);
            }}
          >
            {scenes.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
          <span>{STATUS_TEXT[scene.status]}</span>
          <button type="button" className="paramBtn" onClick={onDetail}>
            查看回归
          </button>
          <button
            type="button"
            className="paramBtn paramAccent"
            title="用登记的场景输入执行，临时编辑只影响预览"
            disabled={busy || !scene.checks.length}
            onClick={onRun}
          >
            运行原场景
          </button>
          {!panel && (
            <button type="button" className="paramBtn" onClick={() => setPanel(true)}>
              展开参数面板
            </button>
          )}
        </div>
        {(widths.length > 0 || options.length > 0) && (
          <div className="workTools">
            {widths.length > 0 && (
              <select
                className="paramInput"
                aria-label="容器宽度"
                value={width}
                onChange={(e) => setWidth(e.target.value)}
              >
                <option value="">自适应宽度</option>
                {widths.map((w) => (
                  <option key={w} value={w}>
                    {w} px
                  </option>
                ))}
              </select>
            )}
            {options.map((o) => (
              <label key={o.id}>
                {o.label}{' '}
                <select
                  className="paramInput"
                  value={environment[o.id]}
                  onChange={(e) => setEnvironment({ ...environment, [o.id]: e.target.value })}
                >
                  {o.values.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        )}
        <PreviewFrame hook="lab">
          <div
            data-object={object.id}
            data-scene={scene.id}
            style={{
              width: width ? Number(width) : '100%',
              margin: 'auto',
              containerType: 'inline-size',
            }}
          >
            <Boundary key={revision}>
              <Render scene={scene} args={args} environment={environment} />
            </Boundary>
          </div>
        </PreviewFrame>
      </div>
      <aside className="testLabSide" aria-hidden={!panel}>
        <LabPanelTabs count={schema?.fields.length ?? 0} onCollapse={() => setPanel(false)} />
        <div className="testLabSideBody">
          <SchemaForm
            key={revision}
            schema={schema ?? { interface: object.id, fields: [] }}
            rawHook
            value={args}
            onReset={reset}
            onChange={update}
            leading={
              <>
                <div className="workTools">
                  <span>{scene.note || scene.label}</span>
                  <Copy label="复制参数" text={JSON.stringify(args, null, 2)} />
                </div>
                {!schema?.fields.length && <p className="regSubtle">没有表单字段，可编辑原始参数。</p>}
                {error && (
                  <p role="alert" className="paramError">
                    {error}
                  </p>
                )}
              </>
            }
          />
        </div>
      </aside>
    </div>
  );
}
