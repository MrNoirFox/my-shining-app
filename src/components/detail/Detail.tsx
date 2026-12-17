import { useEffect, useState } from 'react';
import {
  Ellipsis,
  Flag,
  PenLine,
  Trash2,
  ChevronLeft,
  Heart,
  Star,
  Share,
  MessageCircle,
  ImagePlus,
} from 'lucide-react';
import type { Post, Reply, Media } from '@/types';
import { User, Modal, Mentions } from '@/components/shared';
import { Gallery, Asset, upload } from '@/components/media';
import {
  useDB,
  ask,
  allow,
  back,
  go,
  nameOf,
  person,
  report,
  react,
  share,
  toast,
  update,
  actions,
  dispatch,
  live,
  commit,
} from '@/store';
import { ago, switchId } from '@/utils';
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
  const liked = db.liked.includes(post.id),
    saved = db.favorites.includes(post.id),
    first = post.comments.find((c) => c.id === target)?.parent || target;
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
  function write(c?: Reply) {
    if (allow()) {
      setReply(c);
      compose(true);
    }
  }
  async function send() {
    if (live) {
      if (
        !(await commit('Comment', {
          id: post.id,
          body: (reply ? '回复 @' + person(reply.author).name + ' ' : '') + body,
          parent: reply?.parent || reply?.id,
          media,
        }))
      )
        return;
    } else
      dispatch(
        actions.comment({
          id: post.id,
          reply: {
            id: Date.now(),
            author: 0,
            body: (reply ? '回复 @' + person(reply.author).name + ' ' : '') + body,
            time: Date.now(),
            likes: 0,
            parent: reply?.parent || reply?.id,
            media,
          },
        }),
      );
    if (reply) show({ ...shown, [reply.parent || reply.id]: Infinity });
    else order('最新');
    compose(false);
    edit('');
    attach([]);
    toast('评论成功');
  }
  function change(fn: (p: Post) => void) {
    update((d) => {
      const p = d.posts.find((x) => x.id === post.id);
      if (p) fn(p);
    });
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape' && !document.querySelector('dialog[open],.fullview')) {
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
    const on = db.likedReplies.includes(c.id);
    return (
      <div key={c.id} className="row start reply">
        <button onClick={() => go('/profile/' + c.author)}>
          <img className="avatar large" src={person(c.author).avatar} alt={nameOf(c.author)} />
        </button>
        <div className="grow">
          <small>{nameOf(c.author)}</small>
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
            <button
              className={'link ' + (on ? 'accent' : '')}
              onClick={() => {
                if (!allow()) return;
                if (live) {
                  void commit('React', { kind: 'comment', id: c.id, enabled: !on });
                  return;
                }
                update((d) => {
                  switchId(d.likedReplies, c.id);
                  const r = d.posts.find((x) => x.id === post.id)?.comments.find((x) => x.id === c.id);
                  if (r) r.likes += on ? -1 : 1;
                });
              }}
            >
              <Heart size={15} fill={on ? 'currentColor' : 'none'} />
              {c.likes || '赞'}
            </button>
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
                <span className="clip">说点什么…</span>
              </button>
              <button className={liked ? 'accent' : ''} aria-label="点赞帖子" onClick={() => react(post)}>
                <Heart size={21} fill={liked ? 'currentColor' : 'none'} />
                {post.likes}
              </button>
              <button
                className={saved ? 'accent' : ''}
                aria-label="收藏帖子"
                onClick={() => react(post, false)}
              >
                <Star size={21} fill={saved ? 'currentColor' : 'none'} />
                {post.saved}
              </button>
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
        <Modal wide title={reply ? '回复评论' : '发表评论'} close={() => compose(false)}>
          <Mentions
            value={body}
            setValue={edit}
            max={300}
            placeholder={reply ? '回复 @' + nameOf(reply.author) : '写下你的评论…'}
          />
          <div className="wrap">
            {media.map((m) => (
              <button className="thumb" key={m.src} onClick={() => attach(media.filter((x) => x !== m))}>
                <Asset media={m} />
              </button>
            ))}
          </div>
          <div className="between">
            <label className="row">
              <ImagePlus />
              图片 {media.length}/6
              <input
                hidden
                type="file"
                accept="image/*"
                multiple
                onChange={async (e) => {
                  try {
                    attach([...media, ...(await upload(e.target.files, 6 - media.length))]);
                  } catch (e) {
                    toast(String(e));
                  }
                }}
              />
            </label>
            <button className="primary" disabled={!body.trim() && !media.length} onClick={send}>
              发送
            </button>
          </div>
        </Modal>
      )}
      {!!preview.length && <Gallery items={preview} exit={() => view([])} />}
    </div>
  );
}
