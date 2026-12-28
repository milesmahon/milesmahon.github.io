import { useEffect, useRef, useState } from 'react';

export function SkyFlock() {
  const sky = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const worker = useRef<Worker | null>(null);

  useEffect(() => {
    const host = sky.current!;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } })
      .connection;
    if (
      !window.Worker ||
      !HTMLCanvasElement.prototype.transferControlToOffscreen ||
      !window.ResizeObserver ||
      connection?.saveData
    )
      return;

    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let loaded = document.readyState === 'complete';
    let idle = 0;
    const observer = new ResizeObserver(resize);

    function resize() {
      worker.current?.postMessage({
        width: host.clientWidth,
        height: host.clientHeight,
        scale: Math.min(devicePixelRatio, 2),
      });
    }

    function stop() {
      worker.current?.terminate();
      worker.current = null;
      observer.disconnect();
      host.replaceChildren();
      setReady(false);
    }

    function start() {
      idle = 0;
      if (document.hidden || motion.matches || worker.current) return;
      try {
        const canvas = document.createElement('canvas');
        canvas.className = 'h-full w-full';
        const surface = canvas.transferControlToOffscreen();
        const thread = new Worker(new URL('./flock.worker.ts', import.meta.url), {
          type: 'module',
        });
        worker.current = thread;
        thread.onerror = stop;
        thread.onmessage = () => setReady(true);
        host.append(canvas);
        thread.postMessage({ surface, paused: pausedRef.current }, [surface]);
        observer.observe(host);
      } catch {
        stop();
      }
    }

    function sync() {
      if (motion.matches) stop();
      else if (worker.current)
        worker.current.postMessage({ paused: document.hidden || pausedRef.current });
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

    sync();
    window.addEventListener('load', onLoad);
    document.addEventListener('visibilitychange', sync);
    motion.addEventListener('change', sync);
    return () => {
      window.removeEventListener('load', onLoad);
      document.removeEventListener('visibilitychange', sync);
      motion.removeEventListener('change', sync);
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
      else clearTimeout(idle);
      stop();
    };
  }, []);

  return (
    <>
      <div
        ref={sky}
        aria-hidden="true"
        className={`home-sky absolute inset-x-0 top-0 bottom-[56%] pointer-events-none transition-opacity duration-700 ${ready ? 'opacity-100' : 'opacity-0'}`}
      />
      {ready && (
        <button
          type="button"
          aria-label={paused ? 'Resume birds' : 'Pause birds'}
          className="absolute bottom-2 right-2 z-10 grid h-11 w-11 place-items-center text-white/60 hover:text-white focus-visible:text-white"
          onClick={() => {
            pausedRef.current = !paused;
            setPaused(!paused);
            worker.current?.postMessage({ paused: !paused });
          }}
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
            <path d={paused ? 'M3 1L12 7 3 13Z' : 'M3 2h2v10H3zM9 2h2v10H9z'} />
          </svg>
        </button>
      )}
    </>
  );
}
