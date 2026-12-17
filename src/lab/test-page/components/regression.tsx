import { useState, useEffect } from 'react';
import type {
  Snapshot,
  TestAdapter,
  RegressionScenarioView as Scene,
  RegressionCheckView as Check,
  RegressionReportView,
  RegressionResultView,
  TestObject,
} from '../types/contract';
import { resultOfCheck } from '../utils/regression-state';
import { CaseBoard } from './regression/case-board';
import { CaseDetail } from './regression/case-detail';
import { ReportDialog } from './regression/report-dialog';
import { RunRecords } from './regression/run-records';

interface Props {
  data: Snapshot;
  adapter: TestAdapter;
  history: boolean;
  reportId: string | null;
  viewReport: (id?: string) => void;
  title: string;
  objects: TestObject[];
  sceneId?: string | undefined;
  busy: boolean;
  running: string[];
  run: (checks: readonly Check[]) => void;
  show: (scene?: Scene) => void;
  preview: (scene: Scene) => void;
  canPreview: (id: string) => boolean;
  toggleHistory: () => void;
}

export function Regression({
  data,
  adapter,
  history,
  reportId,
  viewReport,
  title,
  objects,
  sceneId,
  busy,
  running,
  run,
  show,
  preview,
  canPreview,
  toggleHistory,
}: Props) {
  const [report, setReport] = useState<RegressionReportView>();
  const [archive, setArchive] = useState<RegressionResultView>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!reportId) return;
    let active = true;
    setLoading(true);
    adapter
      .report(reportId)
      .then((snapshot) => {
        if (!active) return;
        if (snapshot.summary.id !== reportId) throw Error('报告批次不匹配');
        setReport(snapshot);
      })
      .catch((e) => {
        if (active) setError(String(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [adapter, reportId]);
  const ids = new Set(objects.map((o) => o.id));
  const scenes = data.scenarios.filter((s) => ids.has(s.objectId));
  const scene = history ? archive?.scene : scenes.find((s) => s.id === sceneId);
  const currentId = archive ? (report?.summary.runId ?? null) : data.runId;
  const results = archive ? archive.results : data.results;
  const obj = objects.find((o) => o.id === scene?.objectId);
  const checks = scenes.flatMap((s) => s.checks);
  const approve = async (check: Check, runId: string) => {
    if (
      archive ||
      !adapter.approve ||
      runId !== data.runId ||
      !resultOfCheck(check, runId, data.results)?.visual?.actual
    )
      return { ok: false, message: '当前截图不可批准' };
    try {
      return await adapter.approve(check.caseId, runId);
    } catch (e) {
      return { ok: false, message: String(e) };
    }
  };
  return (
    <div className="regPage">
      <div className="workTools">
        <button
          type="button"
          className="paramBtn paramAccent"
          disabled={loading}
          onClick={toggleHistory}
        >
          {history ? '返回场景看板' : '执行记录'}
        </button>
        {!history && (
          <button
            type="button"
            className="paramBtn"
            disabled={busy || !checks.length}
            onClick={() => run(checks)}
          >
            运行当前范围
          </button>
        )}
        {!history && objects.length === 1 && objects[0] && !canPreview(objects[0].id) && (
          <span>{objects[0].noPreviewReason ?? '此对象不支持独立预览'}</span>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {history ? (
        <RunRecords reports={data.reports} loading={loading} onOpen={viewReport} />
      ) : (
        <CaseBoard
          title={title}
          objects={objects}
          scenarios={scenes}
          busy={busy}
          onOpen={show}
          onRun={run}
        />
      )}
      {history && report && !archive && (
        <ReportDialog report={report} onOpen={setArchive} onClose={() => viewReport()} />
      )}
      {scene && (
        <CaseDetail
          key={scene.id}
          scene={scene}
          objectName={archive?.groupName ?? obj?.name ?? scene.objectId}
          status={archive?.status ?? scene.status}
          archive={!!archive}
          busy={busy}
          resultOf={(check) => resultOfCheck(check, currentId, results)}
          runningOf={(check) => running.includes(check.id)}
          onRun={run}
          canApprove={!!adapter.approve}
          onApprove={approve}
          onPreview={!archive && canPreview(scene.objectId) ? () => preview(scene) : undefined}
          onClose={() => (archive ? setArchive(undefined) : show())}
        />
      )}
    </div>
  );
}
