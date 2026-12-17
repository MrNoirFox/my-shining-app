import { Mark } from '@/components/feedback';
import { submission } from '@/store';
import { useRef, useState, useEffect } from 'react';
import { ArrowLeft, ImagePlus, Pin, BellOff, Menu, Heart, Search, Trash2 } from 'lucide-react';
import {
  useDB,
  useUI,
  ui,
  update,
  actions,
  dispatch,
  go,
  nameOf,
  person,
  toast,
  ask,
  report,
  live,
  commit,
} from '@/store';
import { ago, chatTime, match, switchId } from '@/utils';
import { User, Follow, Tags, Modal } from '@/components/shared';
import { Asset, Gallery, upload, openPicker } from '@/components/media';
import type { Media } from '@/types';
import './Inbox.css';
const tabs = ['我的消息', '评论和 @', '赞和收藏', '新增关注', '晒你通知'];
export default function Inbox({ id }: { id: number }) {
  const db = useDB(),
    s = useUI(),
    [tab, choose] = useState(0),
    [target, setTarget] = useState(0),
    [text, edit] = useState(''),
    [find, search] = useState(''),
    [finding, setFind] = useState(false),
    [menu, setMenu] = useState(0),
    [memo, setMemo] = useState<string>(),
    [preview, view] = useState<Media[]>([]),
    box = useRef<HTMLDivElement>(null);
  const contacts = Object.keys(db.chats)
    .map(Number)
    .filter((k) => match(nameOf(k) + person(k).qq + db.chats[k].map((m) => m.text).join(' '), s.query))
    .sort(
      (a, b) =>
        Number(db.pinned.includes(b)) - Number(db.pinned.includes(a)) ||
        (db.chats[b].at(-1)?.time || 0) - (db.chats[a].at(-1)?.time || 0),
    );
  const unread = db.settings.收到私信 ? db.unread.filter((k) => !db.muted.includes(k)).length : 0;
  const messages = db.chats[target] || [];
  const unsent = useRef<Record<number, string>>({});
  function select(k: number) {
    setTarget(k);
    search('');
    edit(unsent.current[k] || '');
    setMenu(0);
    setFind(false);
    if (live) {
      void commit('Conversation', { kind: 'read', id: k });
      return;
    }
    update((d) => {
      d.chats[k] ??= [];
      d.unread = d.unread.filter((x) => x !== k);
    });
  }
  useEffect(() => {
    if (id > 0 && id !== db.me && db.people.some((p) => p.id === id)) select(id);
  }, [id]);
  useEffect(() => {
    if (live && target && tab === 0 && db.unread.includes(target))
      void commit('Conversation', { kind: 'read', id: target });
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [messages, target, tab]);
  type Outgoing = { q: string; media?: Media[]; send: ReturnType<typeof submission>; error?: string };
  const [outbox, saveOut] = useState<Record<number, Outgoing>>({});
  const [attaching, waitForPhoto] = useState(false);
  const [sent, acknowledge] = useState<{ target: number }>();
  const pending = outbox[target],
    error = !!pending?.error,
    sending = !!pending && !error;
  const current = useRef(target);
  current.current = target;
  useEffect(() => {
    if (sent) {
      const timer = setTimeout(() => acknowledge(undefined), 2400);
      return () => clearTimeout(timer);
    }
  }, [sent]);
  useEffect(() => {
    if (box.current && pending) box.current.scrollTop = box.current.scrollHeight;
  }, [pending, target]);
  function discard() {
    saveOut((s) => {
      const n = { ...s };
      delete n[target];
      return n;
    });
  }
  async function send(media?: Media[], retry = false) {
    if (attaching || sending || (pending && !retry) || !target) return;
    const item: Outgoing = retry
      ? { ...pending, error: undefined }
      : { q: text.trim(), media, send: submission() };
    const { q } = item;
    if (!q && !item.media?.length) return;
    acknowledge(undefined);
    if (!retry) {
      delete unsent.current[target];
      edit('');
    }
    if (live) {
      saveOut((s) => ({ ...s, [target]: item }));
      const result = await item.send('Message', { id: target, body: q, media: item.media });
      if (!result.ok) {
        saveOut((s) => ({
          ...s,
          [target]: { ...item, error: result.uncertain ? '发送结果待确认' : result.error },
        }));
        return;
      }
      discard();
    } else
      dispatch(
        actions.message({
          id: target,
          message: { from: db.me, text: q, time: Date.now(), media: item.media },
        }),
      );
    if (current.current === target) {
      search('');
      acknowledge({ target });
    }
  }
  function options(k: number) {
    return (
      <div className="popup">
        <button
          className="menu-item"
          onClick={() => {
            select(k);
            setMemo(db.memo[k] || '');
          }}
        >
          设置备注
        </button>
        {(['muted', 'pinned'] as const).map((key, i) => (
          <button
            className="menu-item"
            key={key}
            onClick={() => {
              if (live) void commit('Conversation', { kind: key, id: k, enabled: !db[key].includes(k) });
              else
                update((d) => {
                  switchId(d[key], k);
                });
              setMenu(0);
            }}
          >
            {i ? <Pin size={16} /> : <BellOff size={16} />}
            {db[key].includes(k) ? (i ? '取消置顶' : '恢复提醒') : i ? '置顶聊天' : '消息免打扰'}
          </button>
        ))}
        <button
          className="menu-item"
          onClick={() => {
            setMenu(0);
            report('用户', k);
          }}
        >
          举报
        </button>
        <button
          className="menu-item accent"
          onClick={() => {
            setMenu(0);
            ask('清空当前聊天记录？', () =>
              live
                ? void commit('Conversation', { kind: 'clear', id: k })
                : update((d) => {
                    d.chats[k] = [];
                  }),
            );
          }}
        >
          <Trash2 size={16} />
          清空聊天记录
        </button>
      </div>
    );
  }
  return (
    <div
      className="viewInbox"
      onClick={(e) => {
        if (!(e.target as Element).closest('.options')) setMenu(0);
      }}
    >
      <div className="strip tabs">
        {tabs.map((name, i) => (
          <button
            key={name}
            className={'tab tone' + i + (tab === i ? ' active' : '')}
            onClick={() => {
              choose(i);
              ui({ section: name, query: '' });
              if (i && live) void commit('Read', { id: i });
              else if (i)
                update((d) => {
                  d.alerts[i - 1] = 0;
                });
            }}
          >
            <Heart size={21} fill="currentColor" />
            {name}
            {i === 0 && unread > 0 && <span className="badge">{unread}</span>}
            {!!i && db.settings[name] && db.alerts[i - 1] > 0 && (
              <span className="badge">{db.alerts[i - 1]}</span>
            )}
          </button>
        ))}
      </div>
      {tab === 0 ? (
        <div className={'chat ' + (target ? 'open' : '')}>
          <aside className="scroll">
            {contacts.map((k) => {
              const last = db.chats[k].at(-1);
              return (
                <div key={k} className="rel options">
                  <button
                    className={'contact row left full ' + (target === k ? 'current' : '')}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      setMenu(-k);
                    }}
                    onClick={() => select(k)}
                  >
                    <span className="rel">
                      <img className="avatar large" src={person(k).avatar} alt="" />
                      {!live && k < 4 && <i className="online" />}
                    </span>
                    <span className="grow">
                      <span className="between">
                        <b className="clip">{nameOf(k)}</b>
                        <span className="tiny">{last && chatTime(last.time)}</span>
                      </span>
                      <span className="between">
                        <small className="clip">
                          {k !== target && unsent.current[k] ? (
                            <>
                              <span className="accent">[草稿] </span>
                              {unsent.current[k]}
                            </>
                          ) : (
                            last?.text || (last?.media ? '图片消息' : '暂无消息')
                          )}
                        </small>
                        <span className="row muted">
                          {db.pinned.includes(k) && <Pin size={13} />}
                          {db.muted.includes(k) && <BellOff size={13} />}
                          {db.unread.includes(k) && <i className="dot" />}
                        </span>
                      </span>
                    </span>
                  </button>
                  {menu === -k && options(k)}
                </div>
              );
            })}
            {!contacts.length && <p className="empty">没有找到联系人</p>}
          </aside>
          {!target ? (
            <div className="desktop center grow invite">快找小伙伴聊天吧 ( ´ ▽ ｀ )ノ</div>
          ) : (
            <section className="grow stack">
              <div className="row rel options head">
                <button className="mobile icon" aria-label="返回会话" onClick={() => setTarget(0)}>
                  <ArrowLeft />
                </button>
                <button className="grow left" onClick={() => go('/profile/' + target)}>
                  <img className="avatar large" src={person(target).avatar} alt="" />
                  <span className="grow">
                    <span className="row">
                      <b className="clip">{nameOf(target)}</b>
                    </span>
                    {!live && <small>最近在线</small>}
                  </span>
                </button>
                <div className="desktop">
                  <Follow id={target} />
                </div>
                <button
                  className="icon"
                  aria-label="搜索聊天记录"
                  onClick={() => {
                    setFind(!finding);
                    search('');
                  }}
                >
                  <Search size={22} />
                </button>
                <button
                  className="icon"
                  aria-label="会话设置"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMenu(menu ? 0 : target);
                  }}
                >
                  <Menu size={21} />
                </button>
                {menu === target && options(target)}
              </div>
              {finding && (
                <input
                  autoFocus
                  className="meta"
                  value={find}
                  maxLength={1000}
                  placeholder="搜索聊天记录"
                  onChange={(e) => search(e.target.value)}
                />
              )}
              <div className="scroll grow log" ref={box}>
                {messages
                  .filter((m) => match(m.text, find))
                  .map((m, i) => (
                    <div key={i}>
                      {(!i || m.time - (messages[i - 1]?.time || 0) > 180000) && (
                        <p className="tiny center">{chatTime(m.time, true)}</p>
                      )}
                      <div className={'row message start ' + (m.from === db.me ? 'mine' : '')}>
                        <img className="avatar" src={person(m.from).avatar} alt="" />
                        <div
                          className="bubble copy"
                          data-recent={
                            m.from === db.me && i === messages.length - 1 && sent?.target === target
                          }
                        >
                          {m.text}
                          {m.media?.map((media) => (
                            <button key={media.src} className="photo" onClick={() => view([media])}>
                              <Asset media={media} />
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                {pending && (
                  <div className="row message start mine pendingBubble">
                    <img className="avatar" src={person(db.me).avatar} alt="" />
                    <div className="bubble copy" data-error={error}>
                      {pending.q}
                      {pending.media?.map((m) => (
                        <button key={m.src} className="photo" onClick={() => view([m])}>
                          <Asset media={m} />
                        </button>
                      ))}
                      <small role="status">
                        <Mark phase={error ? 'error' : 'busy'} />
                        {pending.error || '发送中'}
                        {error && (
                          <>
                            <button onClick={() => send(undefined, true)}>重试</button>
                            <button onClick={discard}>移除</button>
                          </>
                        )}
                      </small>
                    </div>
                  </div>
                )}
                {!pending && !messages.some((m) => match(m.text, find)) && (
                  <div className="empty">{find ? '没有找到聊天记录' : '开始聊天吧'}</div>
                )}
              </div>
              <div className="composer stack" data-failed={!!(error && pending)}>
                <textarea
                  maxLength={1000}
                  aria-label="输入私信"
                  placeholder={
                    matchMedia('(max-width:760px)').matches ? '发消息…' : '输入消息，Ctrl / ⌘ + Enter 发送'
                  }
                  rows={1}
                  value={text}
                  readOnly={attaching}
                  onChange={(e) => {
                    unsent.current[target] = e.target.value;
                    edit(e.target.value);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      send();
                    }
                  }}
                />
                <div className="between">
                  <label
                    tabIndex={0}
                    role="button"
                    aria-label="发送图片"
                    onKeyDown={openPicker}
                    inert={!!pending || attaching}
                  >
                    {attaching ? <Mark phase="busy" /> : <ImagePlus />}
                    <input
                      hidden
                      type="file"
                      accept="image/*"
                      onChange={async (e) => {
                        try {
                          waitForPhoto(true);
                          const files = e.target.files;
                          const chosen = await upload(files, 1);
                          e.target.value = '';
                          if (chosen.length && target === current.current) void send(chosen);
                          else if (chosen.length) toast('已切换会话，图片未发送');
                        } catch (e) {
                          toast(String(e));
                        } finally {
                          waitForPhoto(false);
                        }
                      }}
                    />
                  </label>
                  {sent?.target === target && (
                    <small className="sendStatus" role="status">
                      <Mark phase="done" />
                      已发送
                    </small>
                  )}
                  <button
                    className="primary"
                    disabled={attaching || !!pending || !text.trim()}
                    onClick={() => send()}
                  >
                    发送
                  </button>
                </div>
              </div>
            </section>
          )}
        </div>
      ) : tab === 4 ? (
        db.announcements.map((n, i) => (
          <div className="line" key={i}>
            <img className="avatar large" src="/brand/logo.png" alt="" />
            <p className="copy">{n}</p>
          </div>
        ))
      ) : tab === 3 ? (
        db.fans.map((k) => (
          <div key={k} className="line">
            <User id={k} info="关注了你" action />
            {(live ? person(k).canMessage : db.privacy.允许私信 !== '禁止私信') && (
              <button className="outline" onClick={() => go('/notification/' + k)}>
                私信
              </button>
            )}
          </div>
        ))
      ) : live ? (
        db.events
          .filter((e) => e.kind === tab)
          .map((e) => {
            const post = db.posts.find((p) => p.id === e.post);
            return (
              <div className="line" key={e.id}>
                <button onClick={() => go('/profile/' + e.actor)}>
                  <img className="avatar large" src={person(e.actor).avatar} alt="" />
                </button>
                <button
                  className="grow left"
                  disabled={!post}
                  onClick={() => go('/post/' + e.post + (e.comment ? '?comment=' + e.comment : ''))}
                >
                  <div className="grow">
                    <div className="row">
                      <b>{nameOf(e.actor)}</b>
                      <Tags id={e.actor} />
                    </div>
                    <small>
                      {e.text} · {ago(e.time)}
                    </small>
                    <p>
                      {!post
                        ? '原内容不可用'
                        : e.comment
                          ? (post.comments.find((r) => r.id === e.comment)?.body ?? '评论已删除')
                          : post.title || post.body}
                    </p>
                  </div>
                  <span className="mini">{post?.media[0] && <Asset media={post.media[0]} />}</span>
                </button>
              </div>
            );
          })
      ) : (
        db.posts
          .filter((p) => !p.author && (tab === 1 ? p.comments.some((c) => c.author) : p.likes + p.saved > 0))
          .map((post, i) => {
            const c = post.comments.find((c) => c.author),
              uid = tab === 1 ? c?.author || 6 : 1 + (i % 9);
            return (
              <div className="line" key={post.id}>
                <button onClick={() => go('/profile/' + uid)}>
                  <img className="avatar large" src={person(uid).avatar} alt="" />
                </button>
                <button
                  className="grow left"
                  onClick={() => go('/post/' + post.id + (tab === 1 && c ? '?comment=' + c.id : ''))}
                >
                  <div className="grow">
                    <div className="row">
                      <b>{nameOf(uid)}</b>
                      <Tags id={uid} />
                    </div>
                    <small>
                      {tab === 1 ? '评论了你的帖子' : i % 2 ? '收藏了你的帖子' : '赞了你的帖子'} ·{' '}
                      {ago(post.time)}
                    </small>
                    <p>{tab === 1 ? c?.body : post.title}</p>
                  </div>
                  <span className="mini">{post.media[0] && <Asset media={post.media[0]} />}</span>
                </button>
              </div>
            );
          })
      )}
      {memo !== undefined && (
        <Modal title="添加备注" close={() => setMemo(undefined)}>
          <input maxLength={12} value={memo} onChange={(e) => setMemo(e.target.value)} />
          <button
            className="primary"
            onClick={() => {
              if (live) void commit('Remark', { id: target, text: memo });
              else
                update((d) => {
                  d.memo[target] = memo;
                });
              setMemo(undefined);
            }}
          >
            保存
          </button>
        </Modal>
      )}
      {!!preview.length && <Gallery items={preview} exit={() => view([])} />}
    </div>
  );
}
