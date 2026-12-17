import { live, rpc, apiRoot, UnconfirmedResponse } from '@/api/client';
export { live };
import { createSlice, configureStore, createNextState, type PayloadAction } from '@reduxjs/toolkit';
import { useSelector } from 'react-redux';
import { seed } from './seed';
import { storageKey } from '@/constants';
import { switchId } from '@/utils';
import { sample } from './storage';
import type { Post, Reply, Role, Chat } from '@/types';
export type Data = ReturnType<typeof seed>;
function restore(): Data {
  const initial = seed();
  if (sample || live) return initial;
  try {
    return { ...initial, ...JSON.parse(localStorage.getItem(storageKey) || '{}') };
  } catch {
    return initial;
  }
}
const data = createSlice({
  name: 'community',
  initialState: restore,
  reducers: {
    patch: (state, { payload }: PayloadAction<Partial<Data>>) => {
      Object.assign(state, payload);
    },
    login(state, { payload }: PayloadAction<Role>) {
      state.logged = payload !== '游客';
      state.people[0].role = payload;
    },
    follow(state, { payload }: PayloadAction<number>) {
      switchId(state.following, payload);
    },
    reaction(state, { payload: { id, like } }: PayloadAction<{ id: number; like: boolean }>) {
      const post = state.posts.find((p) => p.id === id);
      if (!post) return;
      const list = like ? state.liked : state.favorites,
        delta = list.includes(id) ? -1 : 1;
      switchId(list, id);
      if (like) post.likes += delta;
      else post.saved += delta;
    },
    publish(state, { payload }: PayloadAction<Post>) {
      const i = state.posts.findIndex((p) => p.id === payload.id);
      if (i < 0) state.posts.unshift(payload);
      else state.posts[i] = payload;
      delete state.drafts[i < 0 ? 0 : payload.id];
    },
    comment(state, { payload }: PayloadAction<{ id: number; reply: Reply }>) {
      state.posts.find((p) => p.id === payload.id)?.comments.push(payload.reply);
    },
    message(state, { payload }: PayloadAction<{ id: number; message: Chat }>) {
      (state.chats[payload.id] ??= []).push(payload.message);
    },
  },
});
const initialUI = {
  query: '',
  modal: '',
  toast: '',
  target: 0,
  post: 0,
  kind: '',
  menu: false,
  refresh: 0,
  redirect: '',
  confirm: '',
  category: '综合',
  section: '',
  path: location.pathname,
  from: String(history.state?.from || ''),
  search: location.search,
};
const screen = createSlice({
  name: 'screen',
  initialState: initialUI,
  reducers: {
    patch: (s, { payload }: PayloadAction<Partial<typeof initialUI>>) => {
      Object.assign(s, payload);
    },
  },
});
export const store = configureStore({ reducer: { db: data.reducer, ui: screen.reducer } });
export const actions = data.actions;
export const dispatch = store.dispatch;
export const useDB = () => useSelector((s: ReturnType<typeof store.getState>) => s.db);
export const useUI = () => useSelector((s: ReturnType<typeof store.getState>) => s.ui);
export const dbNow = () => store.getState().db;
export const uiNow = () => store.getState().ui;
export function ui(patch: Partial<typeof initialUI>) {
  dispatch(screen.actions.patch(patch));
}
export function update(recipe: (d: Data) => void) {
  const prev = dbNow(),
    next = createNextState(prev, recipe);
  const changes = Object.fromEntries(Object.entries(next).filter(([k, v]) => prev[k as keyof Data] !== v));
  if (Object.keys(changes).length) dispatch(actions.patch(changes));
}
export const person = (id: number) => dbNow().people.find((p) => p.id === id) ?? dbNow().people[0];
export const nameOf = (id: number) => dbNow().memo[id] || person(id).name;
export const admin = () => dbNow().logged && ['超级管理员', '管理员'].includes(person(dbNow().me).role);
let timer: ReturnType<typeof setTimeout>;
export function toast(message: string) {
  ui({ toast: message });
  clearTimeout(timer);
  timer = setTimeout(() => ui({ toast: '' }), 2400);
}
let confirmAction: () => void;
export function ask(message: string, action: () => void) {
  confirmAction = action;
  ui({ confirm: message });
}
export function confirmYes() {
  ui({ confirm: '' });
  confirmAction?.();
}
export function allow() {
  if (!dbNow().logged) {
    ui({ modal: '登录' });
    return false;
  }
  return true;
}
export function login(role: Role) {
  if (live) {
    if (role === '游客')
      void commit('SignOut').then((ok) => {
        if (ok) location.replace('/');
      });
    return;
  }
  dispatch(actions.login(role));
  ui({ modal: '', category: '综合' });
  toast(role === '游客' ? '已退出登录' : '登录成功');
}
export function report(kind: string, target: number, post = 0) {
  if (allow()) ui({ kind, target, post, modal: '举报' });
}
export async function share(title: string, path: string) {
  const link = '【' + title + '】' + location.origin + path;
  try {
    await navigator.clipboard.writeText(link);
    toast('已复制分享链接至剪切板，快去分享给好友吧！');
  } catch {
    prompt('复制分享链接', link);
  }
}
let last: Data | undefined;
function persist() {
  const db = dbNow();
  if (last === db) return;
  last = db;
  document.documentElement.dataset.dark = String(db.dark);
  try {
    const value = JSON.stringify(db);
    if (value !== localStorage.getItem(storageKey)) localStorage.setItem(storageKey, value);
  } catch {
    toast('本地空间不足，无法保存');
  }
}
if (!live && !sample && !/^\/(tests?|regression)/.test(location.pathname)) {
  store.subscribe(persist);
  persist();
  window.addEventListener('storage', (e) => {
    if (e.key === storageKey && e.newValue) dispatch(actions.patch(restore()));
  });
}

