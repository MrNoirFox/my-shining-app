import { useState } from 'react';
import { useDB, useUI, ui, update, ask, toast, live, commit } from '@/store';
import { fixed } from '@/constants';
import { Modal } from '@/components/shared';
import { Pencil, Trash2, Plus, ArrowUp } from 'lucide-react';
export default function Groups({ zones }: { zones: boolean }) {
  const db = useDB(),
    s = useUI(),
    [value, set] = useState(''),
    [edit, rename] = useState(''),
    [remove, drop] = useState(''),
    [target, move] = useState(''),
    [selected, select] = useState<string[]>([]);
  const names = zones ? db.zones : db.departments.map((d) => d.name);
  async function migrate(items: string[], to: string, del: boolean) {
    if (live) {
      if (
        !(await commit('EditGroup', {
          zones,
          names: items,
          destination: to,
          action: del ? 'delete' : 'rename',
        }))
      )
        return false;
    } else
      update((d) => {
        if (zones) {
          for (const p of [...d.posts, ...Object.values(d.drafts)]) if (items.includes(p.zone)) p.zone = to;
          d.order = [...new Set(d.order.map((n) => (items.includes(n) ? to : n)))];
          d.zones = del
            ? d.zones.filter((n) => !items.includes(n))
            : d.zones.map((n) => (items.includes(n) ? to : n));
        } else {
          for (const p of d.people)
            p.dept = p.dept
              .split('、')
              .map((n) => (items.includes(n) ? to : n))
              .filter(Boolean)
              .join('、');
          if (del) d.departments = d.departments.filter((a) => !items.includes(a.name));
          else for (const dept of d.departments) if (items.includes(dept.name)) dept.name = to;
        }
      });
    if (zones && items.includes(s.category)) ui({ category: to });
  }
  function reset() {
    drop('');
    rename('');
    set('');
    select([]);
  }
  async function submit() {
    const list = value
      .split(/[，,\n]/)
      .map((x) => x.trim())
      .filter(Boolean);
    if (
      !list.length ||
      (edit && list.length !== 1) ||
      list.some((n) => n.length > 12 || names.includes(n) || (zones && fixed.includes(n))) ||
      new Set(list).size !== list.length
    )
      return toast('名称重复或超过 12 个字符');
    if (edit) {
      if ((await migrate([edit], list[0], false)) === false) return;
    } else if (live) {
      if (!(await commit('EditGroup', { zones, action: 'add', names: list }))) return;
    } else
      update((d) => {
        if (zones) d.zones.push(...list);
        else
          d.departments.push(
            ...list.map((name) => ({ name, intro: '', leader: '', statement: '', image: '/images/2.webp' })),
          );
      });
    reset();
    toast('已保存');
  }
  function del(items: string[]) {
    ask(
      zones ? '确认删除分区并将内容迁移到“' + target + '”？' : '确认删除所选部门并移除对应徽章？',
      async () => {
        if ((await migrate(items, zones ? target : '', true)) === false) return;
        reset();
        toast('已删除');
      },
    );
  }
  return (
    <>
      <div className="wrap">
        <input
          value={value}
          onChange={(e) => set(e.target.value)}
          maxLength={1000}
          placeholder={edit ? '新名称' : '输入名称，用逗号批量添加'}
        />
        <button className="primary" disabled={!value.trim()} onClick={submit}>
          <Plus size={16} />
          {edit ? '保存名称' : '新增' + (zones ? '分区' : '部门')}
        </button>
        {edit && <button onClick={reset}>取消</button>}
        {!zones && (
          <button className="outline" disabled={!selected.length} onClick={() => del(selected)}>
            批量删除
          </button>
        )}
      </div>
      {names.map((n, i) => (
        <div className="line" key={n}>
          {!zones && (
            <input
              type="checkbox"
              aria-label={n}
              checked={selected.includes(n)}
              onChange={(e) => select(e.target.checked ? [...selected, n] : selected.filter((x) => x !== n))}
            />
          )}
          <b className="grow">{n}</b>
          {zones && (
            <button
              className="icon"
              aria-label="上移"
              disabled={!i}
              onClick={() =>
                live
                  ? void commit('EditGroup', { zones, names: [n], action: 'up' })
                  : update((d) => {
                      d.zones.splice(i, 1);
                      d.zones.splice(i - 1, 0, n);
                    })
              }
            >
              <ArrowUp size={18} />
            </button>
          )}
          <button
            className="icon"
            aria-label="重命名"
            onClick={() => {
              rename(n);
              set(n);
              window.scrollTo(0, 0);
            }}
          >
            <Pencil size={18} />
          </button>
          <button
            className="icon accent"
            disabled={zones && names.length === 1}
            aria-label="删除"
            onClick={() => {
              if (zones) {
                drop(n);
                move(names.find((x) => x !== n)!);
              } else del([n]);
            }}
          >
            <Trash2 size={18} />
          </button>
        </div>
      ))}
      {remove && (
        <Modal title={'删除分区 · ' + remove} close={() => drop('')}>
          <p>将已有帖子和草稿迁移至</p>
          <select value={target} onChange={(e) => move(e.target.value)}>
            {names
              .filter((n) => n !== remove)
              .map((n) => (
                <option key={n}>{n}</option>
              ))}
          </select>
          <button className="primary" onClick={() => del([remove])}>
            下一步
          </button>
        </Modal>
      )}
    </>
  );
}
