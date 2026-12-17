import type { KeyboardEvent } from 'react';
import { live, uploadAsset } from '@/api/client';
import { get, set, del, keys } from 'idb-keyval';
import { sample } from '@/store/storage';
import type { Media } from '@/types';
const previewFiles = new Map<string, Blob>();
export const mediaKeys = async () => (sample ? [...previewFiles.keys()] : keys());
export const mediaBlob = async (key: string) => (sample ? previewFiles.get(key) : get<Blob>(key));
const resources = new Map<string, string>();
// Unsubmitted selections can still belong to open editors in this tab.
const pending = new Set<string>();
export function inUse(key: string) {
  return pending.has(key);
}
export async function source(key: string) {
  if (!key.startsWith('local:')) return key;
  if (!resources.has(key)) {
    const file = await mediaBlob(key);
    if (!file) return '';
    resources.set(key, URL.createObjectURL(file));
  }
  return resources.get(key)!;
}
export async function save(blob: Blob) {
  if (live) return uploadAsset(blob);
  const src = 'local:' + crypto.randomUUID();
  if (sample) previewFiles.set(src, blob);
  else await set(src, blob);
  pending.add(src);
  return src;
}
export async function remove(src: string) {
  if (src.startsWith('local:')) {
    URL.revokeObjectURL(resources.get(src) || '');
    resources.delete(src);
    if (sample) previewFiles.delete(src);
    else await del(src);
  }
}
// Decode one image at a time to keep peak memory bounded on mobile.
async function compress(file: File) {
  if (file.size < 1024 * 1024) return file;
  const img = await createImageBitmap(file).catch(() => null);
  if (!img) throw Error('当前浏览器无法打开此图片');
  const ratio = Math.min(1, 2048 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.width * ratio));
  c.height = Math.max(1, Math.round(img.height * ratio));
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  img.close();
  const blob = await new Promise<Blob | null>((resolve) => c.toBlob(resolve, 'image/webp', 0.9));
  return blob && blob.size < file.size ? blob : file;
}
export async function upload(files: FileList | readonly File[] | null, limit = 20): Promise<Media[]> {
  const input = Array.from(files || []);
  if (input.length > limit) throw Error('超出可添加的媒体数量');
  const media: Media[] = [];
  for (const file of input) {
    const video = file.type.startsWith('video/');
    if (!/^(image\/(png|jpe?g|webp|heic|heif)|video\/(mp4|webm|quicktime|x-m4v))$/.test(file.type))
      throw Error('文件格式不支持');
    if (file.size > (video ? 2048 : 100) * 1024 * 1024) throw Error('文件过大');
    media.push({ src: await save(video ? file : await compress(file)), video });
  }
  return media;
}

export function openPicker(event: KeyboardEvent<HTMLLabelElement>) {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  event.currentTarget.querySelector<HTMLInputElement>('input[type=file]:enabled')?.click();
}
