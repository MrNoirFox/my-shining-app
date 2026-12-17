import { Camera, LoaderCircle } from 'lucide-react';
import { useState, useEffect } from 'react';
import {
  Share2,
  Ellipsis,
  ArrowLeft,
  Plus,
  X,
  LockKeyhole,
  PenLine,
  Flag,
  BadgeCheck,
  Link,
  Users,
} from 'lucide-react';
import {
  useDB,
  useUI,
  ui,
  person,
  go,
  back,
  share,
  report,
  nameOf,
  ask,
  toast,
  update,
  live,
  commit,
} from '@/store';
import { Feed } from '@/components/feed';
import { Modal, User, Follow, Tags } from '@/components/shared';
import { Asset, upload, openPicker } from '@/components/media';
import { match, validUrl, count, trusted } from '@/utils';
import type { Media } from '@/types';
import './Profile.css';
export default function Profile({ id }: { id: number }) {
  const db = useDB(),
    s = useUI(),
    me = id === db.me,
    user = person(id);
  const [menu, open] = useState(false),
    [modal, setModal] = useState(''),
    [tab, choose] = useState('帖子'),
    [query, search] = useState(''),
    [text, edit] = useState(''),
    [reason, describe] = useState(''),
    [depts, select] = useState<string[]>([]),
    [links, setLinks] = useState<{ label: string; url: string }[]>([]),
    [evidence, attach] = useState<Media[]>([]),
    [error, fail] = useState('');
  const mine = db.posts.filter((p) => p.author === id),
    friends = me
      ? db.following
      : live
        ? (user.lists?.我的关注 ?? [])
        : db.people
            .slice(1)
            .filter((p) => p.id !== id && p.id % 2 === id % 2)
            .map((p) => p.id);
  const fans = me
      ? db.fans
      : live
        ? (user.lists?.我的粉丝 ?? [])
        : [
            ...db.people
              .slice(1)
              .filter((p) => p.id !== id && p.id % 2 !== id % 2)
              .map((p) => p.id),
            ...(db.following.includes(id) ? [0] : []),
          ],
    common = db.following.filter((k) => friends.includes(k));
  const posts = (
    tab === '帖子'
      ? mine
      : db.posts.filter((p) =>
          me
            ? (tab === '收藏' ? db.favorites : db.liked).includes(p.id)
            : live
              ? !!user.lists?.['我的' + tab]?.includes(p.id)
              : p.author !== id && (p.id + id) % (tab === '收藏' ? 4 : 3) === 0,
        )
  ).filter((p) => match(p.title + p.body, s.query));
  const lists = modal === '关注' ? friends : modal === '粉丝' ? fans : common,
    score = mine.reduce((a, p) => a + p.likes + p.saved, 0);
  function show(key: string) {
    open(false);
    setModal(key);
    search('');
    fail('');
    describe('');
    edit(key === '修改昵称' ? user.name : key === '修改备注' ? db.memo[id] || '' : '');
    select(user.dept.split('、').filter(Boolean));
    setLinks(user.links || []);
    attach([]);
  }
  const [addingProof, waitForProof] = useState(false);
  const [saving, waitForSave] = useState(false),
    [photoBusy, waitForPhoto] = useState(false);
  function close() {
    if (saving || addingProof) return;
    setModal('');
  }
  async function save() {
    if (saving || addingProof) return;
    fail('');
    const value = text.trim();
    if (modal === '修改昵称' && !value) return fail('昵称不能为空');
    if (modal === '编辑个人链接' && links.some((l) => !l.label.trim() || !validUrl(l.url)))
      return fail('请输入链接名称和有效的 HTTP 或 HTTPS 地址');
    if (modal === '申请身份认证') {
      if (!value || !reason.trim()) return fail('请填写认证标签和申请说明');
      const submit = async () => {
        if (live) {
          waitForSave(true);
          const ok = await commit('Apply', { description: value, reason, evidence });
          waitForSave(false);
          if (!ok) return fail('申请未提交，请重试');
        } else
          update((d) => {
            d.applications = d.applications.filter((a) => a.user !== id || a.status !== '待处理');
            d.applications.unshift({
              id: Date.now(),
              user: id,
              dept: value,
              reason,
              evidence,
              status: '待处理',
            });
          });
        close();
        toast('已提交认证申请');
      };
      if (db.applications.some((a) => a.user === id && a.status === '待处理'))
        ask('是否替换待审核的申请？', submit);
      else submit();
      return;
    }
    if (live) {
      waitForSave(true);
      const ok =
        modal === '修改备注'
          ? await commit('Remark', { id, text: value })
          : await commit('UpdateProfile', {
              name: modal === '修改昵称' ? value : user.name,
              bio: modal === '修改昵称' && reason.trim() ? reason.trim() : user.bio,
              dept: modal === '编辑部门徽章' ? depts.join('、') : user.dept,
              links: modal === '编辑个人链接' ? links : user.links,
            });
      waitForSave(false);
      if (!ok) return fail('修改未保存，请重试');
    } else
      update((d) => {
        const p = d.people[id];
        if (modal === '修改昵称') {
          p.name = value;
          p.bio = reason.trim() || p.bio;
        }
        if (modal === '修改备注') d.memo[id] = value;
        if (modal === '编辑部门徽章') p.dept = depts.join('、');
        if (modal === '编辑个人链接') p.links = links;
      });
    close();
    toast('已保存');
  }
  useEffect(() => {
    const click = (e: MouseEvent) => {
      if (!(e.target as Element).closest('.options')) open(false);
    };
    window.addEventListener('click', click);
    return () => window.removeEventListener('click', click);
  }, []);
  if (!db.people.some((p) => p.id === id)) return <p className="empty">未找到用户</p>;
  const commands = me
    ? ['分享主页', '修改昵称', '申请身份认证', '编辑部门徽章', '编辑个人链接']
    : ['分享主页', '修改备注', '举报用户'];
  return (
    <div className="viewProfile">
      {!me && (
        <button className="meta" onClick={back}>
          <ArrowLeft size={17} />
          返回
        </button>
      )}
      <section className="profile" data-me={me}>
        <button aria-label={me ? '编辑资料' : user.name} onClick={() => (me ? show('修改昵称') : undefined)}>
          <img className="portrait" src={user.avatar} alt={user.name} />
        </button>
        <div className="stack bio grow">
          <div className="row">
            <h1>{nameOf(id)}</h1>
            <Tags id={id} />
          </div>
          <small>
            QQ 号：{user.qq}
            {db.memo[id] ? ' · ' + user.name : ''}
          </small>
          <div className="wrap stats">
            <button onClick={() => show('关注')}>
              关注 <b>{friends.length}</b>
            </button>
            <button onClick={() => show('粉丝')}>
              粉丝{' '}
              <b>
                {live
                  ? user.followers
                  : me
                    ? fans.length
                    : user.followers + Number(db.following.includes(id))}
              </b>
            </button>
            <button onClick={() => show('获赞与收藏')}>
              获赞与收藏 <b>{count(score)}</b>
            </button>
          </div>
          {live && me && (
            <label
              className="meta avatarAction"
              tabIndex={0}
              role="button"
              onKeyDown={openPicker}
              title="更换头像"
            >
              {photoBusy ? <LoaderCircle className="markStatus busy" size={15} /> : <Camera size={15} />}
              <span>{photoBusy ? '更新中' : '更换头像'}</span>
              <input
                type="file"
                hidden
                accept="image/*"
                disabled={photoBusy}
                aria-label="更换头像"
                onChange={async (e) => {
                  const el = e.currentTarget;
                  waitForPhoto(true);
                  try {
                    const [image] = await upload(e.target.files, 1);
                    if (image)
                      await commit('UpdateProfile', {
                        name: user.name,
                        bio: user.bio,
                        dept: user.dept,
                        links: user.links,
                        avatar: image.src,
                      });
                  } catch (error) {
                    toast(String(error));
                  } finally {
                    waitForPhoto(false);
                    el.value = '';
                  }
                }}
              />
            </label>
          )}
          {user.links?.length ? (
            <div className="wrap">
              {user.links.map((l, i) => (
                <a
                  key={i}
                  href={l.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="outside"
                  onClick={(e) => {
                    if (!trusted(l.url)) {
                      e.preventDefault();
                      ask('即将访问外部网站，是否继续？ ' + l.url, () =>
                        window.open(l.url, '_blank', 'noopener,noreferrer'),
                      );
                    }
                  }}
                >
                  {l.label}
                </a>
              ))}
            </div>
          ) : (
            <p className="meta">{user.bio}</p>
          )}
          {!me && !!common.length && (
            <button className="left meta" onClick={() => show('共同关注')}>
              {common.slice(0, 3).map((k) => (
                <img key={k} className="avatar" src={person(k).avatar} alt={nameOf(k)} />
              ))}
              {common.length} 位共同关注
            </button>
          )}
        </div>
        <div className="row options rel">
          {!me && (
            <>
              <Follow id={id} />
              {(live ? user.canMessage : db.privacy.允许私信 !== '禁止私信') && (
                <button className="outline" onClick={() => go('/notification/' + id)}>
                  私信
                </button>
              )}
            </>
          )}
          <button className="icon" aria-label="资料操作" onClick={() => open(!menu)}>
            <Ellipsis />
          </button>
          {menu && (
            <div className="popup">
              {commands.map((key, i) => {
                const Icon = [Share2, PenLine, me ? BadgeCheck : Flag, Users, Link][i];
                return (
                  <button
                    key={key}
                    className="menu-item"
                    onClick={() => {
                      open(false);
                      if (i === 0) share(user.name, '/profile/' + id);
                      else if (key === '举报用户') report('用户', id);
                      else show(key);
                    }}
                  >
                    <Icon size={16} />
                    {key}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>
      <div className="strip tabs">
        {['帖子', '收藏', '点赞'].map((n) => (
          <button
            className={'tab ' + (tab === n ? 'current' : '')}
            key={n}
            onClick={() => {
              choose(n);
              ui({ query: '' });
            }}
          >
            {me && n !== '帖子' && db.privacy['我的' + n] !== '公开' && <LockKeyhole size={18} />}
            <span>{n}</span>
            {me && (
              <small className="tabTotal">
                {n === '帖子'
                  ? mine.length
                  : db.posts.filter((p) => (n === '收藏' ? db.favorites : db.liked).includes(p.id)).length}
              </small>
            )}
          </button>
        ))}
      </div>
      <div className="feedArrival" key={tab}>
        <Feed posts={posts} />
      </div>
      {modal && (
        <Modal title={modal} close={close} wide={['关注', '粉丝', '共同关注'].includes(modal)}>
          {['关注', '粉丝', '共同关注'].includes(modal) ? (
            <>
              <input
                value={query}
                onChange={(e) => search(e.target.value)}
                maxLength={1000}
                placeholder="搜索昵称或 QQ 号"
              />
              {lists
                .filter((k) => match(nameOf(k) + person(k).qq, query))
                .map((k) => (
                  <User key={k} id={k} action />
                ))}
            </>
          ) : modal === '获赞与收藏' ? (
            <>
              <div className="line between">
                获赞<b>{mine.reduce((a, p) => a + p.likes, 0)}</b>
              </div>
              <div className="line between">
                收藏<b>{mine.reduce((a, p) => a + p.saved, 0)}</b>
              </div>
              <div className="line between">
                浏览<b>{score * 8}</b>
              </div>
            </>
          ) : (
            <>
              {modal === '编辑部门徽章' ? (
                db.departments.map((d) => (
                  <label className="row" key={d.name}>
                    <input
                      type="checkbox"
                      checked={depts.includes(d.name)}
                      onChange={(e) =>
                        select(e.target.checked ? [...depts, d.name] : depts.filter((n) => n !== d.name))
                      }
                    />
                    {d.name}
                  </label>
                ))
              ) : modal === '编辑个人链接' ? (
                <>
                  {links.map((l, i) => (
                    <div key={i} className="stack box">
                      <div className="row">
                        <input
                          className="grow"
                          maxLength={30}
                          placeholder="链接名称"
                          value={l.label}
                          onChange={(e) =>
                            setLinks(links.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)))
                          }
                        />
                        <button
                          aria-label="删除链接"
                          onClick={() => setLinks(links.filter((_, k) => k !== i))}
                        >
                          <X size={18} />
                        </button>
                      </div>
                      <input
                        placeholder="https://"
                        maxLength={1000}
                        value={l.url}
                        onChange={(e) =>
                          setLinks(links.map((x, k) => (k === i ? { ...x, url: e.target.value } : x)))
                        }
                      />
                    </div>
                  ))}
                  <button className="outline" onClick={() => setLinks([...links, { label: '', url: '' }])}>
                    <Plus size={16} />
                    添加链接
                  </button>
                </>
              ) : (
                <>
                  <input
                    maxLength={12}
                    value={text}
                    onChange={(e) => edit(e.target.value)}
                    placeholder={modal === '申请身份认证' ? '认证标签' : me ? '昵称' : '备注'}
                  />
                  {me && (
                    <textarea
                      maxLength={200}
                      placeholder={modal === '修改昵称' ? user.bio : '申请说明'}
                      value={reason}
                      onChange={(e) => describe(e.target.value)}
                    />
                  )}
                  {modal === '申请身份认证' && (
                    <>
                      <label>
                        {addingProof ? '正在上传…' : '辅助图片'} {evidence.length}/3
                        <input
                          type="file"
                          multiple
                          disabled={addingProof || saving || evidence.length >= 3}
                          accept="image/*"
                          onChange={async (e) => {
                            const el = e.currentTarget;
                            waitForProof(true);
                            fail('');
                            try {
                              attach([...evidence, ...(await upload(e.target.files, 3 - evidence.length))]);
                            } catch (e) {
                              fail((e as Error).message);
                            } finally {
                              el.value = '';
                              waitForProof(false);
                            }
                          }}
                        />
                      </label>
                      <div className="row">
                        {evidence.map((m) => (
                          <button
                            key={m.src}
                            className="large"
                            disabled={addingProof || saving}
                            aria-label="移除辅助图片"
                            onClick={() => attach(evidence.filter((x) => x !== m))}
                          >
                            <Asset media={m} />
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </>
              )}
              {error && (
                <small className="inlineIssue" role="alert">
                  {error}
                </small>
              )}
              <div className="decide row">
                <button disabled={saving || addingProof} onClick={close}>
                  取消
                </button>
                <button className="accent" disabled={saving || addingProof} onClick={save}>
                  {saving ? '保存中…' : modal === '申请身份认证' ? '提交申请' : '保存'}
                </button>
              </div>
            </>
          )}
        </Modal>
      )}
    </div>
  );
}
