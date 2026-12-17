import { useEffect, useState, useRef } from 'react';
import { Plus, X, ArrowLeft, ArrowRight, PenLine, Trash2, Play, Ellipsis } from 'lucide-react';
import { useDB, update, ui, toast, ask, go, beforeLeave, dispatch, actions, live, commit } from '@/store';
import { Asset, Gallery, upload } from '@/components/media';
import { Mentions } from '@/components/shared';
import { clock } from '@/utils';
import type { Draft, Post } from '@/types';
import Cropper from './Cropper';
import './Editor.css';
export default function Editor({ id }: { id: number }) {
  const db = useDB(),
    original = db.posts.find((p) => p.id === id && p.author === db.me);
  function clean(): Draft {
    const { title = '', body = '', zone = '', media = [], ratio = 0.75, cover = '' } = original || {};
    return { title, body, zone, media, ratio, cover };
  }
  const [draft, set] = useState<Draft>(() => db.drafts[id] || clean()),
    saved = useRef(JSON.stringify(draft)),
    [progress, progressTo] = useState(0),
    [crop, cropping] = useState<{ src: string; i: number }>(),
    [preview, view] = useState(-1),
    [menu, open] = useState(-1),
    drag = useRef(-1),
    done = useRef(false);
  function patch(p: Partial<Draft>) {
    set((prev) => ({ ...prev, ...p }));
  }
  function dirty() {
    return !done.current && JSON.stringify(draft) !== saved.current;
  }
  async function save(auto = false) {
    if (!dirty()) {
      if (!auto) toast('没有需要保存的变更');
      return;
    }
    const next = { ...draft, savedAt: Date.now() };
    if (live && !(await commit('Draft', fields(draft)))) return false;
    saved.current = JSON.stringify(next);
    set(next);
    if (!live)
      update((d) => {
        d.drafts[id] = next;
      });
    if (!auto) toast('草稿已保存');
  }
  const autoSave = useRef(save);
  autoSave.current = save;
  useEffect(() => {
    const t = setInterval(() => autoSave.current(true), 60000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    const guard = beforeLeave((next) => {
      if (!dirty()) {
        next();
        return;
      }
      ask('是否退出编辑？退出前将自动保存草稿。', async () => {
        if ((await save(true)) === false) return;
        next();
      });
    });
    const leaving = (e: BeforeUnloadEvent) => {
      if (dirty()) {
        save(true);
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener('beforeunload', leaving);
    return () => {
      guard();
      window.removeEventListener('beforeunload', leaving);
    };
  }, [draft, id]);
  function reset() {
    ask('确定重置当前编辑内容？', async () => {
      if (live && !(await commit('Delete', { id, kind: 'draft' }))) return;
      const next = clean();
      set(next);
      saved.current = JSON.stringify(next);
      if (!live)
        update((d) => {
          delete d.drafts[id];
        });
    });
  }
  function move(from: number, to: number) {
    if (from < 0 || to < 0 || to >= draft.media.length) return;
    const list = [...draft.media];
    list.splice(to, 0, list.splice(from, 1)[0]);
    patch({ media: list });
    open(-1);
  }
  async function add(el: HTMLInputElement, cover = false) {
    try {
      const items = await upload(el.files, cover ? 1 : 20 - draft.media.length);
      if (!items.length) return;
      if (cover) cropping({ i: -1, src: items[0].src });
      else patch({ media: [...draft.media, ...items], ratio: draft.cover ? draft.ratio : 1 });
    } catch (e) {
      toast((e as Error).message);
    } finally {
      el.value = '';
    }
  }
  function fields({ title, body, zone, media, cover, ratio }: Draft) {
    return { id, title, body, zone, media, cover, ratio };
  }
  function publish() {
    if (!draft.title.trim() && !draft.body.trim() && !draft.cover && !draft.media.length)
      return toast('请添加封面、图片视频或正文');
    if (!db.zones.includes(draft.zone)) return toast('请选择分区');
    ask(id ? '确定保存帖子修改？' : '确定发布这篇帖子？', async () => {
      const { title, body, zone, media, cover, ratio } = draft;
      const p: Post = {
        id: Date.now(),
        author: 0,
        time: Date.now(),
        comments: [],
        likes: 0,
        saved: 0,
        ...original,
        title: title.trim(),
        body: body.trim(),
        zone,
        media,
        cover,
        ratio,
      };
      progressTo(60);
      if (live) {
        if (!(await commit('Publish', fields(p)))) {
          progressTo(0);
          return;
        }
      } else await new Promise((r) => setTimeout(r, 280));
      done.current = true;
      if (!live) dispatch(actions.publish(p));
      ui({ category: '综合' });
      go(id ? '/post/' + id : '/', true);
      toast(id ? '已更新帖子' : '发布成功');
    });
  }
  if (id && !original) return <p className="empty">帖子不存在或无权编辑</p>;
  return (
    <div className="viewEditor">
      <section className="stack">
        <div
          className="scroll stack grow form"
          onClick={(e) => {
            if (!(e.target as Element).closest('.media')) open(-1);
          }}
        >
          {id > 0 && <h2>编辑帖子</h2>}
          <div className="wrap">
            <h3>封面设置</h3>
            <small>
              未设置封面时，以第 1 张图片或视频首帧作为封面；若没有图片或视频，将会使用正文内容自动生成封面。
            </small>
          </div>
          <div className="rel cover">
            <label className="slot">
              {draft.cover ? <Asset media={{ src: draft.cover }} /> : <small>比例 1:1 / 4:3 / 3:4</small>}
              <input
                hidden
                type="file"
                accept="image/*"
                aria-label="选择封面"
                onChange={(e) => add(e.target, true)}
              />
            </label>
            {draft.cover && (
              <button className="remove" aria-label="移除封面" onClick={() => patch({ cover: '' })}>
                <X size={16} />
              </button>
            )}
          </div>
          <div className="row">
            <h3>选择图片/视频</h3>
            <small>{draft.media.length}/20</small>
          </div>
          <div className="wrap mediaRow">
            {draft.media.map((m, i) => (
              <div
                key={m.src}
                className="rel media"
                draggable
                onDragStart={() => (drag.current = i)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => move(drag.current, i)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  open(i);
                }}
              >
                <button className="slot" aria-label="预览素材" onClick={() => view(i)}>
                  <Asset media={m} />
                  {m.video && <Play className="play" />}
                </button>
                <button className="remove" aria-label="素材操作" onClick={() => open(menu === i ? -1 : i)}>
                  <Ellipsis size={15} />
                </button>
                {menu === i && (
                  <div className="popup">
                    {!m.video && (
                      <button
                        className="menu-item"
                        onClick={() => {
                          cropping({ i, src: m.src });
                          open(-1);
                        }}
                      >
                        <PenLine size={16} />
                        编辑
                      </button>
                    )}
                    <button
                      className="menu-item accent"
                      onClick={() => {
                        patch({ media: draft.media.filter((x) => x !== m) });
                        open(-1);
                      }}
                    >
                      <Trash2 size={16} />
                      删除
                    </button>
                    {draft.media.length > 1 && (
                      <div className="between">
                        <button
                          className="icon"
                          aria-label="前移"
                          disabled={!i}
                          onClick={() => move(i, i - 1)}
                        >
                          <ArrowLeft size={16} />
                        </button>
                        <button
                          className="icon"
                          aria-label="后移"
                          disabled={i === draft.media.length - 1}
                          onClick={() => move(i, i + 1)}
                        >
                          <ArrowRight size={16} />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
            {draft.media.length < 20 && (
              <label className="slot media">
                <Plus size={32} />
                <input
                  hidden
                  aria-label="添加素材"
                  type="file"
                  multiple
                  accept="image/*,video/*"
                  onChange={(e) => add(e.target)}
                />
              </label>
            )}
          </div>
          <h3>正文内容</h3>
          <div className="row title">
            <input
              className="grow"
              maxLength={20}
              placeholder="填写标题"
              value={draft.title}
              onChange={(e) => patch({ title: e.target.value })}
            />
            <small>{draft.title.length}/20</small>
          </div>
          <Mentions
            value={draft.body}
            setValue={(body) => patch({ body })}
            max={10000}
            placeholder="添加正文描述"
          />
          <h3>
            分区选择<span className="accent">*</span>
          </h3>
          <div>
            <select
              aria-label="选择分区"
              value={draft.zone}
              onChange={(e) => patch({ zone: e.target.value })}
            >
              <option value="">请选择分区</option>
              {db.zones.map((z) => (
                <option key={z}>{z}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="wrap actions">
          <button className="outline muted" onClick={reset}>
            重置
          </button>
          <button className="outline muted" onClick={() => save()}>
            保存
          </button>
          <button className="primary" disabled={!!progress} onClick={publish}>
            {id ? '保存修改' : '发布帖子'}
          </button>
          {progress ? (
            <progress max={100} value={progress} />
          ) : (
            draft.savedAt && <small>保存于 {clock(draft.savedAt)}</small>
          )}
        </div>
      </section>
      {crop && (
        <Cropper
          src={crop.src}
          close={() => cropping(undefined)}
          finish={(src, ratio) => {
            patch(
              crop.i < 0
                ? { cover: src, ratio }
                : {
                    media: draft.media.map((m, i) => (i === crop.i ? { src } : m)),
                    ratio: !crop.i && !draft.cover ? ratio : draft.ratio,
                  },
            );
            cropping(undefined);
          }}
        />
      )}
      {preview >= 0 && <Gallery initial={preview} items={draft.media} exit={() => view(-1)} />}
    </div>
  );
}
