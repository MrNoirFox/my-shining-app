import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import './styles/connection.css';
import { CloudOff, LoaderCircle } from 'lucide-react';
import { store, connectServer, live } from '@/store';
import { sample } from '@/store/storage';
const mount = createRoot(document.getElementById('root')!);
async function start() {
  if (live) {
    document.documentElement.dataset.dark = String(localStorage.getItem('shining-theme') === 'true');
    const timer = window.setTimeout(
      () =>
        mount.render(
          <main className="connection" role="status">
            <LoaderCircle size={28} />
            正在加载社区内容…
          </main>,
        ),
      180,
    );
    try {
      await connectServer();
    } catch {
      mount.render(
        <main className="connection" role="alert">
          <CloudOff size={32} />
          <strong>暂时无法连接到社区</strong>
          <span>请检查网络或本地服务，稍后再试。</span>
          <button onClick={() => location.reload()}>重新连接</button>
        </main>,
      );
      return;
    } finally {
      clearTimeout(timer);
    }
  }
  const { default: Page } = /^\/(tests?|regression)(\/|$)/.test(location.pathname)
    ? await import('./lab')
    : sample
      ? await import('./lab/Sample')
      : await import('./router');
  mount.render(
    <Provider store={store}>
      <Page />
    </Provider>,
  );
}
void start();
