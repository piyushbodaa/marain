import { useRef, useState } from 'react';
import { Play, ZoomIn } from 'lucide-react';
import type { Visual } from '../types/curriculum';

export function VisualExample({ example }: { example: Visual }) {
  const { id, seconds, caption, alt, source, reference } = example;
  const poster = `./media/${id}.webp`;
  const zoom = useRef<HTMLDialogElement>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);

  return (
    <figure className="relative mx-auto my-4 max-w-2xl overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
      {playing ? (
        <video
          className="aspect-[2/1] w-full"
          src={`./media/${id}.mp4`}
          poster={poster}
          aria-label={alt}
          controls
          playsInline
          autoPlay
          onPlay={(event) => {
            document.querySelectorAll('figure video').forEach(v => {
              if (v instanceof HTMLVideoElement && v !== event.currentTarget) v.pause();
            });
          }}
          onEnded={() => setPlaying(false)}
          onError={() => { setPlaying(false); setFailed(true); }}
        />
      ) : (
        <img src={poster} alt={alt} width="1280" height="640" className="w-full" loading="lazy" />
      )}
      <figcaption className="flex flex-wrap items-center gap-2 p-2 pl-3 text-sm">
        <span className="mr-auto flex-1 basis-44">
          {caption}
          <span className="mt-1 block text-xs text-emerald-800 dark:text-emerald-300">
            {reference?.startsWith('https://') ? (
              <a className="relative z-10 underline underline-offset-2" href={reference} target="_blank" rel="noopener noreferrer">
                {source} <span aria-hidden="true">↗</span>
              </a>
            ) : source}
          </span>
        </span>
        {failed && <span>Video unavailable</span>}
        {seconds && !playing && !failed && (
          <button
            className="flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3 py-2 font-semibold text-white after:absolute after:inset-0 hover:bg-emerald-700"
            onClick={() => setPlaying(true)}
          >
            <Play size={15} /> Play demo · {seconds}s
          </button>
        )}
        <button
          aria-label="Enlarge image"
          className="relative rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
          onClick={() => zoom.current?.showModal()}
        >
          <ZoomIn size={19} />
        </button>
      </figcaption>
      <dialog
        ref={zoom}
        className="max-h-[92vh] max-w-[94vw] cursor-zoom-out rounded-xl backdrop:bg-black/75"
        aria-label="Enlarged example"
        onClick={() => zoom.current?.close()}
      >
        <img src={poster} alt={alt} className="max-h-[90vh] object-contain" loading="lazy" />
      </dialog>
    </figure>
  );
}

export function ReviewExample({ example }: { example: Visual }) {
  return (
    <details className="mt-2" onToggle={e => {
      if (!e.currentTarget.open) e.currentTarget.querySelector('video')?.pause();
    }}>
      <summary className="cursor-pointer font-semibold">See a visual example</summary>
      <VisualExample example={example} />
    </details>
  );
}
