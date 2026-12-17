import { rpc } from '@/api/client';
import { useState, useEffect, useRef } from 'react';
import { ChevronDown } from 'lucide-react';
import { useDB, useUI, ui, preferences, live, commit, toast, allow, person, nameOf } from '@/store';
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
    [loading, load] = useState(false),
    drag = useRef(''),
    touch = useRef([0, 0]);
  const users = category === '用户',
    following = category === '关注',
    all = [...fixed, ...db.zones],
    tabs = [...db.order.filter((x) => all.includes(x)), ...all.filter((x) => !db.order.includes(x))];
  const [ids, setIds] = useState<number[]>([]);
  useEffect(() => {
    if (!live || users) return;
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
          if (!controller.signal.aborted) setIds([...result]);
        } catch (e) {
          if (!controller.signal.aborted) toast((e as Error).message);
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
    if (refresh) {
      load(true);
      const timer = setTimeout(() => load(false), 220);
      return () => clearTimeout(timer);
    }
  }, [refresh]);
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
    <div className="viewHome">
      <div className="categories between">
        <div className="strip grow" onWheel={(e) => (e.currentTarget.scrollLeft += e.deltaY)}>
          {tabs.map((tab) => (
            <button
              key={tab}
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
                e.currentTarget.scrollIntoView({ inline: 'nearest', block: 'nearest' });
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
            disabled={following}
            onClick={() => toggle(!filter)}
          >
            筛选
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
      {users ? (
        people.length ? (
          people.map((p) => (
            <div className="userRow row" key={p.id}>
              <User id={p.id} stats action />
            </div>
          ))
        ) : (
          <p className="empty">没有找到相关用户</p>
        )
      ) : loading ? (
        <div className="skeleton">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} />
          ))}
        </div>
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
          <Feed posts={posts} />
        </div>
      )}
    </div>
  );
}
