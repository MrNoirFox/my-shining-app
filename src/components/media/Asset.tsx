import { useState, useEffect, useRef } from 'react';
import type { Media } from '@/types';
import { source } from './files';
export default function Asset({
  media,
  controls = false,
  fit = false,
  background = false,
  alt = '',
}: {
  media: Media;
  controls?: boolean;
  fit?: boolean;
  background?: boolean;
  alt?: string;
}) {
  const [local, setLocal] = useState(''),
    timer = useRef(0),
    rate = useRef(1);
  useEffect(() => {
    let alive = true;
    setLocal('');
    if (media.src.startsWith('local:'))
      source(media.src).then((s) => {
        if (alive) setLocal(s);
      });
    return () => {
      alive = false;
      clearTimeout(timer.current);
    };
  }, [media.src]);
  const src = media.src.startsWith('local:') ? local : media.src;
  if (!src) return null;
  const restore = (v: HTMLVideoElement) => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = 0;
      v.playbackRate = rate.current;
    }
  };
  return media.video ? (
    <video
      className={'asset ' + (fit ? 'fit' : '')}
      src={src}
      controls={controls}
      autoPlay={controls || background}
      muted={background}
      loop={background}
      playsInline
      preload={controls || background ? 'auto' : 'metadata'}
      onPointerDown={(e) => {
        const v = e.currentTarget,
          r = v.getBoundingClientRect();
        if (controls && Math.abs((e.clientX - r.left) / r.width - 0.5) > 0.3 && e.clientY < r.bottom - 45) {
          rate.current = v.playbackRate;
          timer.current = window.setTimeout(() => (v.playbackRate = 2), 450);
        }
      }}
      onPointerUp={(e) => restore(e.currentTarget)}
      onPointerCancel={(e) => restore(e.currentTarget)}
      onPointerLeave={(e) => restore(e.currentTarget)}
    />
  ) : (
    <img className={'asset ' + (fit ? 'fit' : '')} src={src} alt={alt} />
  );
}
