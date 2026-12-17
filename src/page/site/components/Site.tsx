import { useState, useEffect } from 'react';
import { ChevronDown, ArrowUpRight, Play, Images } from 'lucide-react';
import { useDB, go } from '@/store';
import { Feed } from '@/components/feed';
import { Asset, Gallery } from '@/components/media';
import './Site.css';
const sections = ['了解我们', '部门信息', '活动信息', '热门动态', '部长宣言', '关于网站'];
function jump(i: number) {
  document.getElementById('part' + i)?.scrollIntoView({ behavior: 'smooth' });
}
export default function Site() {
  const db = useDB(),
    club = db.site,
    [values, set] = useState([0, 0, 0, 0, 0, 0]),
    [playing, play] = useState(false),
    [visible, show] = useState(false);
  const head = db.departments[values[4]],
    gallery = club.video
      ? [{ src: club.video, video: true }]
      : [
          ...new Set([
            club.banner,
            ...db.departments.map((d) => d.image),
            ...db.activities.map((a) => a.image),
          ]),
        ].map((src) => ({ src }));
  useEffect(() => {
    const scroll = () => show(window.scrollY > innerHeight * 0.7);
    window.addEventListener('scroll', scroll);
    return () => window.removeEventListener('scroll', scroll);
  }, []);
  function tabs(n: number, labels: string[]) {
    return (
      <div className="strip">
        {labels.map((label, i) => (
          <button
            key={i}
            className={'tab ' + (values[n] === i ? 'current' : '')}
            onClick={() => set(values.map((v, j) => (j === n ? i : v)))}
          >
            {label}
          </button>
        ))}
      </div>
    );
  }
  return (
    <div className="viewSite">
      <nav className={visible ? 'visible' : ''}>
        <button className="desktop" aria-label="回到官网首页" onClick={() => jump(-1)}>
          <img src="/brand/rectangle-logo.png" alt="Shining!" />
        </button>
        <div className="strip">
          {sections.map((s, i) => (
            <button className="tab" key={s} onClick={() => jump(i)}>
              {s}
            </button>
          ))}
        </div>
        <button className="primary" onClick={() => go('/')}>
          进入社区
          <ArrowUpRight size={16} />
        </button>
      </nav>
      <header id="part-1" className="ready">
        <div className="backdrop">
          <Asset media={club.video ? { src: club.video, video: true } : { src: club.banner }} background />
        </div>
        <img className="wordmark" src="/brand/rectangle-logo.png" alt="Shining!" />
        <h1>{club.heading}</h1>
        <button className="watch" onClick={() => play(true)}>
          {club.video ? (
            <>
              <Play size={18} />
              播放宣传片
            </>
          ) : (
            <>
              <Images size={19} />
              社团图集
            </>
          )}
        </button>
        <button className="down" onClick={() => jump(0)}>
          了解我们
          <ChevronDown />
        </button>
      </header>
      <main>
        <section id="part0">
          <h2>{sections[0]}</h2>
          {tabs(0, ['关于晒你', '发展历程', '联系晒你'])}
          <p className="copy">{[club.intro, club.history, club.contact][values[0]]}</p>
          {!values[0] && <p>{club.about}</p>}
        </section>
        {[1, 2].map((n) => {
          const items = n === 1 ? db.departments : db.activities,
            a = items[values[n]];
          return (
            <section key={n} id={'part' + n}>
              <h2>{sections[n]}</h2>
              {a ? (
                <>
                  <div className={'feature ' + (n === 2 ? 'reverse' : '')}>
                    <div className="art">
                      <Asset media={{ src: a.image }} />
                    </div>
                    <div className="stack">
                      {'date' in a && <small>{a.date}</small>}
                      <h1>{'name' in a ? a.name : a.title}</h1>
                      <p>{'intro' in a ? a.intro : a.body}</p>
                    </div>
                  </div>
                  {tabs(
                    n,
                    items.map((d) => ('name' in d ? d.name : d.title)),
                  )}
                </>
              ) : (
                <small>暂无信息</small>
              )}
            </section>
          );
        })}
        <section id="part3">
          <div className="between">
            <h2>{sections[3]}</h2>
            <button className="link" onClick={() => go('/')}>
              全部动态
              <ArrowUpRight size={18} />
            </button>
          </div>
          <Feed posts={[...db.posts].sort((a, b) => b.likes - a.likes).slice(0, 8)} />
        </section>
        <section id="part4">
          <h2>{sections[4]}</h2>
          {head && (
            <>
              {tabs(
                4,
                db.departments.map((d) => d.leader || d.name),
              )}
              <small>
                {head.name} · {head.leader}
              </small>
              <p>{head.statement}</p>
            </>
          )}
        </section>
        <section id="part5">
          <h2>关于网站</h2>
          {tabs(5, ['赞助感谢', '网站成员'])}
          <p className="copy">{values[5] ? club.staff : club.sponsors}</p>
        </section>
        <footer className="between">
          <img src="/brand/rectangle-logo.png" alt="Shining!" />
          <button className="link" onClick={() => jump(-1)}>
            返回顶部 ↑
          </button>
        </footer>
      </main>
      {playing && <Gallery items={gallery} exit={() => play(false)} />}
    </div>
  );
}
