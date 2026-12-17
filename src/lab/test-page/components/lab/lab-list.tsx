import { useState, type ReactNode } from 'react';
import type { Snapshot, TestObject } from '../../types/contract';
import { belongs, groupText, matches, objectText, sceneText, scenesFor } from '../../utils/catalog';
import { LabIcon } from './lab-icon';

interface Props {
  data: Snapshot;
  objects: TestObject[];
  objectId?: string | undefined;
  groupId?: string | undefined;
  preview: boolean;
  select: (object?: TestObject, groupId?: string) => void;
}
export function LabList({ data, objects, objectId, groupId, preview, select }: Props) {
  const [query, setQuery] = useState('');
  const [folded, setFolded] = useState<string[]>([]);
  const shown = objects.filter((o) =>
    matches(
      query,
      ...groupText(data, o.groupId),
      ...objectText(o),
      ...scenesFor(data, o).flatMap(sceneText)
    )
  );
  const selectedGroup = objects.find((o) => o.id === objectId)?.groupId ?? groupId;
  const rows = (list: TestObject[]) =>
    list.map((o) => (
      <button
        type="button"
        key={o.id}
        title={o.name}
        className="labCardRow"
        data-current={objectId === o.id}
        onClick={() => select(o)}
      >
        <span className="labCardName">{o.name}</span>
        {o.id === objectId && <span className="labCardKind">{o.id}</span>}
      </button>
    ));
  function branch(parent?: string): ReactNode {
    return data.groups
      .filter((g) => g.parentId === parent)
      .map((g) => {
        const list = shown.filter((o) => belongs(data.groups, o.groupId, g.id));
        if (!list.length && (preview || (query && !matches(query, ...groupText(data, g.id)))))
          return null;
        const open = !!query || !folded.includes(g.id);
        return (
          <div
            className="labGroup"
            key={g.id}
            data-active={!!selectedGroup && belongs(data.groups, selectedGroup, g.id)}
          >
            <button
              type="button"
              className="labGroupToggle"
              aria-expanded={open}
              title={g.name}
              onClick={() => {
                setQuery('');
                setFolded(open ? [...folded, g.id] : folded.filter((k) => k !== g.id));
              }}
            >
              <LabIcon name="right" />
              <b>{g.name}</b>
              <span>{list.length}</span>
            </button>
            {open && (
              <>
                {!preview && (
                  <button
                    type="button"
                    className="labCardRow"
                    data-current={!objectId && groupId === g.id}
                    onClick={() => select(undefined, g.id)}
                  >
                    查看本组
                  </button>
                )}
                {rows(list.filter((o) => o.groupId === g.id))}
                {branch(g.id)}
              </>
            )}
          </div>
        );
      });
  }
  return (
    <div className="labSide">
      <input
        type="search"
        aria-label="搜索对象"
        className="paramInput"
        placeholder="搜索对象、标签或场景"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="labSideTitle">
        测试对象<span className="labSideCount">{shown.length}</span>
        <button
          type="button"
          className="labGroupAll"
          onClick={() => {
            setQuery('');
            setFolded(folded.length ? [] : data.groups.map((g) => g.id));
          }}
        >
          {folded.length ? '全部展开' : '全部收起'}
        </button>
      </div>
      <div className="labList">
        {!preview && (
          <button
            type="button"
            className="labCardRow"
            data-current={!objectId && !groupId}
            onClick={() => select()}
          >
            全部模块
          </button>
        )}
        {branch()}
        {rows(shown.filter((o) => !data.groups.some((g) => g.id === o.groupId)))}
        {!shown.length && <p className="regHint">{query ? '没有匹配的对象' : '暂无可选对象'}</p>}
      </div>
    </div>
  );
}
