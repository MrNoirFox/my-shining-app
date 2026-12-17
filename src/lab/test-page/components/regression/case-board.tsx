import { useState, type ReactNode } from 'react';
import type {
  TestObject,
  RegressionCheckView,
  RegressionScenarioView,
  RegressionStatus,
} from '../../types/contract';
import { checkKindsText, countScenes, failingCount, STATUS_TEXT } from '../../utils/regression';
import { objectText, sceneText, matches } from '../../utils/catalog';
import { Bars, RatioStrip, StatusDot } from './parts';

/** 场景卡示例图 */
function SceneThumb({ scene }: { scene: RegressionScenarioView }): ReactNode {
  const [broken, setBroken] = useState(false);
  if (scene.sampleUrl === undefined || broken) {
    return <span className="regSceneMissing">无截图</span>;
  }
  return <img src={scene.sampleUrl} alt={scene.label + ' 场景示例'} onError={() => setBroken(true)} />;
}

/** 状态筛选 */
type Filter = RegressionStatus | 'all';

type Scene = RegressionScenarioView;
interface Props {
  title: string;
  objects: TestObject[];
  scenarios: Scene[];
  busy: boolean;
  onOpen: (scene: Scene) => void;
  onRun: (checks: readonly RegressionCheckView[]) => void;
}
const statusOf = (scene: Scene) => scene.status;

