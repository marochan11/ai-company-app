import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { blobUrl, listenFrame } from '../sandbox';

const DEVICES = [
  { id: 'pc', name: 'パソコン', width: '100%' },
  { id: 'tablet', name: 'タブレット', width: '768px' },
  { id: 'phone', name: 'スマホ', width: '375px' },
] as const;

type DeviceId = (typeof DEVICES)[number]['id'];

/**
 * できたものを大きく見るプレビュー。PC・タブレット・スマホの幅を切り替えられる。
 * 中身は隔離した小窓（sandbox）で動かす。
 */
export function Preview({ html, title, onClose }: { html: string; title: string; onClose: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [device, setDevice] = useState<DeviceId>('pc');
  const [reload, setReload] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    const f = frame.current;
    if (!f) return;
    setErrors([]);
    const url = blobUrl(html);
    const stop = listenFrame(f, m => {
      if (m.type === 'error' && m.message) setErrors(e => (e.includes(m.message!) ? e : [...e, m.message!]));
    });
    f.src = url;
    return () => {
      stop();
      URL.revokeObjectURL(url);
    };
  }, [html, reload]);

  const width = DEVICES.find(d => d.id === device)!.width;

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`プレビュー：${title}`} className="fixed inset-0 z-50 flex flex-col bg-stone-800/95">
      <div className="flex flex-wrap items-center gap-2 bg-stone-900 px-3 py-2 text-white">
        <span className="mr-2 min-w-0 truncate text-sm font-bold">プレビュー：{title}</span>
        <div role="radiogroup" aria-label="画面の幅" className="flex gap-1 rounded-lg bg-stone-700 p-1">
          {DEVICES.map(d => (
            <button
              key={d.id}
              role="radio"
              aria-checked={device === d.id}
              onClick={() => setDevice(d.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-bold ${device === d.id ? 'bg-white text-ink' : 'text-stone-200 hover:bg-stone-600'}`}
            >
              {d.name}
            </button>
          ))}
        </div>
        <button onClick={() => setReload(n => n + 1)} className="rounded-lg px-3 py-1.5 text-xs font-bold text-stone-200 hover:bg-stone-700">最初から</button>
        <button ref={closeRef} onClick={onClose} className="ml-auto rounded-lg bg-white px-4 py-1.5 text-sm font-bold text-ink">閉じる</button>
      </div>
      {errors.length > 0 && (
        <p className="bg-red-100 px-3 py-1.5 text-xs text-red-800">動かしている間にエラーが出ました：{errors.join(' / ')}</p>
      )}
      <div className="flex min-h-0 flex-1 justify-center overflow-auto p-3">
        <iframe
          ref={frame}
          title={`プレビュー：${title}`}
          sandbox="allow-scripts"
          style={{ width, maxWidth: '100%' }}
          className="h-full min-h-[24rem] rounded-xl bg-white shadow-2xl transition-[width] duration-300"
        />
      </div>
    </div>,
    document.body,
  );
}
