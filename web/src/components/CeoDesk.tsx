import { useState } from 'react';
import { HEARING_BY_KIND, ORDER_KINDS } from '../../../core/src/hearing';
import type { Order, OrderKind } from '../../../core/src/types';
import { Face } from '../people';


/** 社長の席。ここから案件を出す。 */
export function CeoDesk({ busy, onOrder }: { busy: boolean; onOrder: (order: Order) => void }) {
  const [request, setRequest] = useState('');
  const [kind, setKind] = useState<OrderKind>('game');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const current = ORDER_KINDS.find(k => k.id === kind)!;
  const ready = request.trim().length > 0 && !busy;

  return (
    <section data-desk="boss" aria-label="社長の席" className="rounded-3xl border border-line bg-white p-4 shadow-sm">
      <div className="flex items-center gap-2">
        <Face desk="boss" />
        <div>
          <h2 className="font-bold leading-tight">社長の席</h2>
          <p className="text-xs text-stone-500">{busy ? 'いまは社員が作業中です' : 'PMに案件を出しましょう'}</p>
        </div>
      </div>
      <form
        className="mt-3 space-y-3"
        onSubmit={e => {
          e.preventDefault();
          if (ready) onOrder({ kind, request: request.trim(), answers });
        }}
      >
        <div role="radiogroup" aria-label="作るもの" className="grid grid-cols-4 gap-1 rounded-xl bg-stone-100 p-1">
          {ORDER_KINDS.map(k => (
            <button
              key={k.id}
              type="button"
              role="radio"
              aria-checked={kind === k.id}
              disabled={busy}
              onClick={() => {
                if (k.id === kind) return;
                setKind(k.id);
                setAnswers({});
                setRequest('');
              }}
              className={`rounded-lg py-1.5 text-xs font-bold transition disabled:opacity-40 ${
                kind === k.id ? 'bg-white text-ink shadow-sm' : 'text-stone-500 hover:text-ink'
              }`}
            >
              {k.name}
            </button>
          ))}
        </div>
        <label className="block">
          <span className="sr-only">案件の内容</span>
          <textarea
            value={request}
            onChange={e => setRequest(e.target.value)}
            rows={2}
            maxLength={400}
            disabled={busy}
            placeholder={`どんな${current.name}を作る？ 例：${current.examples[0]}`}
            className="w-full resize-none rounded-xl border border-line bg-paper px-3 py-2 text-base outline-none focus:border-pm focus:ring-2 focus:ring-pm/20 disabled:opacity-50"
          />
        </label>
        <div className="flex flex-wrap gap-1.5">
          {current.examples.map(ex => (
            <button
              key={ex}
              type="button"
              disabled={busy}
              onClick={() => setRequest(ex)}
              className="rounded-full border border-dashed border-line px-2.5 py-0.5 text-xs text-stone-600 hover:border-pm hover:text-pm disabled:opacity-40"
            >
              {ex}
            </button>
          ))}
        </div>
        {HEARING_BY_KIND[kind].map(q => (
          <fieldset key={q.id} disabled={busy}>
            <legend className="text-xs font-bold text-stone-600">{q.label}</legend>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {q.options.map(opt => {
                const on = answers[q.id] === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setAnswers(a => ({ ...a, [q.id]: on ? '' : opt }))}
                    className={`rounded-full px-3 py-1 text-xs transition disabled:opacity-40 ${
                      on ? 'bg-pm text-white shadow' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </fieldset>
        ))}
        <button
          type="submit"
          disabled={!ready}
          className="w-full rounded-2xl bg-ink py-3 font-bold text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-30"
        >
          {busy ? '作業中…' : 'PMに相談する'}
        </button>
      </form>
    </section>
  );
}
