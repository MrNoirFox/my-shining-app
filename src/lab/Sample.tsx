import './styles/sample.css';
import { useEffect, useLayoutEffect, useState } from 'react';
import App from '@/router/App';
import { Card } from '@/components/feed/Feed';
import { Feed } from '@/components/feed';
import { Shell } from '@/components/shell';
import { Dialogs } from '@/components/dialogs';
import { Detail } from '@/components/detail';
import { User, Mentions } from '@/components/shared';
import { Gallery, Asset } from '@/components/media';
import { Home } from '@/page/home';
import { Inbox } from '@/page/notification';
import { Manage } from '@/page/management';
import Groups from '@/page/management/components/Groups';
import SiteForm from '@/page/management/components/SiteForm';
import { Profile } from '@/page/profile';
import { Site } from '@/page/site';
import { Editor } from '@/page/release';
import Cropper from '@/page/release/components/Cropper';
import { ago, count } from '@/utils';
import { useDB, useUI, update, ui, ask } from '@/store';

const initialSearch = location.search;
const id = new URLSearchParams(location.search).get('sample')!;
type Values = Record<string, string | boolean | number>;
const modal: Record<string, string> = { report: '举报', login: '登录' };
function prepare(v: Values, dark: boolean) {
  document.documentElement.dataset.dark = String(dark);
  update((d) => {
    d.dark = dark;
    if (id === 'card') {
      const p = d.posts[0];
      p.title = String(v.标题);
      p.likes = Number(v.点赞数);
      if (v.纯文字) {
        p.media = [];
        p.body = d.posts[9].body;
      }
      d.liked = v.已点赞 ? [p.id] : [];
    }
    if (id === 'post' && v.清空评论) d.posts[Number(v.帖子编号) - 1].comments = [];
    if (id === 'user') {
      Object.assign(d.people[1], { name: v.昵称, bio: v.简介 });
      d.following = v.已关注 ? [1] : [];
      d.fans = v.是粉丝 ? [1] : [];
    }
    if (id === 'chat' && v.空会话) d.chats[Number(v.会话编号)] = [];
    if (id === 'editor' || id === 'assets') {
      d.drafts[0] = {
        title: String(v.标题 ?? ''),
        body: String(v.正文 ?? ''),
        zone: String(v.分区 ?? ''),
        ratio: 1,
        cover: '',
        media: Array.from({ length: Number(v.素材数) }, (_, i) => ({
          src: '/images/' + ((i % 9) + 1) + '.webp?sample=' + i,
        })),
      };
    }
    if (id === 'zones') d.zones = d.zones.slice(0, Number(v.分区数量));
    if (id === 'departments') d.departments = d.departments.slice(0, Number(v.部门数));
    if (id === 'website' || id === 'siteForm') {
      d.site.heading = String(v.社团名称);
      if (v.清空栏目) {
        d.departments = [];
        d.activities = [];
      }
      if (id === 'siteForm') d.activities = d.activities.slice(0, Number(v.活动数));
    }
    if (id === 'moderate' && !v.待处理) d.reports = [];
    if (id === 'certification' && !v.有申请) d.applications = [];
    if (id === 'permissions' && v.当前身份 === '管理员') d.people[0].role = '管理员';
    if (id === 'announcement') d.announcements = [String(v.通知内容)];
    if (id === 'login') d.logged = false;
  });
  ui({
    category: id === 'browse' ? String(v.分区) : '综合',
    query: String(v.搜索 ?? ''),
    menu: id === 'menu',
    target: 1,
    post: id === 'report' && v.对象 === '帖子' ? 1 : 0,
    kind: String(v.对象 ?? ''),
    modal: id === 'preferences' ? String(v.设置项) : (modal[id] ?? ''),
  });
}
export default function Sample() {
  const [values, set] = useState<Values>();
  useLayoutEffect(() => {
    function receive(e: MessageEvent) {
      if (e.origin !== location.origin || e.source !== parent || e.data?.sample !== id) return;
      const args = e.data.args;
      prepare(args, id === 'menu' ? args.深色 : e.data.environment?.theme === '深色');
      set(args);
    }
    window.addEventListener('message', receive);
    parent.postMessage({ ready: id }, location.origin);
    return () => window.removeEventListener('message', receive);
  }, []);
  return values ? <Canvas v={values} /> : null;
}
function Canvas({ v }: { v: Values }) {
  const db = useDB(),
    s = useUI();
  const [text, setText] = useState(String(v.内容 ?? ''));
  const [crop, setCrop] = useState('');
  const [confirmed, confirm] = useState(false);
  const [closed, close] = useState(false);
  useEffect(() => {
    document.documentElement.dataset.dark = String(db.dark);
  }, [db.dark]);
  useEffect(() => {
    // Prime the real component via its public controls. No production state or routes are added.
    const press = (label: string) =>
      Array.from(document.querySelectorAll('button'))
        .find((b) => b.getAttribute('aria-label') === label || b.textContent?.trim().startsWith(label))
        ?.click();
    if (id === 'confirm') ask(String(v.确认内容), () => confirm(true));
    if (id === 'alerts') press(String(v.栏目));
    if (id === 'login' && v.首次加入) press('首次加入社团');
    if (id === 'permissions' && v.当前身份 === '超级管理员') press('权限管理');
    if (id === 'announcement') press('通知管理');
    if (id === 'certification') press('身份认证');
    if (id === 'edits') press('资料操作');
  }, []);
  useEffect(() => {
    if (id === 'edits') {
      const raf = requestAnimationFrame(() =>
        Array.from(document.querySelectorAll('button'))
          .find((b) => b.textContent?.trim() === v.操作)
          ?.click(),
      );
      return () => cancelAnimationFrame(raf);
    }
  }, []);
  if (s.path !== '/' || s.search !== initialSearch || s.refresh > 0) return <App />;
  const reset = (
    <button className="primary" onClick={() => location.reload()}>
      重新打开
    </button>
  );
  function content() {
    switch (id) {
      case 'card':
        return (
          <div className="viewFeed" style={{ maxWidth: 'var(--popup)', margin: 'auto' }}>
            <Card post={db.posts[0]} />
          </div>
        );
      case 'feed':
        return <Feed posts={db.posts.slice(0, Number(v.帖子数))} />;
      case 'browse':
        return <Home />;
      case 'post':
        return <Detail post={db.posts[Number(v.帖子编号) - 1]} target={Number(v.定位评论)} />;
      case 'user':
        return <User id={1} stats={!!v.显示统计} action />;
      case 'gallery':
        return (
          <div style={{ height: 'var(--drawer)' }}>
            <Gallery
              items={db.posts.flatMap((p) => p.media).slice(0, Number(v.图片数量))}
              initial={Number(v.起始图片) - 1}
            />
          </div>
        );
      case 'profile':
      case 'edits':
        return <Profile id={Number(v.用户编号 ?? 0)} />;
      case 'menu':
        return <Shell section="home">{null}</Shell>;
      case 'alerts':
      case 'chat':
        return <Inbox id={Number(v.会话编号 ?? 0)} />;
      case 'editor':
      case 'assets':
        return <Editor id={0} />;
      case 'mentions':
        return (
          <Mentions max={Number(v.最大字数)} value={text} setValue={setText} placeholder="输入 @ 提及用户" />
        );
      case 'crop':
        return crop ? (
          <>
            <Asset media={{ src: crop }} />
            {reset}
          </>
        ) : closed ? (
          reset
        ) : (
          <Cropper
            src={'/images/' + v.图片编号 + '.webp'}
            close={() => close(true)}
            finish={(src) => setCrop(src)}
          />
        );
      case 'zones':
      case 'departments':
        return (
          <div className="viewManage">
            <Groups zones={id === 'zones'} />
          </div>
        );
      case 'siteForm':
        return <SiteForm />;
      case 'moderate':
      case 'permissions':
      case 'certification':
      case 'announcement':
        return <Manage />;
      case 'website':
        return <Site />;
      case 'format':
        return (
          <div className="stack">
            <h2>{count(Number(v.数量))}</h2>
            <span>{ago(Date.now() - Number(v.分钟前) * 60000)}</span>
          </div>
        );
      case 'confirm':
        return s.confirm ? null : (
          <>
            {confirmed && <p>已确认</p>}
            {reset}
          </>
        );
      case 'preferences':
      case 'report':
      case 'login':
        return s.modal ? null : reset;
      default:
        return <p>尚未接入此对象</p>;
    }
  }
  return (
    <>
      <div
        data-live-preview={id}
        style={{ padding: ['website', 'menu', 'feed'].includes(id) ? 0 : 'var(--s4)' }}
      >
        {content()}
      </div>
      <Dialogs />
    </>
  );
}
