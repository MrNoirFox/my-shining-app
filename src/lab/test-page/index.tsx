import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import type {
  Snapshot,
  TestAdapter,
  TestObject,
  RegressionCheckView as Check,
  RegressionScenarioView as Scene,
} from './types/contract';
import { belongs, defaultScene, scenesFor } from './utils/catalog';
import { TestViews } from './components/test-views';
import { LabList } from './components/lab/lab-list';
import { PagePreview } from './components/page-preview';
import { PanelIcon } from './components/panel-icon';
import { Regression } from './components/regression';
import { Coverage } from './components/coverage';

import './styles/tokens.css';
import './styles/shell.css';
import './styles/preview.css';
import './styles/lab.css';
import './styles/test.css';
import './styles/regression.css';
import './styles/workbench.css';
export type * from './types/contract';

export function TestPage({ adapter }: { adapter: TestAdapter }) {
  const [params, setParams] = useSearchParams();
  const [lastPreview, remember] = useState({ object: '', scene: '' });
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [problem, setProblem] = useState('');
  const [attempt, retry] = useState(0);
  const [running, setRunning] = useState<string[]>([]);
  const [progress, setProgress] = useState('');
  const lock = useRef(false);
  const [collapsed, collapse] = useState(() => window.innerWidth <= 1024);
  const [panel, setPanel] = useState(() => window.innerWidth > 1024);
  useEffect(() => {
    const media = window.matchMedia('(max-width:1024px)');
    const change = () => {
      collapse(media.matches);
      setPanel(!media.matches);
    };
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);
  useEffect(() => {
    let active = true;
    setProblem('');
    setSnapshot(undefined);
    adapter
      .load()
      .then((next) => {
        if (active) setSnapshot(next);
      })
      .catch((e) => {
        if (active) setProblem(String(e));
      });
    return () => {
      active = false;
    };
  }, [adapter, attempt]);
  const busy = !!progress;
  async function run(checks?: readonly Check[]) {
    if (lock.current || checks?.length === 0) return;
    const origin = window.location.href;
    lock.current = true;
    setProblem('');
    const checkIds = [...new Set(checks?.map((c) => c.id))];
    const caseIds = [...new Set(checks?.map((c) => c.caseId))];
    setRunning(checkIds);
    const label = checks ? '执行中' : '全量回归中';
    setProgress(label);
    try {
      const next = await adapter.run(
        checks ? { full: false, caseIds, checkIds } : { full: true },
        (done, total) => setProgress(label + ' · ' + done + '/' + total)
      );
      if (!next.runId || next.runId === snapshot?.runId)
        throw Error('未收到新批次结果，请刷新核对宿主记录');
      setSnapshot(next);
      if (!checks && window.location.href === origin) {
        const summary = next.reports.find((item) => item.runId === next.runId);
        if (summary) viewReport(summary.id);
        else setProblem('本批次没有关联的全量报告，请核对宿主存档。');
      }
    } catch (e) {
      setProblem('执行未确认，页面保留上次快照。' + String(e));
    } finally {
      lock.current = false;
      setRunning([]);
      setProgress('');
    }
  }
  if (!snapshot)
    return (
      <div className="testFrame regPage">
        {problem ? (
          <p role="alert">
            {problem}{' '}
            <button type="button" onClick={() => retry((n) => n + 1)}>
              重试
            </button>
          </p>
        ) : (
          '正在读取工作台…'
        )}
      </div>
    );
  const data = snapshot;
  const requested = params.get('tab');
  const tab = requested === 'regression' || requested === 'coverage' ? requested : 'preview';
  const isPreview = tab === 'preview';
  const history = tab === 'regression' && params.get('history') === '1';
  const canPreview = (id: string) =>
    Object.hasOwn(adapter.previews, id) &&
    !!adapter.previews[id] &&
    data.scenarios.some((s) => s.objectId === id);
  const available = isPreview ? data.objects.filter((o) => canPreview(o.id)) : data.objects;
  const current =
    available.find((o) => o.id === params.get('object')) ??
    (isPreview ? (available.find((o) => o.id === lastPreview.object) ?? available[0]) : undefined);
  const group =
    !current && !isPreview ? data.groups.find((g) => g.id === params.get('group')) : undefined;
  const scene = current
    ? defaultScene(
        data,
        current,
        params.get('scene') ??
          (isPreview && current.id === lastPreview.object ? lastPreview.scene : undefined)
      )
    : undefined;
  const preview = current ? adapter.previews[current.id] : undefined;
  const objects = current
    ? [current]
    : available.filter((o) => belongs(data.groups, o.groupId, group?.id));
  const title = current?.name ?? group?.name ?? '全部模块';

  function viewReport(id?: string) {
    const next = new URLSearchParams(params);
    next.set('history', '1');
    next.delete('detail');
    if (id) next.set('report', id);
    else next.delete('report');
    setParams(next);
  }
  function go(
    view: string,
    obj?: TestObject,
    selected?: Scene,
    groupId?: string,
    detail = false,
    records = false
  ) {
    if (isPreview && current && scene) remember({ object: current.id, scene: scene.id });
    const next = new URLSearchParams(params);
    ['object', 'scene', 'group', 'detail', 'history', 'report'].forEach((k) => next.delete(k));
    next.set('tab', view);
    if (obj) next.set('object', obj.id);
    else if (groupId) next.set('group', groupId);
    if (selected) next.set('scene', selected.id);
    if (detail && selected) next.set('detail', selected.id);
    if (records) next.set('history', '1');
    setParams(next);
    if (window.innerWidth <= 1024) collapse(true);
  }
  const select = (o?: TestObject, g?: string) => go(tab, o, o ? defaultScene(data, o) : undefined, g);
  const jump = (s: Scene) =>
    go(
      'preview',
      data.objects.find((o) => o.id === s.objectId),
      s
    );
  const detail = (s?: Scene) => {
    const next = new URLSearchParams(params);
    if (s) {
      next.set('detail', s.id);
      if (current) next.set('scene', s.id);
    } else next.delete('detail');
    setParams(next);
  };
  return (
    <div className="appFrame testFrame" data-sidebar={collapsed ? 'collapsed' : 'expanded'}>
      {!collapsed && (
        <button
          className="workShade"
          type="button"
          aria-label="关闭导航"
          onClick={() => collapse(true)}
        />
      )}
      <aside className="testSide" aria-hidden={collapsed}>
        <div className="testSideTop">
          <span className="testSideBrand" title={adapter.name}>
            {adapter.name}
          </span>
          <button
            type="button"
            className="testIconButton"
            aria-label="收起侧栏"
            onClick={() => collapse(true)}
          >
            <PanelIcon />
          </button>
        </div>
        <TestViews
          value={tab}
          onChange={(view) => (view === 'coverage' ? go(view) : go(view, current, scene, group?.id))}
        />
        <LabList
          key={tab}
          data={data}
          objects={available}
          objectId={history ? undefined : current?.id}
          groupId={group?.id}
          preview={isPreview}
          select={select}
        />
      </aside>
      <main className="appConversation testMain">
        {collapsed && (
          <div className="workTools">
            <button
              type="button"
              className="appCollapseBubble"
              title="展开侧栏"
              onClick={() => collapse(false)}
            >
              <PanelIcon />
              展开侧栏
            </button>
          </div>
        )}
        {problem && (
          <div role="alert" className="workTools testRecordFail">
            {problem}
            <button
              type="button"
              className="paramBtn"
              disabled={busy}
              onClick={() => retry((n) => n + 1)}
            >
              刷新
            </button>
          </div>
        )}
        {busy && (
          <div role="status" className="workTools">
            {progress}
          </div>
        )}
        {isPreview ? (
          current && scene && preview ? (
            <PagePreview
              key={JSON.stringify([current.id, scene.id])}
              preview={preview}
              scene={scene}
              scenes={scenesFor(data, current)}
              object={current}
              select={(s) => go('preview', current, s)}
              panel={panel}
              setPanel={setPanel}
              onDetail={() => go('regression', current, scene, undefined, true)}
              onRun={() => run(scene.checks)}
              busy={busy}
            />
          ) : (
            <p className="regHint">暂无可预览对象。请查看回归测试或覆盖分析。</p>
          )
        ) : tab === 'coverage' ? (
          <Coverage
            key={JSON.stringify([current?.id, group?.id])}
            data={data}
            objectId={current?.id}
            groupId={group?.id}
            canPreview={canPreview}
            jump={(row, showPreview) => {
              const obj = data.objects.find((o) => o.id === row.objectId);
              const s = obj && scenesFor(data, obj).find((item) => item.id === row.sceneId);
              go(showPreview ? 'preview' : 'regression', obj, s, row.groupId, !!s && !showPreview);
            }}
          />
        ) : (
          <>
            <Regression
              key={JSON.stringify([current?.id, group?.id, history, params.get('report')])}
              adapter={adapter}
              data={data}
              history={history}
              reportId={history ? params.get('report') : null}
              viewReport={viewReport}
              title={title}
              objects={objects}
              sceneId={params.get('detail') ?? undefined}
              busy={busy}
              running={running}
              run={run}
              show={detail}
              canPreview={canPreview}
              preview={jump}
              toggleHistory={() => go('regression', current, scene, group?.id, false, !history)}
            />
            <div className="workTools workEnd">
              <span>{data.runId ? '当前批次 · ' + data.runId : '暂无执行结果'}</span>
              <button
                type="button"
                className="regPrimary"
                disabled={busy || !data.scenarios.some((s) => s.checks.length)}
                onClick={() => run()}
              >
                运行全量回归
              </button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
