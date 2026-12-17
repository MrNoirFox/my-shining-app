import { sample } from '@/store/storage';
export const live =
  !sample &&
  !/^\/(tests?|regression)(\/|$)/.test(location.pathname) &&
  !(window as Window & { __SHINING_MOCK__?: boolean }).__SHINING_MOCK__ &&
  import.meta.env.VITE_DATA_MODE !== 'mock';
export const apiRoot = '/api';
export async function rpc<T = unknown>(method: string, body: unknown = {}, signal?: AbortSignal): Promise<T> {
  const response = await fetch(apiRoot + '/shining.v1.Community/' + method, {
    method: 'POST',
    credentials: 'include',
    signal,
    headers: {
      'Content-Type': 'application/json',
      'Connect-Protocol-Version': '1',
      'X-Shining': '1',
      'X-Request-ID': crypto.randomUUID(),
    },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) throw new Error(data?.message || '无法连接本地服务，请检查 npm run dev');
  return data as T;
}
export async function uploadAsset(blob: Blob) {
  const key = crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().replaceAll('-', '');
  let offset = 0;
  if (!blob.size) throw Error('文件为空');
  while (offset < blob.size) {
    const chunk = blob.slice(offset, offset + 4 * 1024 ** 2, blob.type);
    for (let retry = 0; ; retry++) {
      try {
        const res = await fetch(apiRoot + '/uploads/' + key + '?offset=' + offset + '&size=' + blob.size, {
          method: 'PUT',
          credentials: 'include',
          headers: { 'X-Shining': '1' },
          body: chunk,
        });
        if (!res.ok) {
          const msg = await res.text();
          if (res.status < 500) retry = 3;
          throw Error(msg);
        }
        const result = await res.json();
        if (result.src) return String(result.src);
        if (!Number.isInteger(result.offset) || result.offset <= offset) throw Error('分片写入异常');
        offset = result.offset;
        break;
      } catch (error) {
        if (retry >= 2) throw error;
        await new Promise((resolve) => setTimeout(resolve, 500 * (retry + 1)));
      }
    }
  }
  throw Error('上传中断，请重试');
}
