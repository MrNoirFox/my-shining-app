import { Mark } from '@/components/feedback';
import { CloudOff, SearchX, RefreshCw } from 'lucide-react';
import { rpc } from '@/api/client';
import { useState, useEffect, useRef } from 'react';
import { ChevronDown } from 'lucide-react';
import { useDB, useUI, ui, preferences, live, commit, allow, person, nameOf } from '@/store';
import { fixed } from '@/constants';
import { date, match } from '@/utils';
import { Feed } from '@/components/feed';
import { User } from '@/components/shared';
import './Home.css';
export default function Home() {
  const db = useDB(),
    { category, query, refresh } = useUI(),
    [filter, toggle] = useState(false),
    [sort, order] = useState('推荐'),
    [start, from] = useState(''),
    [finish, to] = useState(''),
    [author, choose] = useState(-1),
    drag = useRef(''),
    touch = useRef([0, 0]);
  const users = category === '用户',
    following = category === '关注',
    all = [...fixed, ...db.zones],
    tabs = [...db.order.filter((x) => all.includes(x)), ...all.filter((x) => !db.order.includes(x))];
  const signature = JSON.stringify([category, query, sort, start, finish, author]);
  const [fetched, received] = useState(''),
    [fetching, busy] = useState(false),
    [failed, fail] = useState(false);
  const lastRefresh = useRef(refresh),
    lastSig = useRef('');
  const changing = live && !users && signature !== fetched;
  const [ids, setIds] = useState<number[]>([]);
  useEffect(() => {
    if (!live || users) {
      fail(false);
      busy(false);
      return;
    }
    if (lastSig.current !== signature || refresh !== lastRefresh.current) busy(true);
    lastRefresh.current = refresh;
    lastSig.current = signature;
    fail(false);
    const controller = new AbortController();
    const timer = setTimeout(
      async () => {
        try {
          const request = {
            keyword: query,
            zone: category,
            sort,
            author: following && author > 0 ? author : 0,
            start: start ? Date.parse(start + 'T00:00:00') : 0,
            end: finish ? Date.parse(finish + 'T00:00:00') + 86400000 : 0,
            limit: 100,
          };
          const result = new Set<number>();
          let cursor: string | undefined;
          do {
            const page: { ids: number[]; cursor?: string } = await rpc(
              'Feed',
              { ...request, cursor },
              controller.signal,
            );
            page.ids.forEach((id) => result.add(id));
            cursor = page.cursor;
          } while (cursor);
          if (!controller.signal.aborted) {
            setIds([...result]);
            received(signature);
            busy(false);
          }
        } catch {
          if (!controller.signal.aborted) {
            fail(true);
            busy(false);
          }
        }
      },
      query ? 150 : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [db.posts, category, sort, query, start, finish, author, refresh]);
  const byId = new Map(db.posts.map((p) => [p.id, p]));
  const posts = live
    ? ids.flatMap((id) => byId.get(id) ?? [])
    : db.posts
        .filter(
          (p) =>
            (category === '综合' ||
              (following
                ? db.following.includes(p.author) && (author < 0 || author === p.author)
                : p.zone === category)) &&
            match(p.title + p.body + nameOf(p.author) + p.zone, query) &&
            (!start || date(p.time) >= start) &&
            (!finish || date(p.time) <= finish),
        )
        .sort((a, b) =>
          sort === '最热' ? b.likes - a.likes : sort === '最早' ? a.time - b.time : b.time - a.time,
        );
  const people = db.people
    .filter((p) => match(p.name + nameOf(p.id) + p.qq, query))
    .sort((a, b) =>
      sort === '推荐'
        ? 0
        : (sort.includes('粉丝') ? a.followers - b.followers : a.score - b.score) *
          (sort.startsWith('最多') ? -1 : 1),
    );
  useEffect(() => {
    if (!all.includes(category)) ui({ category: '综合' });
  }, [category, db.zones]);

  useEffect(() => {
    const out = (e: MouseEvent) => {
      if (!(e.target as Element).closest('.filter')) toggle(false);
    };
    window.addEventListener('click', out);
    return () => window.removeEventListener('click', out);
  }, []);
  function reset() {
    order('推荐');
    from('');
    to('');
    choose(-1);
  }
  function select(tab: string) {
    if (!tab || (fixed.slice(1).includes(tab) && !allow())) return;
    if (tab === category && !scrollY) ui({ refresh: refresh + 1 });
    else if (tab !== category) {
      reset();
      ui({ category: tab, query: '' });
    }
    if (tab === '关注' && live) void commit('Read', { id: 5 });
    else if (tab === '关注')
      preferences((d) => {
        d.updates = [];
      });
    toggle(false);
    window.scrollTo(0, 0);
  }
  return (
    <div className="viewHome" data-refreshing={!changing && fetching}>
      <div className="categories between">
        <div className="strip grow" onWheel={(e) => (e.currentTarget.scrollLeft += e.deltaY)}>
          {tabs.map((tab) => (
            <button
              key={tab}
              aria-pressed={category === tab}
              className={'tab ' + (category === tab ? 'current' : '')}
              draggable
              onDragStart={() => (drag.current = tab)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (!drag.current || !allow()) return;
                const next = tabs.filter((x) => x !== drag.current);
                next.splice(tabs.indexOf(tab), 0, drag.current);
                preferences((d) => {
                  d.order = next;
                });
                drag.current = '';
              }}
              onClick={(e) => {
                select(tab);
                {
                  const t = e.currentTarget,
                    s = t.parentElement!,
                    r = t.getBoundingClientRect(),
                    p = s.getBoundingClientRect();
                  if (r.right > p.right) s.scrollLeft += r.right - p.right;
                  if (r.left < p.left) s.scrollLeft -= p.left - r.left;
                }
              }}
            >
              {tab}
              {tab === '关注' && db.logged && db.settings.关注者发布动态 && db.updates.length > 0 && (
                <i className="dot" />
              )}
            </button>
          ))}
        </div>
        <div className="filter rel">
          <button
            className={'tab ' + (filter || sort !== '推荐' || start || finish ? 'accent' : '')}
            aria-label="筛选"
            disabled={following}
            onClick={() => toggle(!filter)}
          >
            {sort !== '推荐' ? sort : '筛选'}
            {start || finish ? ' · 日期' : ''}
            <ChevronDown size={18} />
          </button>
          {filter && (
            <div className="popup stack">
              <b>排序依据</b>
              <div className="wrap">
                {(users
                  ? ['推荐', '最多粉丝', '最少粉丝', '最多获赞和收藏', '最少获赞和收藏']
                  : ['推荐', '最新', '最热', '最早']
                ).map((n) => (
                  <button
                    key={n}
                    className={'pill meta ' + (sort === n ? 'accent' : '')}
                    onClick={() => order(n)}
                  >
                    {n}
                  </button>
                ))}
              </div>
              {!users && (
                <>
                  <b>发布时间</b>
                  <div className="row">
                    <input
                      type="date"
                      aria-label="起始日期"
                      value={start}
                      max={finish}
                      onChange={(e) => from(e.target.value)}
                    />
                    至
                    <input
                      type="date"
                      aria-label="结束日期"
                      value={finish}
                      min={start}
                      onChange={(e) => to(e.target.value)}
                    />
                  </div>
                </>
              )}
              <div className="between">
                <button onClick={reset}>重置</button>
                <button className="accent" onClick={() => toggle(false)}>
                  完成
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
      {!failed && (
        <div className="resultHint" role="status" aria-live="polite">
          <span>
            {users ? (
              people.length + ' 位用户'
            ) : fetching || changing ? (
              <>
                <Mark phase="busy" />
                {changing ? '正在查找作品' : '正在刷新'}
              </>
            ) : (
              posts.length + ' 篇作品'
            )}
          </span>
          {(query || start || finish || sort !== '推荐') && (
            <b className="clip">
              {[
                query ? '“' + query + '”' : '',
                sort === '推荐' ? '' : sort,
                start || finish ? (start || '不限') + ' 至 ' + (finish || '不限') : '',
              ]
                .filter(Boolean)
                .join(' · ')}
            </b>
          )}
          {query || start || finish || sort !== '推荐' ? (
            <button
              onClick={() => {
                reset();
                ui({ query: '' });
              }}
            >
              清除条件 ×
            </button>
          ) : null}
        </div>
      )}
      {following && (
        <div className="strip authors">
          {[-1, ...db.following].map((id) => (
            <button key={id} className={'tab ' + (author === id ? 'current' : '')} onClick={() => choose(id)}>
              {id < 0 ? (
                '全部'
              ) : (
                <>
                  <img className="avatar" src={person(id).avatar} alt="" />
                  {nameOf(id)}
                </>
              )}
            </button>
          ))}
        </div>
      )}
      {failed && !users && (
        <div className={'connectionPanel ' + (!changing ? 'cached' : '')} role="alert">
          <span className="stateIcon">
            <CloudOff size={24} />
          </span>
          <div>
            <b>{changing ? '作品暂时加载失败' : '刷新失败'}</b>
            <small>{changing ? '请检查网络连接后再试' : '仍在显示上次加载的作品'}</small>
          </div>
          <button onClick={() => ui({ refresh: refresh + 1 })}>
            <RefreshCw size={15} />
            重新加载
          </button>
        </div>
      )}
      {!failed && !changing && !(users ? people : posts).length ? (
        <div className="nothingFound empty">
          <span className="stateIcon">
            <SearchX size={28} />
          </span>
          <b>{users ? '没有找到相关用户' : '没有找到相关内容'}</b>
          <small>
            {query
              ? '换个关键词，或试试其他分区'
              : following
                ? '关注喜欢的作者后，在这里看新作品'
                : '试试其他分区或调整筛选条件'}
          </small>
          <button
            className="outline"
            onClick={() => {
              reset();
              ui({ query: '', category: '综合' });
            }}
          >
            查看全部作品
          </button>
        </div>
      ) : users ? (
        people.length ? (
          people.map((p) => (
            <div className="userRow row" key={p.id}>
              <User id={p.id} stats action />
            </div>
          ))
        ) : (
          <p className="empty">没有找到相关用户</p>
        )
      ) : changing ? (
        !failed && <Feed posts={[]} loading />
      ) : (
        <div
          onTouchStart={(e) => (touch.current = [e.touches[0].clientX, e.touches[0].clientY])}
          onTouchEnd={(e) => {
            const dx = e.changedTouches[0].clientX - touch.current[0],
              dy = e.changedTouches[0].clientY - touch.current[1];
            if (Math.abs(dx) > 80 && Math.abs(dy) < 50)
              select(tabs[tabs.indexOf(category) + (dx > 0 ? -1 : 1)]);
            else if (dy > 110 && !scrollY) ui({ refresh: refresh + 1 });
          }}
        >
          <div className="feedArrival" key={signature}>
            <Feed posts={posts} />
          </div>
        </div>
      )}
    </div>
  );
}
