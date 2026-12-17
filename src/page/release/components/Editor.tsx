import { Batch, type Entry, Mark } from '@/components/feedback';
import { submit, submission } from '@/store';
import { DraftState } from './DraftState';
import { useEffect, useState, useRef } from 'react';
import { ImagePlus, Plus, X, ArrowLeft, ArrowRight, PenLine, Trash2, Play, Ellipsis } from 'lucide-react';
import { useDB, update, ui, toast, ask, go, beforeLeave, dispatch, actions, live, commit } from '@/store';
import { Asset, Gallery, upload, openPicker } from '@/components/media';
import { Mentions } from '@/components/shared';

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
    [publishing, publishState] = useState(false),
    [crop, cropping] = useState<{ src: string; i: number }>(),
    [preview, view] = useState(-1),
    [menu, open] = useState(-1),
    drag = useRef(-1),
    done = useRef(false);
  const [saving, saveState] = useState(false);
  const [saveError, saveFailed] = useState('');
  const [publishPost] = useState(submission);
  const [leaving, lock] = useState(false);
  const [resetting, resetState] = useState(false);
  const [uploading, uploadState] = useState(false);
  const [invalid, markInvalid] = useState('');
  function patch(p: Partial<Draft>) {
    markInvalid('');
    set((prev) => ({ ...prev, ...p }));
  }
  function dirty() {
    return !done.current && JSON.stringify(draft) !== saved.current;
  }
  async function save(auto = false) {
    if (saving || uploading || publishing || resetting) return false;
    if (!dirty()) {
      if (!auto) toast('没有需要保存的变更');
      return;
    }
    const next = { ...draft, savedAt: Date.now() };
    if (live) {
      saveState(true);
      const result = await submit('Draft', fields(draft));
      saveState(false);
      if (!result.ok) {
        saveFailed(result.error);
        return false;
      }
    }
    saveFailed('');
    saved.current = JSON.stringify(next);
    set((current) => (current === draft ? next : { ...current, savedAt: next.savedAt }));
    if (!live)
      update((d) => {
        d.drafts[id] = next;
      });
  }
  const autoSave = useRef(save);
  autoSave.current = save;
  useEffect(() => {
    const t = setInterval(() => autoSave.current(true), 60000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    const guard = beforeLeave((next) => {
      if (!done.current && (saving || uploading || publishing || resetting)) {
        toast('请等待本次操作完成');
        return;
      }
      if (!dirty()) {
        next();
        return;
      }
      ask('是否退出编辑？退出前将自动保存草稿。', async () => {
        lock(true);
        if ((await save(true)) === false) {
          lock(false);
          return;
        }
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
  }, [draft, id, saving, uploading, publishing, resetting]);
  function reset() {
    ask('确定重置当前编辑内容？', async () => {
      if (live) {
        resetState(true);
        const ok = await commit('Delete', { id, kind: 'draft' });
        resetState(false);
        if (!ok) return;
      }
      saveFailed('');
      track([]);
      markInvalid('');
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
  type Task = Entry & { file: File; cover: boolean; src?: string };
  const [tasks, track] = useState<Task[]>([]);
  async function runTasks(items: Task[]) {
    if (uploading) return;
    uploadState(true);
    const batch: Task[] = items.map((t) => ({
      ...t,
      state: t.state === 'done' ? 'done' : 'waiting',
      message: '',
    }));
    const show = () => track(batch.map((t) => ({ ...t })));
    try {
      for (const task of batch) {
        if (task.state === 'done') continue;
        task.state = 'busy';
        show();
        try {
          const [item] = await upload([task.file], 1);
          if (task.cover) cropping({ i: -1, src: item.src });
          else {
            const successors = batch
              .slice(batch.indexOf(task) + 1)
              .map((t) => t.src)
              .filter(Boolean);
            task.src = item.src;
            set((prev) => {
              const media = [...prev.media];
              const next = media.findIndex((m) => successors.includes(m.src));
              media.splice(next < 0 ? media.length : next, 0, item);
              return { ...prev, media, ratio: prev.cover ? prev.ratio : 1 };
            });
          }
          task.state = 'done';
          markInvalid('');
        } catch (e) {
          task.state = 'error';
          task.message = (e as Error).message;
          if (task.message === '文件格式不支持' || task.message === '文件过大') toast(task.message);
        }
        show();
      }
    } finally {
      uploadState(false);
    }
  }
  async function add(el: HTMLInputElement, cover = false) {
    const files = Array.from(el.files || []);
    el.value = '';
    if (!files.length || uploading) return;
    if (files.length > (cover ? 1 : 20 - draft.media.length)) return toast('超出可添加的媒体数量');
    await runTasks(files.map((file) => ({ file, cover, label: file.name, state: 'waiting' })));
  }
  function fields({ title, body, zone, media, cover, ratio }: Draft) {
    return { id, title, body, zone, media, cover, ratio };
  }
  function missing(message: string, selector: string) {
    markInvalid(message);
    const el = document.querySelector('.viewEditor .form ' + selector) as HTMLElement;
    el?.focus();
    el?.scrollIntoView({ block: 'center' });
  }
  function publish() {
    if (tasks.some((t) => t.state === 'error')) {
      document.querySelector('.batchBox')?.scrollIntoView({ block: 'center' });
      return markInvalid('还有素材上传失败，请重试或移除失败记录');
    }
    if (!draft.title.trim() && !draft.body.trim() && !draft.cover && !draft.media.length)
      return missing('请添加封面、图片视频或正文', 'textarea');
    if (!db.zones.includes(draft.zone)) return missing('请选择分区', 'select');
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
      publishState(true);
      if (live) {
        const result = await publishPost('Publish', fields(p));
        if (!result.ok) {
          markInvalid(result.uncertain ? '连接中断，发布结果待确认。可重试相同内容。' : result.error);
          publishState(false);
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
          inert={publishing || leaving || resetting}
          onClick={(e) => {
            if (!(e.target as Element).closest('.media')) open(-1);
          }}
        >
          {id > 0 && <h2>编辑帖子</h2>}
          <div className="wrap">
            <h3>封面设置</h3>
            <small>默认使用首张图片或视频首帧，纯文字作品会自动生成封面。</small>
          </div>
          <div className="coverRow">
            <div className="rel cover">
              <label
                className="slot"
                tabIndex={0}
                role="button"
                aria-label="设置封面图片"
                onKeyDown={openPicker}
              >
                {draft.cover ? (
                  <Asset media={{ src: draft.cover }} />
                ) : (
                  <>
                    <ImagePlus size={22} />
                    <small>选择封面</small>
                  </>
                )}
                <input
                  hidden
                  type="file"
                  accept="image/*"
                  aria-label="选择封面"
                  disabled={uploading}
                  onChange={(e) => add(e.target, true)}
                />
              </label>
              {draft.cover && (
                <button className="remove" aria-label="移除封面" onClick={() => patch({ cover: '' })}>
                  <X size={16} />
                </button>
              )}
            </div>
            <small className="coverCaption">
              {draft.cover ? '自定义封面' : draft.media.length ? '默认使用首份素材' : '可选比例'}
              <span>1:1　4:3　3:4</span>
            </small>
          </div>
          <div className="row">
            <h3>选择图片/视频</h3>
            <small>{draft.media.length}/20</small>
          </div>
          <Batch
            entries={tasks}
            retry={() => runTasks(tasks)}
            close={() => {
              track([]);
              markInvalid('');
            }}
          />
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
              <label
                className="slot media"
                tabIndex={0}
                role="button"
                aria-label="选择素材文件"
                onKeyDown={openPicker}
              >
                <Plus size={32} />
                <input
                  hidden
                  aria-label="添加素材"
                  disabled={uploading}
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
          {
            <DraftState
              draft={draft}
              dirty={dirty()}
              saving={saving}
              error={saveError}
              uploading={uploading}
            />
          }
          {invalid && (
            <small className="validation accent" role="status">
              {invalid}
            </small>
          )}
          <button
            className="outline muted"
            disabled={saving || uploading || publishing || resetting}
            onClick={reset}
          >
            重置
          </button>
          <button
            className="outline muted"
            disabled={saving || uploading || publishing || resetting}
            onClick={() => save()}
          >
            {saveError ? '重新保存' : '保存'}
          </button>
          <button
            className="primary"
            disabled={publishing || saving || uploading || resetting}
            onClick={publish}
          >
            {publishing ? (
              <>
                <Mark phase="busy" />
                提交中
              </>
            ) : id ? (
              '保存修改'
            ) : (
              '发布帖子'
            )}
          </button>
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
