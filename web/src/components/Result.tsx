import { useEffect, useRef, useState } from 'react';
import type { OrderKind, ProjectResult } from '../../../core/src/types';
import { blobUrl, listenFrame } from '../sandbox';
import { bugLine } from '../state';
import { Preview } from './Preview';

const HINT: Record<OrderKind, string> = {
  game: 'そのまま遊べます。大きくしたいときはプレビューで。',
  web: 'スクロールして見られます。スマホでの見え方はプレビューで確かめられます。',
  slides: 'クリックしてから、矢印キーかボタンでめくれます。',
  tool: 'そのまま使えます。',
};

const IDEAS: Record<OrderKind, string[]> = {
  game: ['もう少し難しくして', 'ステージを増やして', '色を変えて', '効果音っぽい動きをつけて'],
  web: ['色を変えて', '文字を大きくして', 'よくある質問を足して', 'スマホで見やすくして'],
  slides: ['1枚増やして', '図を入れて', '文字を減らして', '色を変えて'],
  tool: ['入力欄を増やして', '結果をもっと大きく', 'リセットボタンをつけて', '色を変えて'],
};

interface Props {
  result: ProjectResult;
  onRevise: (request: string) => void;
  onNew: () => void;
}

/** 納品物。小さく見る・プレビューで大きく見る・追加注文する。 */
export function Result({ result, onRevise, onNew }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const [preview, setPreview] = useState(false);
  const [request, setRequest] = useState('');
  const version = result.revision ?? 1;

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
  }, [result.html]);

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
    <section className="@container animate-pop rounded-3xl border border-line bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-bold">{result.passed ? '納品されました' : '納品されました（直しきれていない所あり）'}</h2>
        <span className="rounded-full bg-violet-100 px-2 py-0.5 text-xs font-bold text-pm">第{version}版</span>
        <p className="w-full text-sm text-stone-600">{result.spec.summary}</p>
      </div>

      <div className="mt-3 grid gap-4 @3xl:grid-cols-[minmax(0,1fr)_16rem]">
        <div>
          <button
            type="button"
            onClick={() => setPreview(true)}
            className="group relative block w-full overflow-hidden rounded-2xl border border-line text-left"
            aria-label="プレビューで大きく見る"
          >
            <iframe ref={frame} title="できたもの" sandbox="allow-scripts" tabIndex={-1} className="pointer-events-none h-64 w-full bg-white" />
            <span className="absolute inset-0 grid place-items-end bg-gradient-to-t from-ink/50 to-transparent p-3 opacity-90 transition group-hover:opacity-100">
              <span className="rounded-full bg-white px-4 py-2 text-sm font-bold text-ink shadow">プレビューで大きく見る</span>
            </span>
          </button>
          <p className="mt-1.5 text-xs text-stone-500">{HINT[result.kind]}</p>
          {errors.length > 0 && (
            <p className="mt-2 rounded-xl bg-red-50 p-2 text-xs text-red-800">動かしている間にエラーが出ました：{errors.join(' / ')}</p>
          )}
        </div>

        <div className="space-y-3 text-sm">
          <dl className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-stone-100 p-2.5">
              <dt className="text-xs text-stone-500">QAのチェック</dt>
              <dd className="text-xl font-bold">{result.qaRounds}回</dd>
            </div>
            <div className="rounded-xl bg-stone-100 p-2.5">
              <dt className="text-xs text-stone-500">見つけたバグ</dt>
              <dd className="text-xl font-bold">{result.bugsFound.length}件</dd>
            </div>
          </dl>
          {result.bugsFound.length > 0 && (
            <div className="rounded-xl bg-orange-50 p-2.5">
              <div className="text-xs font-bold text-qa">QA部が見つけて直させたバグ</div>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-xs">
                {result.bugsFound.map((b, i) => <li key={i}>{bugLine(b)}</li>)}
              </ul>
            </div>
          )}
          <div className="flex gap-2">
            <button onClick={copy} className="flex-1 rounded-xl border border-line py-2 text-xs hover:bg-stone-50">
              {copied ? 'コピーしました' : 'コードをコピー'}
            </button>
            <button onClick={onNew} className="flex-1 rounded-xl border border-line py-2 text-xs hover:bg-stone-50">
              新しい案件
            </button>
          </div>
        </div>
      </div>

      <form
        className="mt-4 rounded-2xl border-2 border-dashed border-pm/30 bg-violet-50/50 p-3"
        onSubmit={e => {
          e.preventDefault();
          const t = request.trim();
          if (t) {
            onRevise(t);
            setRequest('');
          }
        }}
      >
        <label htmlFor="revise" className="text-sm font-bold">追加注文（ここはこうしたい）</label>
        <p className="text-xs text-stone-500">今のものをもとに、開発部が直してQAがもう一度確かめます。</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {IDEAS[result.kind].map(idea => (
            <button
              key={idea}
              type="button"
              onClick={() => setRequest(r => (r.trim() ? `${r.trim()}。${idea}` : idea))}
              className="rounded-full bg-white px-3 py-1 text-xs text-stone-700 shadow-sm hover:bg-violet-100"
            >
              + {idea}
            </button>
          ))}
        </div>
        <div className="mt-2 flex flex-col gap-2 @md:flex-row">
          <textarea
            id="revise"
            value={request}
            onChange={e => setRequest(e.target.value)}
            rows={2}
            maxLength={400}
            placeholder="例：メニューの値段をもっと大きく、背景をクリーム色にして"
            className="min-w-0 flex-1 resize-none rounded-xl border border-line bg-white px-3 py-2 text-base outline-none focus:border-pm focus:ring-2 focus:ring-pm/20"
          />
          <button disabled={!request.trim()} className="rounded-xl bg-pm px-5 py-2 font-bold text-white disabled:opacity-40">
            追加注文する
          </button>
        </div>
      </form>

      {preview && <Preview html={result.html} title={result.spec.summary} onClose={() => setPreview(false)} />}
    </section>
  );
}
