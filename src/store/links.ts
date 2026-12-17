import { allow, admin, ui, uiNow, toast } from './model';
let guard: ((next: () => void) => void) | undefined;
export function beforeLeave(fn: typeof guard) {
  guard = fn;
  return () => {
    guard = undefined;
  };
}
function sync() {
  const returning = uiNow().path.startsWith('/post/') && uiNow().from === location.pathname;
  const post = location.pathname.startsWith('/post/');
  ui({
    path: location.pathname,
    search: location.search,
    from: history.state?.from || '',
    modal: '',
    menu: false,
    ...(post || returning ? {} : { query: '', section: '' }),
  });
  if (!post && !returning) window.scrollTo(0, 0);
}
export function go(url: string, replace = false) {
  ui({ menu: false });
  if (url !== '/' && !url.startsWith('/post/') && !url.startsWith('/site') && !allow()) {
    ui({ redirect: url });
    return;
  }
  if (url === '/management' && !admin()) {
    toast('没有管理权限');
    return;
  }
  const visit = () => {
    const from = location.pathname;
    if (url === '/' && from === '/') {
      ui({ refresh: uiNow().refresh + 1, query: '' });
      window.scrollTo(0, 0);
      return;
    }
    history[replace ? 'replaceState' : 'pushState']({ from: replace ? '' : from }, '', url);
    sync();
  };
  if (guard) guard(visit);
  else visit();
}
export function back() {
  if (history.state?.from) history.back();
  else go('/', true);
}
window.addEventListener('popstate', () => {
  if (!guard) {
    sync();
    return;
  }
  const target = location.pathname + location.search;
  history.pushState({ from: uiNow().from }, '', uiNow().path);
  guard(() => {
    history.replaceState({}, '', target);
    sync();
  });
});
