import './Lightbox.css';
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  ChevronRight,
  ChevronLeft,
  Download,
  ZoomIn,
  ZoomOut,
  FolderDown,
  Play,
  ImageOff,
} from 'lucide-react';
import type { Media } from '@/types';
import Asset from './Asset';
type Point = { x: number; y: number };
type Transform = Point & { z: number };
const zero = { x: 0, y: 0, z: 1 };
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const middle = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
export default function Lightbox({
  items,
  index,
  origin,
  select,
  close,
  download,
  direction,
}: {
  items: Media[];
  index: number;
  origin: RefObject<HTMLButtonElement | null>;
  select: (n: number) => void;
  close: () => void;
  download: (n: number) => Promise<void>;
  direction: number;
}) {
  const active = items[index],
    dialog = useRef<HTMLDivElement>(null),
    viewport = useRef<HTMLDivElement>(null),
    rail = useRef<HTMLDivElement>(null);
  const [pose, setPose] = useState(zero),
    current = useRef(zero),
    [dragging, drag] = useState(false),
    [tools, show] = useState(true),
    [fail, error] = useState(false),
    [version, retry] = useState(0);
  const pointers = useRef(new Map<number, Point>()),
    start = useRef(zero),
    startPoint = useRef({ x: 0, y: 0 }),
    gap = useRef(0),
    moved = useRef(false),
    lastTap = useRef({ x: 0, y: 0, time: 0 }),
    timer = useRef(0);
  function place(next: Transform) {
    const box = viewport.current,
      img = box?.querySelector('img');
    if (!box || !img?.naturalWidth) return;
    const fit = Math.min(box.clientWidth / img.naturalWidth, box.clientHeight / img.naturalHeight);
    const bound = (v: number, n: number) => Math.max(-Math.max(0, n), Math.min(v, Math.max(0, n)));
    const t = {
      z: next.z,
      x: bound(next.x, (img.naturalWidth * fit * next.z - box.clientWidth) / 2),
      y: bound(next.y, (img.naturalHeight * fit * next.z - box.clientHeight) / 2),
    };
    current.current = t;
    setPose(t);
  }
  function magnify(value: number, p: Point = { x: 0, y: 0 }, origin = current.current, anchor = p) {
    const z = Math.max(1, Math.min(5, value));
    place({
      z,
      x: p.x - ((anchor.x - origin.x) * z) / origin.z,
      y: p.y - ((anchor.y - origin.y) * z) / origin.z,
    });
  }
  function point(e: { clientX: number; clientY: number }) {
    const r = viewport.current!.getBoundingClientRect();
    return { x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2 };
  }
  function switchTo(next: number) {
    if (next === index) return;
    select((next + items.length) % items.length);
  }
  useLayoutEffect(() => {
    clearTimeout(timer.current);
    lastTap.current.time = 0;
    show(true);
    current.current = zero;
    setPose(zero);
    error(false);
    drag(false);
    pointers.current.clear();
    rail.current
      ?.querySelector('[aria-current=true]')
      ?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  }, [index]);
  useLayoutEffect(() => {
    const old = document.activeElement as HTMLElement,
      el = dialog.current!,
      root = document.getElementById('root')!;
    const photo = origin.current?.querySelector('img');
    const slide = el.querySelector<HTMLElement>('.viewerSlide');
    if (slide && photo?.naturalWidth && viewport.current) {
      const from = photo.getBoundingClientRect();
      const to = viewport.current.getBoundingClientRect();
      // Both images use object-fit: contain. Match their painted bounds, including letterboxing.
      const fit = (box: DOMRect) =>
        Math.min(box.width / photo.naturalWidth, box.height / photo.naturalHeight);
      const x = from.left + from.width / 2 - to.left - to.width / 2;
      const y = from.top + from.height / 2 - to.top - to.height / 2;
      slide.style.setProperty('--image-from', `translate(${x}px, ${y}px) scale(${fit(from) / fit(to)})`);
    }
    const inert = root.inert;
    root.inert = true;
    el.querySelector('button')?.focus({ preventScroll: true });
    const resize = () => place(current.current);
    window.addEventListener('resize', resize);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener('resize', resize);
      root.inert = inert;
      requestAnimationFrame(() => {
        if (old.isConnected && old !== document.body) old.focus?.({ preventScroll: true });
      });
    };
  }, []);
  useEffect(() => {
    const el = viewport.current;
    function wheel(e: WheelEvent) {
      if (!el || active.video) return;
      e.preventDefault();
      magnify(current.current.z * Math.exp(-e.deltaY * 0.002), point(e));
    }
    // A native fling can consume the first tap on the controls after a fast swipe.
    function preventFling(event: TouchEvent) {
      if (event.cancelable) event.preventDefault();
    }
    if (!active.video) el?.addEventListener('touchmove', preventFling, { passive: false });
    el?.addEventListener('wheel', wheel, { passive: false });
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Tab') {
        const btns = [
          ...dialog.current!.querySelectorAll<HTMLElement>('button:not(:disabled),video[controls]'),
        ];
        if (!btns.length) return;
        if (e.shiftKey && document.activeElement === btns[0]) {
          e.preventDefault();
          btns.at(-1)?.focus();
        } else if (!e.shiftKey && document.activeElement === btns.at(-1)) {
          e.preventDefault();
          btns[0].focus();
        }
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        close();
      }
      if (e.target instanceof HTMLVideoElement) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        switchTo(index + (e.key === 'ArrowRight' ? 1 : -1));
      }
      if (['+', '=', '-', '0'].includes(e.key)) {
        e.preventDefault();
        magnify(e.key === '0' ? 1 : current.current.z + (e.key === '-' ? -0.5 : 0.5));
      }
    };
    window.addEventListener('keydown', key, true);
    return () => {
      el?.removeEventListener('touchmove', preventFling);
      el?.removeEventListener('wheel', wheel);
      window.removeEventListener('keydown', key, true);
    };
  }, [index, version]);
  function down(e: React.PointerEvent<HTMLDivElement>) {
    if (pointers.current.size >= 2 || e.button !== 0 || active.video || fail) return;
    clearTimeout(timer.current);
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const pts = pointers.current;
    pts.set(e.pointerId, point(e));
    start.current = current.current;
    drag(true);
    moved.current = pts.size > 1;
    const [a, b] = pts.values();
    startPoint.current = b ? middle(a, b) : a;
    gap.current = b ? Math.max(1, distance(a, b)) : 0;
  }
  function move(e: React.PointerEvent<HTMLDivElement>) {
    const pts = pointers.current;
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, point(e));
    const [a, b] = pts.values(),
      s = startPoint.current;
    if (b) {
      moved.current = true;
      magnify((start.current.z * distance(a, b)) / Math.max(1, gap.current), middle(a, b), start.current, s);
      return;
    }
    if (distance(a, s) > 5) moved.current = true;
    if (start.current.z > 1)
      place({ ...start.current, x: start.current.x + a.x - s.x, y: start.current.y + a.y - s.y });
  }
  function up(e: React.PointerEvent<HTMLDivElement>) {
    const pts = pointers.current;
    if (!pts.delete(e.pointerId)) return;
    if (pts.size) {
      startPoint.current = [...pts.values()][0];
      start.current = current.current;
      gap.current = -1;
      moved.current = true;
      return;
    }
    drag(false);
    if (e.type === 'pointercancel' || gap.current !== 0) return;
    const p = point(e),
      dx = p.x - startPoint.current.x,
      dy = p.y - startPoint.current.y;
    if (moved.current || Math.hypot(dx, dy) > 6) {
      if (
        current.current.z === 1 &&
        Math.abs(dx) > 55 &&
        Math.abs(dx) > Math.abs(dy) * 1.25 &&
        items.length > 1
      )
        switchTo(index + (dx > 0 ? -1 : 1));
      else if (current.current.z === 1 && dy > 94 && dy > Math.abs(dx) * 1.6) close();
      return;
    }
    const last = lastTap.current,
      now = performance.now();
    if (last.time > 0 && now - last.time < 300 && distance(p, last) < 32) {
      magnify(current.current.z > 1 ? 1 : 2.5, p);
      lastTap.current.time = 0;
      show(true);
    } else {
      lastTap.current = { ...p, time: now };
      timer.current = window.setTimeout(() => show((v) => !v), 300);
    }
  }
  return createPortal(
    <div
      ref={dialog}
      className={'viewer ' + (!tools ? 'hiddenTools ' : '') + (dragging ? 'dragging' : '')}
      aria-modal="true"
      role="dialog"
      aria-label="图片预览"
      onKeyDown={() => show(true)}
    >
      <div className="viewerBar">
        <button aria-label="退出预览" title="退出预览 (Esc)" onClick={close}>
          <X />
        </button>
        <span className="viewerCount counter" aria-live="polite">
          {index + 1} <i>/</i> {items.length}
        </span>
        <div className="grow" />
        <button aria-label="下载" title="下载当前图片" onClick={() => download(index)}>
          <Download size={20} />
        </button>
        {items.length > 1 && (
          <button
            aria-label="下载全部"
            title="下载全部"
            onClick={async () => {
              for (let i = 0; i < items.length; i++) await download(i);
            }}
          >
            <FolderDown size={20} />
          </button>
        )}
      </div>
      <div
        aria-label="预览图片"
        tabIndex={-1}
        className="viewerStage"
        ref={viewport}
        data-zoom={pose.z > 1}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onDragStart={(e) => e.preventDefault()}
        onErrorCapture={() => error(true)}
      >
        {fail ? (
          <button
            className="mediaRetry"
            onClick={() => {
              error(false);
              retry((v) => v + 1);
            }}
          >
            <ImageOff />
            素材加载失败，点击重试
          </button>
        ) : (
          <div
            key={index + ':' + version}
            className="viewerSlide"
            style={{ '--image-shift': direction * 18 + 'px' } as React.CSSProperties}
          >
            <div
              className="viewerImage"
              style={{ transform: 'translate3d(' + pose.x + 'px,' + pose.y + 'px,0) scale(' + pose.z + ')' }}
            >
              <Asset media={active} fit controls={active.video} />
            </div>
          </div>
        )}
      </div>
      {items.length > 1 && (
        <>
          <button className="viewerPrev" aria-label="上一张" onClick={() => switchTo(index - 1)}>
            <ChevronLeft />
          </button>
          <button className="viewerNext" aria-label="下一张" onClick={() => switchTo(index + 1)}>
            <ChevronRight />
          </button>
        </>
      )}
      <div className="viewerFoot">
        {!active.video && !fail && (
          <div className="zoomControls">
            <button aria-label="缩小" disabled={pose.z <= 1} onClick={() => magnify(pose.z - 0.5)}>
              <ZoomOut size={18} />
            </button>
            <button aria-label="还原大小" title="还原大小" onClick={() => magnify(1)}>
              {Math.round(pose.z * 100)}%
            </button>
            <button aria-label="放大" disabled={pose.z >= 5} onClick={() => magnify(pose.z + 0.5)}>
              <ZoomIn size={18} />
            </button>
          </div>
        )}
        {items.length > 1 && (
          <div className="viewerThumbs" ref={rail}>
            {items.map((m, i) => (
              <button
                key={i}
                aria-label={'查看第 ' + (i + 1) + ' 张'}
                aria-current={i === index}
                onClick={() => switchTo(i)}
              >
                {m.video ? <Play /> : <Asset media={m} />}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
