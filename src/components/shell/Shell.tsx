import { useState, useEffect, useRef, type ReactNode } from 'react';
import {
  House,
  Search,
  MessageCircle,
  SquarePen,
  ShieldCheck,
  Menu,
  X,
  ChevronRight,
  ArrowUp,
  UserRound,
} from 'lucide-react';
import { useDB, useUI, ui, go, admin, person, allow, login, ask, nameOf, update } from '@/store';
import { match } from '@/utils';
import './Shell.css';
const tabs = [
  ['home', '首页', House],
  ['notification', '消息', MessageCircle],
  ['release', '发布', SquarePen],
  ['management', '管理', ShieldCheck],
  ['profile', '我', UserRound],
] as const;
export default function Shell({ section, children }: { section: string; children: ReactNode }) {
  const db = useDB(),
    s = useUI(),
    [focused, focus] = useState(false),
    [up, show] = useState(false),
    search = useRef<HTMLInputElement>(null);
  const chat = section === 'notification' && (!s.section || s.section === '我的消息'),
    local = chat || section === 'profile';
  const unread =
    (db.settings.收到私信 ? db.unread.filter((k) => !db.muted.includes(k)).length : 0) +
    db.alerts.reduce(
      (sum, n, i) => sum + (db.settings[['评论和 @', '赞和收藏', '新增关注', '晒你通知'][i]] ? n : 0),
      0,
    );
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        search.current?.focus();
      }
      if (e.key === 'Escape') {
        ui({ menu: false });
        search.current?.blur();
      }
    }
    const out = (e: MouseEvent) => {
      if (!(e.target as Element).closest('.more')) ui({ menu: false });
    };
    const scroll = () => show(window.scrollY > 450);
    window.addEventListener('keydown', key);
    window.addEventListener('click', out);
    window.addEventListener('scroll', scroll);
    return () => {
      window.removeEventListener('keydown', key);
      window.removeEventListener('click', out);
      window.removeEventListener('scroll', scroll);
    };
  }, []);
  function submit() {
    if (!local && section !== 'home') {
      go('/');
      ui({ query: s.query, category: '综合' });
    }
    search.current?.blur();
    focus(false);
  }
  function menu(label: string) {
    ui({ menu: false });
    if (label === '下载客户端' || allow()) ui({ modal: label });
  }
  return (
    <div className="viewShell">
      <header>
        <div className="frame">
          <button className="brand desktop" aria-label="晒你首页" onClick={() => go('/')}>
            <img src="/brand/rectangle-logo.png" alt="Shining!" />
          </button>
          <div className="search rel row">
            <Search size={17} aria-hidden />
            <input
              ref={search}
              maxLength={1000}
              className="grow"
              aria-label="搜索"
              placeholder={
                chat
                  ? '搜索联系人/聊天记录'
                  : section === 'profile'
                    ? '搜索我的帖子/收藏/赞'
                    : '搜索 Shining!'
              }
              value={s.query}
              onChange={(e) => ui({ query: e.target.value })}
              onFocus={() => focus(true)}
              onBlur={() => focus(false)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) submit();
              }}
            />
            {s.query && (
              <button
                aria-label="清空搜索"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => ui({ query: '' })}
              >
                <X size={18} />
              </button>
            )}
            {focused && s.query.trim() && !local && (
              <div className="popup results" onMouseDown={(e) => e.preventDefault()}>
                {db.people
                  .filter((p) => match(p.name + p.qq + nameOf(p.id), s.query))
                  .slice(0, 3)
                  .map((p) => (
                    <button
                      className="menu-item"
                      key={p.id}
                      onClick={() => {
                        go('/profile/' + p.id);
                        search.current?.blur();
                      }}
                    >
                      <img className="avatar" src={p.avatar} alt="" />
                      {nameOf(p.id)}
                    </button>
                  ))}
                {db.posts
                  .filter((p) => match(p.title + p.body, s.query))
                  .slice(0, 4)
                  .map((p) => (
                    <button
                      className="menu-item"
                      key={p.id}
                      onClick={() => {
                        go('/post/' + p.id);
                        search.current?.blur();
                      }}
                    >
                      <span className="clip">{p.title || p.body}</span>
                    </button>
                  ))}
                <button className="menu-item accent" onClick={submit}>
                  搜索全部结果
                </button>
              </div>
            )}
          </div>
          <a className="desktop muted link" href="/site" target="_blank">
            晒你官网
          </a>
          <button className="icon mobile more" aria-label="更多" onClick={() => ui({ menu: !s.menu })}>
            <Menu />
          </button>
        </div>
      </header>
      <div className="frame layout">
        <nav>
          {tabs
            .filter(([key]) => key !== 'management' || admin())
            .map(([key, label, Icon]) => (
              <button
                key={key}
                aria-label={key === 'profile' && !db.logged ? '登录' : label}
                className={
                  (key === section ? 'active ' : '') + (key === 'profile' && !db.logged ? 'login' : '')
                }
                onClick={() => go(key === 'home' ? '/' : '/' + key)}
              >
                {key === 'profile' && db.logged ? (
                  <img className="avatar" src={person(db.me).avatar} alt="" />
                ) : (
                  <Icon size={23} />
                )}
                {key === 'profile' && !db.logged ? '登录' : label}
                {key === 'notification' && db.logged && unread > 0 ? (
                  <span key={unread} className="badge">
                    {unread > 99 ? '99+' : unread}
                  </span>
                ) : key === 'management' &&
                  ((db.settings.举报受理 && db.reports.some((r) => r.status === '待处理')) ||
                    (db.settings.身份认证 && db.applications.some((a) => a.status === '待处理'))) ? (
                  <i className="dot" />
                ) : null}
              </button>
            ))}
          <button className="more desktop" onClick={() => ui({ menu: !s.menu })}>
            <Menu size={23} />
            更多
          </button>
        </nav>
        {s.menu && (
          <div className="more popup stack">
            <a className="menu-item mobile" href="/site" target="_blank">
              晒你官网
            </a>
            {['隐私设置', '通知设置', '存储空间'].map((label) => (
              <button key={label} className="menu-item" onClick={() => menu(label)}>
                {label}
                <ChevronRight size={15} />
              </button>
            ))}
            <button
              className="menu-item"
              onClick={() =>
                update((d) => {
                  d.dark = !d.dark;
                })
              }
            >
              {db.dark ? '浅色模式' : '深色模式'}
            </button>
            <button className="menu-item" onClick={() => menu('下载客户端')}>
              下载移动客户端
              <ChevronRight size={15} />
            </button>
            {db.logged && (
              <button
                className="menu-item accent"
                onClick={() => {
                  ui({ menu: false });
                  ask('确定退出登录？', () => {
                    login('游客');
                    go('/');
                  });
                }}
              >
                退出登录
              </button>
            )}
          </div>
        )}
        <main>{children}</main>
      </div>
      {up && (
        <button
          className="icon up"
          aria-label="返回顶部"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        >
          <ArrowUp />
        </button>
      )}
    </div>
  );
}
