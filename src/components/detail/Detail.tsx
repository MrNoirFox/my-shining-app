import { Toggle, Mark } from '@/components/feedback';
import { useRef } from 'react';
import { AlertCircle, X, Check, Send } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Ellipsis, Flag, PenLine, Trash2, ChevronLeft, Share, MessageCircle, ImagePlus } from 'lucide-react';
import type { Post, Reply, Media } from '@/types';
import { User, Modal, Mentions } from '@/components/shared';
import { Gallery, Asset, upload, openPicker } from '@/components/media';
import {
  useDB,
  ask,
  allow,
  back,
  go,
  nameOf,
  person,
  report,
  submission,
  share,
  toast,
  update,
  actions,
  dispatch,
  live,
  commit,
} from '@/store';
import { ago } from '@/utils';
import './Detail.css';
export default function Detail({ post, target }: { post: Post; target: number }) {
  const db = useDB(),
    [menu, open] = useState(false),
    [sort, order] = useState('最热'),
    [expanded, toggle] = useState(false),
    [writing, compose] = useState(false),
    [body, edit] = useState(''),
    [reply, setReply] = useState<Reply>(),
    [media, attach] = useState<Media[]>([]),
    [preview, view] = useState<Media[]>([]),
    [shown, show] = useState<Record<number, number>>({});
  const first = post.comments.find((c) => c.id === target)?.parent || target;
  const roots = post.comments
    .filter((c) => !c.parent)
    .sort((a, b) =>
      a.id === first
        ? -1
        : b.id === first
          ? 1
          : sort === '最热'
            ? b.likes - a.likes
            : sort === '最新'
              ? b.time - a.time
              : a.time - b.time,
    );
  const drafts = useRef(
    new Map<number, { body: string; media: Media[]; failed: boolean; message: string }>(),
  );
  const [failed, setFailed] = useState(false),
    [adding, setAdding] = useState(false),
    [mediaError, setMediaError] = useState('');
  const origin = useRef<HTMLElement | null>(null);
  function dismissEditor() {
    if (sending || adding) return;
    drafts.current.set(reply?.id || 0, { body, media, failed, message: mediaError });
    compose(false);
    requestAnimationFrame(() => origin.current?.focus({ preventScroll: true }));
  }
  function write(c?: Reply) {
    if (allow()) {
      origin.current = document.activeElement as HTMLElement;
      const cached = drafts.current.get(c?.id || 0);
      edit(cached?.body || '');
      attach(cached?.media || []);
      setFailed(!!cached?.failed);
      setMediaError(cached?.message || '');
      setReply(c);
      compose(true);
    }
  }
  const [sending, setSending] = useState(false);
  const submissions = useRef(new Map<number, ReturnType<typeof submission>>());
  const [fresh, spot] = useState(0);
  useEffect(() => {
    if (!fresh) return;
    const timeout = setTimeout(() => spot(0), 3400);
    return () => clearTimeout(timeout);
  }, [fresh]);
  async function send() {
    if (sending || adding || (!body.trim() && !media.length)) return;
    setFailed(false);
    setMediaError('');
    const entry = {
      body: (reply ? '回复 @' + person(reply.author).name + ' ' : '') + body,
      parent: reply?.parent || reply?.id,
      media,
    };
    let commentId: number | undefined;
    if (live) {
      setSending(true);
      const key = reply?.id || 0;
      const submitComment = submissions.current.get(key) ?? submission();
      submissions.current.set(key, submitComment);
      const result = await submitComment('Comment', { id: post.id, ...entry });
      setSending(false);
      if (!result.ok) {
        setFailed(true);
        setMediaError(result.uncertain ? '连接中断，发送结果待确认。可重试同一条评论。' : result.error);
        return;
      }
      submissions.current.delete(key);
      commentId = result.id;
    } else {
      commentId = Date.now();
      dispatch(
        actions.comment({
          id: post.id,
          reply: { ...entry, id: commentId, author: db.me, time: Date.now(), likes: 0 },
        }),
      );
    }
    if (reply) show({ ...shown, [reply.parent || reply.id]: Infinity });
    else order('最新');
    drafts.current.delete(reply?.id || 0);
    compose(false);
    edit('');
    attach([]);
    if (!commentId) toast('评论已提交，请查看最新内容');
    else {
      spot(commentId);
      setTimeout(() => {
        origin.current?.focus({ preventScroll: true });
        document
          .querySelector('.newReply')
          ?.scrollIntoView({
            block: 'nearest',
            behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
          });
      }, 50);
    }
  }
  function change(fn: (p: Post) => void) {
    update((d) => {
      const p = d.posts.find((x) => x.id === post.id);
      if (p) fn(p);
    });
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape' && !document.querySelector('dialog[open],.fullview,.viewer')) {
        if (menu) open(false);
        else back();
      }
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [menu]);
  function rich(text: string) {
    return text.split(/(@[^@\s]+)/g).map((part, i) => {
      const p = db.people.find((p) => '@' + p.name === part);
      return p ? (
        <button key={i} className="mention" onClick={() => go('/profile/' + p.id)}>
          {part}
        </button>
      ) : (
        part
      );
    });
  }
  function comment(c: Reply) {
    return (
      <div
        key={c.id}
        className={'row start reply ' + (fresh && c.author === db.me && c.id === fresh ? 'newReply' : '')}
      >
        <button onClick={() => go('/profile/' + c.author)}>
          <img className="avatar large" src={person(c.author).avatar} alt={nameOf(c.author)} />
        </button>
        <div className="grow">
          <small>{nameOf(c.author)}</small>
          {!!fresh && c.id === fresh && c.author === db.me && (
            <span className="sentFlag" role="status">
              <Check size={13} />
              已发送
            </span>
          )}
          <p className="copy">{rich(c.body)}</p>
          <div className="wrap">
            {c.media?.map((m) => (
              <button key={m.src} className="thumb" onClick={() => view([m])}>
                <Asset media={m} />
              </button>
            ))}
          </div>
          <div className="row meta">
            <span>{ago(c.time)}</span>
            <Toggle kind="comment" id={c.id} n={c.likes} />
            <button className="link" onClick={() => write(c)}>
              <MessageCircle size={15} />
              回复
            </button>
          </div>
        </div>
        <button
          className="smallAction"
          onClick={() =>
            c.author !== db.me || !db.logged
              ? report('评论', c.id, post.id)
              : ask('确定删除这条评论？', () =>
                  live
                    ? void commit('Delete', { kind: 'comment', id: c.id })
                    : change((p) => {
                        p.comments = p.comments.filter((x) => x.id !== c.id && x.parent !== c.id);
                      }),
                )
          }
          aria-label={c.author !== db.me || !db.logged ? '举报评论' : '删除评论'}
        >
          <Ellipsis size={17} />
        </button>
      </div>
    );
  }
  const has = !!(post.media.length || post.cover);
  return (
    <div
      className="viewDetail"
      onClick={(e) => {
        if (!(e.target as Element).closest('.postOptions')) open(false);
      }}
    >
      <div className="overlay">
        <section className={has ? '' : 'plain'}>
          <button className="icon dismiss" aria-label="关闭详情" onClick={back}>
            <ChevronLeft />
          </button>
          {has && (
            <div className="stage" style={{ aspectRatio: post.ratio }}>
              <Gallery items={post.media.length ? post.media : [{ src: post.cover }]} />
            </div>
          )}
          <div className="side">
            <div className="row head">
              <User id={post.author} info="" action />
            </div>
            <div className="scroll content stack">
              <h1>{post.title}</h1>
              <p className="copy">{rich(expanded ? post.body : post.body.slice(0, 1000))}</p>
              {post.body.length > 1000 && (
                <button className="mention left" onClick={() => toggle(!expanded)}>
                  {expanded ? '收起内容' : '查看全文'}
                </button>
              )}
              <div className="row meta">
                <span>{ago(post.time)}</span>
                <span className="grow">#{post.zone}</span>
                <div className="rel postOptions">
                  <button
                    className="center"
                    aria-label="帖子操作"
                    aria-expanded={menu}
                    onClick={() => open(!menu)}
                  >
                    <Ellipsis size={20} />
                  </button>
                  {menu && (
                    <div className="popup" onClick={() => open(false)}>
                      {post.author === db.me && db.logged ? (
                        <>
                          <button className="menu-item" onClick={() => go('/release/' + post.id)}>
                            <PenLine size={16} />
                            编辑
                          </button>
                          <button
                            className="menu-item accent"
                            onClick={() =>
                              ask('确定删除这篇帖子？', async () => {
                                if (live) {
                                  if (!(await commit('Delete', { kind: 'post', id: post.id }))) return;
                                } else
                                  update((d) => {
                                    d.posts = d.posts.filter((p) => p.id !== post.id);
                                  });
                                back();
                              })
                            }
                          >
                            <Trash2 size={16} />
                            删除
                          </button>
                        </>
                      ) : (
                        <button className="menu-item" onClick={() => report('帖子', post.id)}>
                          <Flag size={16} />
                          举报
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
              <div className="line between">
                <small>共 {post.comments.length} 条评论</small>
                <select aria-label="评论排序" value={sort} onChange={(e) => order(e.target.value)}>
                  <option>最热</option>
                  <option>最新</option>
                  <option>最早</option>
                </select>
              </div>
              {roots.map((c) => {
                const sub = post.comments.filter((x) => x.parent === c.id),
                  n = shown[c.id] || 1;
                return (
                  <div key={c.id}>
                    <div className={c.id === first ? 'highlight' : ''}>{comment(c)}</div>
                    <div className="replies">
                      {sub.slice(0, n).map(comment)}
                      {sub.length > n && (
                        <button className="meta" onClick={() => show({ ...shown, [c.id]: n + 5 })}>
                          展示更多回复
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
              {!roots.length && <small>还没有评论，来说点什么吧</small>}
            </div>
            <div className="row actions">
              <button className="pill grow left muted" onClick={() => write()} aria-label="说点什么">
                <img className="avatar" src={person(db.me).avatar} alt="" />
                <span className="clip">
                  {drafts.current.get(0)?.body || drafts.current.get(0)?.media.length
                    ? '继续编辑评论…'
                    : '说点什么…'}
                </span>
              </button>
              <Toggle kind="like" id={post.id} where="点赞帖子" n={post.likes} />
              <Toggle kind="favorite" id={post.id} where="收藏帖子" n={post.saved} />
              <button aria-label="评论" onClick={() => write()}>
                <MessageCircle size={20} />
                {post.comments.length}
              </button>
              <button aria-label="分享帖子" onClick={() => share(post.title, '/post/' + post.id)}>
                <Share size={20} />
              </button>
            </div>
          </div>
        </section>
      </div>
      {writing && (
        <Modal wide title={reply ? '回复评论' : '发表评论'} close={dismissEditor}>
          <div
            className="commentComposer"
            data-pending={sending || adding}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send();
              }
            }}
          >
            <div className="replyContext">
              <img className="avatar" src={person(reply?.author ?? post.author).avatar} alt="" />
              <b>{nameOf(reply?.author ?? post.author)}</b>
              <span className="clip">{reply?.body || post.title || post.body}</span>
            </div>
            <div className="commentBody" inert={sending}>
              <Mentions
                value={body}
                setValue={(v) => {
                  edit(v);
                  if (failed) setMediaError('');
                  setFailed(false);
                }}
                max={300}
                placeholder={reply ? '回复 @' + nameOf(reply.author) + '…' : '写下你的评论…'}
              />
              {!!media.length && (
                <div className="attached" inert={adding}>
                  {media.map((m, i) => (
                    <button
                      aria-label={'移除图片 ' + (i + 1)}
                      key={m.src}
                      onClick={() => attach(media.filter((x) => x !== m))}
                    >
                      <Asset media={m} />
                      <X size={15} />
                    </button>
                  ))}
                </div>
              )}
              <label
                className="pickPhoto"
                tabIndex={adding || media.length >= 6 ? -1 : 0}
                role="button"
                onKeyDown={openPicker}
                aria-disabled={adding || media.length >= 6}
              >
                <ImagePlus size={18} />
                {adding ? '处理中…' : '图片 ' + media.length + '/6'}
                <input
                  hidden
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={adding || media.length >= 6}
                  onChange={async (e) => {
                    const input = e.currentTarget;
                    setAdding(true);
                    setMediaError('');
                    try {
                      attach([...media, ...(await upload(input.files, 6 - media.length))]);
                    } catch (e) {
                      setMediaError((e as Error).message);
                    } finally {
                      setAdding(false);
                      input.value = '';
                    }
                  }}
                />
              </label>
            </div>
            {(failed || mediaError) && (
              <div className="inlineIssue" role="alert">
                <AlertCircle size={17} />
                {mediaError || '评论未发出，内容已保留。'}
              </div>
            )}
            <div className="commentFoot">
              <small>
                {sending ? (
                  '正在发送评论…'
                ) : adding ? (
                  '正在添加图片…'
                ) : failed ? (
                  '可以修改后再发'
                ) : (
                  <span className="desktop">Ctrl / ⌘ + Enter 发送</span>
                )}
              </small>
              <button
                className="primary"
                disabled={sending || adding || (!body.trim() && !media.length)}
                onClick={send}
              >
                {sending ? (
                  <>
                    <Mark phase="busy" />
                    发送中
                  </>
                ) : (
                  <>
                    <Send size={16} />
                    {failed ? '重新发送' : '发送'}
                  </>
                )}
              </button>
            </div>
          </div>
        </Modal>
      )}
      {!!preview.length && <Gallery items={preview} exit={() => view([])} />}
    </div>
  );
}
