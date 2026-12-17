import Lightbox from './Lightbox';
import { useLayoutEffect, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2 } from 'lucide-react';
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
    start = useRef([0, 0]);
  const [direction, slide] = useState(1);
  const trigger = useRef<HTMLButtonElement>(null);
  const returning = useRef(false);
  useLayoutEffect(() => {
    if (!full && returning.current) {
      returning.current = false;
      trigger.current?.focus({ preventScroll: true });
    }
  }, [full]);
  function change(by: number) {
    slide(by);
    set((n) => (n + by + items.length) % items.length);
  }
  function close() {
    if (exit) exit();
    else {
      returning.current = true;
      expand(false);
    }
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        full ||
        document.querySelector('.viewer') ||
        (e.target as Element)?.closest?.('input,textarea,select,[contenteditable]')
      )
        return;
      if (document.querySelector('dialog[open]')) return;
      if (e.key === 'ArrowLeft') change(-1);
      if (e.key === 'ArrowRight') change(1);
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
  if (full)
    return (
      <Lightbox
        items={items}
        index={index}
        select={(n) => {
          slide(n > index ? 1 : -1);
          set(n);
        }}
        close={close}
        download={download}
        direction={direction}
      />
    );
  return (
    <div className="viewGallery contents">
      <div
        style={{ '--slide-x': 14 * direction + 'px' } as React.CSSProperties}
        className="gallery"
        onTouchStart={(e) => (start.current = [e.touches[0].clientX, e.touches[0].clientY])}
        onTouchEnd={(e) => {
          const dx = e.changedTouches[0].clientX - start.current[0],
            dy = e.changedTouches[0].clientY - start.current[1];
          if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) && items.length > 1) change(dx > 0 ? -1 : 1);
        }}
      >
        {items[index].video ? (
          <Asset media={items[index]} fit controls />
        ) : (
          <button
            ref={trigger}
            className="photo"
            onLoadCapture={(e) => {
              const image = e.target as HTMLImageElement;
              const stage = e.currentTarget.closest('.stage') as HTMLElement;
              if (stage && image.naturalWidth)
                stage.style.setProperty('--intrinsic', String(image.naturalWidth / image.naturalHeight));
            }}
            aria-label="预览图片"
            onClick={() => expand(true)}
          >
            <Asset key={index} media={items[index]} fit />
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
            <span key={index} className="counter" aria-live="polite">
              {index + 1} / {items.length}
            </span>
          </>
        )}
        {items[index].video && (
          <button ref={trigger} className="icon download" aria-label="全屏" onClick={() => expand(true)}>
            <Maximize2 />
          </button>
        )}
      </div>
    </div>
  );
}