let latest = 0;
let chain = Promise.resolve();
export async function refreshData() {
  const n = ++latest;
  const snapshot = await rpc<Data>('Snapshot');
  if (n !== latest) return;
  const defaults = seed();
  const dark = localStorage.getItem('shining-theme');
  dispatch(
    actions.patch({
      ...snapshot,
      settings: { ...defaults.settings, ...snapshot.settings },
      privacy: { ...defaults.privacy, ...snapshot.privacy },
      dark: dark === null ? defaults.dark : dark === 'true',
    }),
  );
  document.documentElement.dataset.dark = String(dbNow().dark);
}
// Keep writes ordered. A missing snapshot after a successful write must never trigger a second submission.
export function submit(method: string, payload: unknown = {}, requestId?: string) {
  const operation = chain.then(async () => {
    try {
      const result = await rpc<{ id?: number }>(method, payload, undefined, requestId);
      try {
        await refreshData();
      } catch {
        toast('操作已保存，刷新数据失败，请重新加载');
        return { ok: true, id: result.id, synced: false } as const;
      }
      return { ok: true, id: result.id, synced: true } as const;
    } catch (e) {
      return {
        ok: false,
        error: (e as Error).message,
        uncertain: e instanceof TypeError || e instanceof UnconfirmedResponse,
      } as const;
    }
  });
  chain = operation.then(
    () => {},
    () => {},
  );
  return operation;
}
export async function commit(method: string, payload: unknown = {}) {
  const result = await submit(method, payload);
  if (!result.ok) toast(result.error);
  return result.ok;
}

// Only reuse a key while retrying the same, unconfirmed intent.
export function submission() {
  let last = '',
    requestId = '';
  return async (method: string, payload: unknown) => {
    const signature = JSON.stringify([dbNow().me, method, payload]);
    if (signature !== last) {
      last = signature;
      requestId = crypto.randomUUID();
    }
    const result = await submit(method, payload, requestId);
    if (result.ok || !result.uncertain) last = '';
    return result;
  };
}
export async function connectServer() {
  if (!live) return;
  await refreshData();
  let timer = 0;
  const sync = () => {
    clearTimeout(timer);
    timer = window.setTimeout(
      () => void chain.then(refreshData).catch(() => toast('同步中断，请检查本地服务')),
      120,
    );
  };
  const stream = new EventSource(apiRoot + '/events', { withCredentials: true });
  stream.onmessage = sync;
  stream.onopen = sync;
  window.addEventListener('focus', sync);
  setInterval(() => {
    if (!document.hidden && dbNow().logged) void rpc('Activity').catch(() => {});
  }, 30000);
  store.subscribe(() => {
    const dark = String(dbNow().dark);
    if (document.documentElement.dataset.dark !== dark) {
      document.documentElement.dataset.dark = dark;
      localStorage.setItem('shining-theme', dark);
    }
  });
}
export function preferences(recipe: (d: Data) => void) {
  update(recipe);
  if (live) {
    const { settings, privacy, order } = dbNow();
    void commit('Preferences', { settings, privacy, order });
  }
}