export function CaseBoard({ title, objects, scenarios, busy, onOpen, onRun }: Props) {
  const [filter, setFilter] = useState<Filter>('all');
  const [source, setSource] = useState('');
  const [tag, setTag] = useState('');
  const [query, setQuery] = useState('');
  const [collapsed, setCollapsed] = useState<string | null>(null);
  const sources = [...new Set(scenarios.flatMap((s) => s.checks.map((c) => c.source)))];
  const tags = [...new Set([...objects, ...scenarios].flatMap((s) => s.tags ?? []))];
  const byId = new Map(objects.map((o) => [o.id, o]));
  const all = scenarios.filter((s) => {
    const obj = byId.get(s.objectId);
    return (
      obj &&
      (!source || s.checks.some((c) => c.source === source)) &&
      (!tag || s.tags?.includes(tag) || obj.tags?.includes(tag)) &&
      matches(query, ...objectText(obj), ...sceneText(s))
    );
  });
  const matched = all.filter((s) => filter === 'all' || s.status === filter);
  const selected = (scenes: Scene[]) =>
    scenes.flatMap((s) => s.checks.filter((c) => !source || c.source === source));
  const checks = selected(matched);
  const failures = selected(matched.filter((s) => s.status === 'fail'));
  const visible = objects
    .map((o) => ({
      key: o.id,
      name: o.name,
      sub: o.id,
      scenarios: matched.filter((s) => s.objectId === o.id),
    }))
    .filter((g) => g.scenarios.length);
  const counts = countScenes(all, statusOf);
  const openKey = collapsed;
  return (
    <>
      <div className="testRecordHead regHead">
        <h3>{title}</h3>
        <span className="testRecordFacts">
          <span>
            共 <b>{counts.all}</b> 个场景
          </span>
          <span className="testRecordPass">{counts.ok} 通过</span>
          <span className="testRecordFail">{counts.fail} 失败</span>
          {counts.blocked > 0 ? <span className="regBlocked">{counts.blocked} 阻塞</span> : null}
        </span>
      </div>
      <RatioStrip statuses={matched.map((scene) => statusOf(scene))} />
      <div className="regFilterLine">
        <div className="testCaseFilters">
          {FILTERS.map((key) => (
            <button
              key={key}
              type="button"
              className="paramBtn"
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
            >
              {key === 'all' ? '全部 ' + counts.all : STATUS_TEXT[key] + ' ' + counts[key]}
            </button>
          ))}
        </div>
        <span className="regSp" />

        {[
          { name: '来源', list: sources, value: source, set: setSource },
          { name: '标签', list: tags, value: tag, set: setTag },
        ].map(
          ({ name, list, value, set }) =>
            list.length > 0 && (
              <select
                key={name}
                aria-label={name}
                className="paramInput"
                value={value}
                onChange={(e) => set(e.target.value)}
              >
                <option value="">全部{name}</option>
                {list.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            )
        )}
        <input
          type="search"
          className="paramInput"
          placeholder="搜索名称或标识"
          aria-label="搜索场景"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      <div className="workTools">
        <span>已筛选 {matched.length} 个场景</span>
        <button
          type="button"
          className="paramBtn paramAccent"
          disabled={busy || !checks.length}
          onClick={() => onRun(checks)}
        >
          运行筛选结果
        </button>
        <button
          type="button"
          className="paramBtn"
          disabled={busy || !failures.length}
          onClick={() => onRun(failures)}
        >
          重跑失败场景
        </button>
      </div>
      {visible.length === 0 ? (
        <p className="regEmpty">
          暂无符合条件的场景。
          <button
            type="button"
            className="paramBtn"
            onClick={() => {
              setFilter('all');
              setQuery('');
              setSource('');
              setTag('');
            }}
          >
            查看全部
          </button>
        </p>
      ) : (
        visible.map((group) => {
          const groupCounts = countScenes(group.scenarios, statusOf);
          const failing = failingCount(group.scenarios, statusOf);
          const open = openKey === null ? objects.length === 1 : openKey === group.key;
          return (
            <section key={group.key} className="regGroup" data-open={open}>
              <button
                type="button"
                className="testRecordGroup regGroupHead"
                data-bad={failing > 0}
                data-active={open}
                aria-expanded={open}
                onClick={() => setCollapsed(open ? '' : group.key)}
              >
                <span className="testRecordGroupName">
                  <strong>{group.name}</strong>
                  <span>{group.sub}</span>
                </span>
                <Bars statuses={group.scenarios.map((scene) => statusOf(scene))} />
                <span className="testRecordGroupCounts">
                  <span>{groupCounts.all} 个场景</span>
                  <span className={failing > 0 ? 'testRecordFail' : ''}>
                    {failing > 0
                      ? failing + ' 未通过'
                      : groupCounts.todo > 0
                        ? groupCounts.todo + ' 未运行'
                        : '全部通过'}
                  </span>
                </span>
                <span className="testRecordGo">{open ? '收起' : '展开'}</span>
              </button>
              {open ? (
                <>
                  <div className="regSceneTools">
                    <span className="regSubtle">
                      {groupCounts.all} 个场景 ·{' '}
                      {[...new Set(group.scenarios.flatMap((s) => s.checks.map((c) => c.source)))].join(
                        ' · '
                      )}
                    </span>
                    <span className="regSp" />
                    <button
                      type="button"
                      className="paramBtn"
                      disabled={busy || !selected(group.scenarios).length}
                      onClick={() => onRun(selected(group.scenarios))}
                    >
                      运行本组
                    </button>
                  </div>
                  <div className="regGallery">
                    {group.scenarios.map((scene) => {
                      const status = statusOf(scene);
                      return (
                        <article key={scene.id} className="regScene">
                          <button
                            type="button"
                            className="regShot"
                            title="查看详情"
                            onClick={() => onOpen(scene)}
                          >
                            <SceneThumb scene={scene} />
                          </button>
                          <div className="regSceneTitle">
                            <strong>{scene.label}</strong>
                            <span className="regSp" />
                            <span className="regState" data-status={status}>
                              <StatusDot status={status} />
                              {STATUS_TEXT[status]}
                            </span>
                          </div>
                          <div className="regSceneFoot">
                            <span className="regSubtle">{checkKindsText(scene) || '未覆盖'}</span>
                            <span className="regSp" />
                            <button type="button" className="paramBtn" onClick={() => onOpen(scene)}>
                              详情
                            </button>
                            <button
                              type="button"
                              className="paramBtn paramAccent"
                              disabled={busy || !scene.checks.length}
                              onClick={() => onRun(selected([scene]))}
                            >
                              {status === 'todo' ? '运行' : '重跑'}
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </>
              ) : null}
            </section>
          );
        })
      )}
    </>
  );
}

/** 状态筛选顺序 */
const FILTERS: readonly Filter[] = ['all', 'ok', 'fail', 'blocked', 'todo'];
