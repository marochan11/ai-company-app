import { useEffect, useRef, useState } from 'react';
import type { ProjectResult } from '../../../core/src/types';
import { blobUrl, listenFrame } from '../sandbox';
import { bugLine } from '../state';
import type { OrderKind } from '../../../core/src/types';

const HINT: Record<OrderKind, string> = {
  game: '下の画面でそのまま遊べます。',
  web: '下の画面でスクロールして見られます。',
  slides: '下の画面をクリックしてから、矢印キーかボタンでめくれます。',
  tool: '下の画面でそのまま使えます。',
};

/** 納品物。隔離した小窓でそのまま遊べる。 */
export function Result({ result, onNew }: { result: ProjectResult; onNew: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const f = frame.current;
    if (!f) return;
    setErrors([]);
    const url = blobUrl(result.html);
    const stop = listenFrame(f, m => {
      if (m.type === 'error' && m.message) setErrors(e => (e.includes(m.message!) ? e : [...e, m.message!]));
    });
    f.src = url;
    return () => {
      stop();
      URL.revokeObjectURL(url);
    };
  }, [result.html, reload]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(result.html);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="@container animate-pop rounded-3xl border border-line bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-lg font-bold">{result.passed ? '🎉 納品されました' : '納品されました（直しきれていない所あり）'}</h2>
        <span className="text-sm text-stone-500">{result.spec.summary}</span>
        <p className="w-full text-xs text-stone-500">{HINT[result.kind]}</p>
      </div>

      <div className="mt-4 grid gap-4 @3xl:grid-cols-[minmax(0,1fr)_15rem]">
        <div className="overflow-hidden rounded-2xl border border-line">
          <iframe ref={frame} title="できたもの" sandbox="allow-scripts" className="h-[26rem] w-full bg-white" />
        </div>
        <div className="space-y-3 text-sm">
          <dl className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-stone-100 p-3">
              <dt className="text-xs text-stone-500">QAのチェック</dt>
              <dd className="text-2xl font-bold">{result.qaRounds}回</dd>
            </div>
            <div className="rounded-xl bg-stone-100 p-3">
              <dt className="text-xs text-stone-500">見つけたバグ</dt>
              <dd className="text-2xl font-bold">{result.bugsFound.length}件</dd>
            </div>
          </dl>
          {result.bugsFound.length > 0 && (
            <div className="rounded-xl bg-orange-50 p-3">
              <div className="text-xs font-bold text-qa">QA部が見つけて直させたバグ</div>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-xs">
                {result.bugsFound.map((b, i) => <li key={i}>{bugLine(b)}</li>)}
              </ul>
            </div>
          )}
          {errors.length > 0 && (
            <div className="rounded-xl bg-red-50 p-3 text-xs text-red-800">
              遊んでいる間にエラーが出ました：{errors.join(' / ')}
            </div>
          )}
          <div className="flex flex-col gap-2">
            <button onClick={() => setReload(n => n + 1)} className="rounded-xl border border-line py-2 hover:bg-stone-50">
              最初から遊ぶ
            </button>
            <button onClick={copy} className="rounded-xl border border-line py-2 hover:bg-stone-50">
              {copied ? 'コピーしました' : 'コードをコピー'}
            </button>
            <button onClick={onNew} className="rounded-xl bg-ink py-2.5 font-bold text-white hover:bg-black">
              新しい案件を出す
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
