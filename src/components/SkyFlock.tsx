import { useEffect, useRef, useState, type RefObject } from 'react';

export function SkyFlock({ image }: { image: RefObject<HTMLImageElement | null> }) {
  const sky = useRef<HTMLDivElement>(null);
  const foreground = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'idle' | 'playing' | 'paused'>('idle');
  const toggle = useRef<(() => void) | null>(null);

  useEffect(() => {
    const host = sky.current!;
    const front = foreground.current!;
    if (
      !window.Worker ||
      !HTMLCanvasElement.prototype.transferControlToOffscreen ||
      !window.ResizeObserver
    )
      return;

    let worker: Worker | null = null;
    let paused = false;
    let loaded = document.readyState === 'complete';
    let idle = 0;
    const observer = new ResizeObserver(resize);

    function resize() {
      if (!worker) return;
      const canvas = host.getBoundingClientRect();
      const photo = image.current;
      if (!photo?.naturalWidth) return;
      const imageBox = photo.getBoundingClientRect();
      worker.postMessage({
        photo: {
          left: imageBox.left - canvas.left,
          top: imageBox.top - canvas.top,
          width: imageBox.width,
          height: imageBox.height,
          naturalWidth: photo.naturalWidth,
          naturalHeight: photo.naturalHeight,
          portrait: photo.currentSrc.includes('portrait'),
        },
        width: host.clientWidth,
        height: host.clientHeight,
        scale: Math.min(devicePixelRatio, 2),
      });
    }

    function stop() {
      worker?.terminate();
      worker = null;
      observer.disconnect();
      host.replaceChildren();
      front.replaceChildren();
      setState('idle');
    }

    function start() {
      idle = 0;
      if (document.hidden || worker) return;
      try {
        const surface = addCanvas(host);
        const near = addCanvas(front);
        worker = new Worker(new URL('./flock.worker.ts', import.meta.url), {
          type: 'module',
        });
        worker.onerror = stop;
        worker.onmessage = () => setState(paused ? 'paused' : 'playing');
        worker.postMessage({ surface, near, paused }, [surface, near]);
        observer.observe(host);
        resize();
      } catch {
        stop();
      }
    }

    function sync() {
      if (worker) worker.postMessage({ paused: document.hidden || paused });
      else if (loaded && !document.hidden && !idle) {
        idle = window.requestIdleCallback
          ? window.requestIdleCallback(start, { timeout: 1500 })
          : window.setTimeout(start, 100);
      }
    }

    function onLoad() {
      loaded = true;
      sync();
    }

    toggle.current = () => {
      paused = !paused;
      setState(paused ? 'paused' : 'playing');
      sync();
    };

    const photo = image.current;
    photo?.addEventListener('load', resize);
    sync();
    window.addEventListener('load', onLoad);
    document.addEventListener('visibilitychange', sync);
    return () => {
      toggle.current = null;
      photo?.removeEventListener('load', resize);
      window.removeEventListener('load', onLoad);
      document.removeEventListener('visibilitychange', sync);
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
      else clearTimeout(idle);
      stop();
    };
  }, [image]);

  const playing = state === 'playing';
  return (
    <>
      <div ref={sky} aria-hidden="true" className="home-sky absolute inset-0 pointer-events-none" />
      <div
        ref={foreground}
        aria-hidden="true"
        className="absolute inset-0 z-[1] pointer-events-none"
      />
      {state !== 'idle' && (
        <button
          type="button"
          aria-label={playing ? 'Pause birds' : 'Resume birds'}
          className="absolute bottom-2 right-2 z-10 grid h-11 w-11 place-items-center text-white/60 hover:text-white focus-visible:text-white"
          onClick={() => toggle.current?.()}
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
            <path d={playing ? 'M3 2h2v10H3zM9 2h2v10H9z' : 'M3 1L12 7 3 13Z'} />
          </svg>
        </button>
      )}
    </>
  );
}

function addCanvas(host: HTMLElement) {
  const canvas = document.createElement('canvas');
  canvas.className = 'h-full w-full';
  host.append(canvas);
  return canvas.transferControlToOffscreen();
}
