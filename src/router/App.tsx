import { useEffect } from 'react';
import { useDB, useUI, ui, admin, go } from '@/store';
import { Receipt } from '@/components/feedback';
import { Shell } from '@/components/shell';
import { Dialogs } from '@/components/dialogs';
import { Detail } from '@/components/detail';
import { Home } from '@/page/home';
import { Inbox } from '@/page/notification';
import { Editor } from '@/page/release';
import { Manage } from '@/page/management';
import { Profile } from '@/page/profile';
import { Site } from '@/page/site';
import '@/styles/index.css';
export default function App() {
  const db = useDB(),
    { path, from, search } = useUI(),
    [, route = 'home', key] = path.split('/'),
    post = route === 'post' ? db.posts.find((p) => p.id === Number(key)) : undefined;
  const [, page, raw] = (post ? from : path).split('/'),
    section = page || 'home',
    id = Number(raw || 0);
  useEffect(() => {
    document.title = post?.title || 'Shining! 晒你动漫社';
    if (!db.logged && route && !['home', 'site', 'post'].includes(route))
      ui({ modal: '登录', redirect: path });
  }, [path, route, db.logged, post?.title]);
  if (!db.logged && route && !['home', 'site', 'post'].includes(route))
    return (
      <>
        <Shell section="home">
          <Home />
        </Shell>
        <Dialogs />
      </>
    );
  return (
    <>
      {section === 'site' ? (
        <Site />
      ) : (
        <Shell section={section}>
          {section === 'home' || !db.logged ? (
            <Home />
          ) : section === 'notification' ? (
            <Inbox id={id} />
          ) : section === 'release' ? (
            <Editor key={id} id={id} />
          ) : section === 'management' && admin() ? (
            <Manage />
          ) : section === 'profile' ? (
            <Profile key={id || db.me} id={id || db.me} />
          ) : (
            <div className="empty stack">
              <h2>没有找到此内容</h2>
              <small>404</small>
              <button className="accent" onClick={() => go('/')}>
                返回首页
              </button>
            </div>
          )}
        </Shell>
      )}
      {post && (
        <Detail key={post.id} post={post} target={Number(new URLSearchParams(search).get('comment'))} />
      )}
      <Dialogs />
      {db.logged && <Receipt />}
    </>
  );
}
