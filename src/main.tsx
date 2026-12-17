import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { store, connectServer } from '@/store';
import { sample } from '@/store/storage';
const mount = createRoot(document.getElementById('root')!);
async function start() {
  try {
    await connectServer();
  } catch {
    mount.render(
      <main style={{ margin: '12vh auto', maxWidth: 460, fontFamily: 'system-ui' }}>
        <h2>暂时无法连接本地服务</h2>
        <p>请在项目目录运行 npm run dev，等服务就绪后重试。</p>
        <button onClick={() => location.reload()}>重新连接</button>
      </main>,
    );
    return;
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
