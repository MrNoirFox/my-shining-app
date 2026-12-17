import { useEffect, useRef, useState } from 'react';
import { X, ChevronLeft, ChevronRight, Download, Maximize2 } from 'lucide-react';
import type { Media } from '@/types';
import Asset from './Asset';
import { source } from './files';
import './Gallery.css';
export default function Gallery({
  items,
  exit,
  initial = 0,
}: {
  items: Media[];
  exit?: () => void;
  initial?: number;
}) {
  const [index, set] = useState(initial),
    [full, expand] = useState(!!exit),
    [zoom, fill] = useState(false),
    start = useRef([0, 0]),
    timer = useRef(0);
  function change(by: number) {
    set((index + by + items.length) % items.length);
    fill(false);
  }
  function close() {
    if (exit) exit();
    else {
      expand(false);
      fill(false);
    }
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (document.querySelector('dialog[open]') || (!full && document.querySelector('.fullview'))) return;
      if (e.key === 'ArrowLeft') change(-1);
      if (e.key === 'ArrowRight') change(1);
      if (e.key === 'Escape' && full) {
        e.stopImmediatePropagation();
        close();
      }
    }
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  });
  async function download(i: number) {
    const a = document.createElement('a');
    a.href = await source(items[i].src);
    a.download = 'Shining-' + (i + 1);
    a.click();
  }
  if (!items[index]) return null;
  return (
    <div className="viewGallery contents">
      <div
        className={'gallery ' + (full ? 'fullview' : '')}
        onTouchStart={(e) => (start.current = [e.touches[0].clientX, e.touches[0].clientY])}
        onTouchEnd={(e) => {
          const dx = e.changedTouches[0].clientX - start.current[0],
            dy = e.changedTouches[0].clientY - start.current[1];
          if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) && items.length > 1) change(dx > 0 ? -1 : 1);
          else if (full && Math.max(Math.abs(dx), Math.abs(dy)) > 60) close();
        }}
      >
        {items[index].video ? (
          <Asset media={items[index]} fit controls />
        ) : (
          <button
            className="photo"
            aria-label="预览图片"
            onClick={() => {
              if (!full) expand(true);
              else {
                clearTimeout(timer.current);
                timer.current = window.setTimeout(close, 260);
              }
            }}
            onDoubleClick={() => {
              clearTimeout(timer.current);
              fill(!zoom);
            }}
          >
            <Asset media={items[index]} fit={!zoom} />
          </button>
        )}
        {items.length > 1 && (
          <>
            <button className="icon prev" aria-label="上一张" onClick={() => change(-1)}>
              <ChevronLeft />
            </button>
            <button className="icon next" aria-label="下一张" onClick={() => change(1)}>
              <ChevronRight />
            </button>
            <span className="counter">
              {index + 1} / {items.length}
            </span>
          </>
        )}
        {full ? (
          <>
            <button className="icon close" aria-label="退出预览" onClick={close}>
              <X />
            </button>
            <button className="icon download" aria-label="下载" onClick={() => download(index)}>
              <Download />
            </button>
            {items.length > 1 && (
              <button
                className="all"
                onClick={async () => {
                  for (let i = 0; i < items.length; i++) await download(i);
                }}
              >
                下载全部
              </button>
            )}
          </>
        ) : (
          items[index].video && (
            <button className="icon download" aria-label="全屏" onClick={() => expand(true)}>
              <Maximize2 />
            </button>
          )
        )}
      </div>
    </div>
  );
}
