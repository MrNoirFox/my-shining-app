import { hour } from '@/constants';
export function count(n: number) {
  return n >= 1e8 ? (n / 1e8).toFixed(1) + '亿' : n >= 10000 ? (n / 10000).toFixed(1) + '万' : String(n);
}
export function ago(t: number) {
  const d = Date.now() - t;
  return d < 60000
    ? '刚刚'
    : d < hour
      ? Math.floor(d / 60000) + ' 分钟前'
      : d < 24 * hour
        ? Math.floor(d / hour) + ' 小时前'
        : d < 7 * 24 * hour
          ? Math.floor(d / 24 / hour) + ' 天前'
          : shortDate(t);
}
export function date(t: number) {
  return new Date(t - new Date(t).getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
function shortDate(t: number) {
  return date(t).slice(new Date(t).getFullYear() === new Date().getFullYear() ? 5 : 0);
}
export function clock(t: number) {
  return new Date(t).toTimeString().slice(0, 5);
}
export function chatTime(t: number, detail = false) {
  const gap = (Date.parse(date(Date.now())) - Date.parse(date(t))) / (24 * hour);
  const label =
    gap === 0
      ? ''
      : gap === 1
        ? '昨天'
        : gap < 7
          ? '星期' + '日一二三四五六'[new Date(t).getDay()]
          : shortDate(t);
  return (label + (detail || gap < 2 ? ' ' + clock(t) : '')).trim();
}
export function switchId(list: number[], id: number) {
  if (list.includes(id)) list.splice(list.indexOf(id), 1);
  else list.push(id);
}
export function match(text: string, query: string) {
  return text.toLowerCase().includes(query.trim().toLowerCase());
}
export function validUrl(value: string) {
  try {
    return ['https:', 'http:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}
export function trusted(url: string) {
  if (!validUrl(url)) return false;
  const host = new URL(url).hostname;
  return [
    'shiningacg.club',
    'bilibili.com',
    'xiaohongshu.com',
    'github.com',
    'douyin.com',
    'acfun.cn',
    'skland.com',
    'miyoushe.com',
    'weibo.com',
  ].some((domain) => host === domain || host.endsWith('.' + domain));
}
