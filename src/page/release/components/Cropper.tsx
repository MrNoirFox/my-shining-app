import { useEffect, useRef, useState } from 'react';
import { Modal } from '@/components/shared';
import { source, save } from '@/components/media';
import './Cropper.css';
export default function Cropper({
  src,
  finish,
  close,
}: {
  src: string;
  finish: (url: string, r: number) => void;
  close: () => void;
}) {
  const [ratio, setRatio] = useState(1),
    [zoom, scale] = useState(1),
    [x, setX] = useState(50),
    [y, setY] = useState(50),
    [img, load] = useState<HTMLImageElement>(),
    [error, fail] = useState(''),
    canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const image = new Image();
    image.onload = () => load(image);
    image.onerror = () => fail('浏览器无法解码图片，请使用 JPG、PNG 或 WebP');
    source(src).then((url) => (image.src = url));
  }, [src]);
  useEffect(() => {
    const c = canvas.current;
    if (!img || !c) return;
    const w = Math.min(img.width, img.height * ratio) / zoom,
      h = w / ratio;
    c.width = Math.min(w, 1600);
    c.height = c.width / ratio;
    c.getContext('2d')!.drawImage(
      img,
      ((img.width - w) * x) / 100,
      ((img.height - h) * y) / 100,
      w,
      h,
      0,
      0,
      c.width,
      c.height,
    );
  }, [img, x, y, ratio, zoom]);
  return (
    <div className="viewCropper">
      <Modal title="裁剪图片" close={close}>
        <div className="center">
          <canvas ref={canvas} />
        </div>
        {error && <small className="accent">{error}</small>}
        <div className="center">
          {[1, 4 / 3, 3 / 4].map((r, i) => (
            <button className={'pill ' + (r === ratio ? 'accent' : '')} key={r} onClick={() => setRatio(r)}>
              {['1:1', '4:3', '3:4'][i]}
            </button>
          ))}
        </div>
        <label className="row">
          缩放
          <input
            className="grow"
            type="range"
            min={1}
            max={4}
            step={0.01}
            value={zoom}
            onChange={(e) => scale(+e.target.value)}
          />
        </label>
        <label className="row">
          水平
          <input className="grow" type="range" value={x} onChange={(e) => setX(+e.target.value)} />
        </label>
        <label className="row">
          垂直
          <input className="grow" type="range" value={y} onChange={(e) => setY(+e.target.value)} />
        </label>
        <button
          className="primary"
          disabled={!img}
          onClick={() =>
            canvas.current?.toBlob(
              async (blob) => {
                if (blob) finish(await save(blob), ratio);
              },
              'image/webp',
              0.93,
            )
          }
        >
          完成裁剪
        </button>
      </Modal>
    </div>
  );
}
