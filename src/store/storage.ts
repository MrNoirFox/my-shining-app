// A preview can visit the real editor and settings. Keep its writes inside this frame.
export const sample = window.parent !== window && new URLSearchParams(location.search).has('sample');
let draft: string | null = null;
export function siteDraft() {
  return sample ? draft : localStorage.getItem('site-draft');
}
export function saveSiteDraft(next: string | null) {
  if (sample) draft = next;
  else if (next === null) localStorage.removeItem('site-draft');
  else localStorage.setItem('site-draft', next);
}
