import { useState } from 'react';
import { HEARING_QUESTIONS } from '../../../core/src/hearing';
import type { Order } from '../../../core/src/types';
import { Face } from '../people';

const EXAMPLES = ['10秒でどれだけ押せるか競うゲーム', '落ちてくる星をよけるゲーム', '動物の名前当てクイズ'];

export function OrderForm({ onOrder }: { onOrder: (order: Order) => void }) {
  const [request, setRequest] = useState('');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const ready = request.trim().length > 0;

  return (
    <section className="animate-pop mx-auto max-w-2xl rounded-3xl border border-line bg-white p-6 shadow-sm sm:p-8">
      <div className="flex items-start gap-3">
        <Face who="pm" size="lg" />
        <div className="rounded-2xl rounded-tl-sm bg-violet-50 px-4 py-3 leading-relaxed">
          社長、おつかれさまです！どんなものを作りましょう？
          <br />
          ざっくりで大丈夫です。あとは各部署で分担して作ります。
        </div>
      </div>

      <form
        className="mt-6 space-y-6"
        onSubmit={e => {
          e.preventDefault();
          if (ready) onOrder({ request: request.trim(), answers });
        }}
      >
        <label className="block">
          <span className="text-sm font-bold">案件の内容</span>
          <textarea
            value={request}
            onChange={e => setRequest(e.target.value)}
            rows={3}
            maxLength={400}
            placeholder="例：10秒でどれだけ押せるか競うゲーム"
            className="mt-2 w-full resize-none rounded-xl border border-line bg-paper px-4 py-3 outline-none focus:border-pm focus:ring-2 focus:ring-pm/20"
          />
        </label>
        <div className="-mt-3 flex flex-wrap gap-2">
          {EXAMPLES.map(ex => (
            <button
              key={ex}
              type="button"
              onClick={() => setRequest(ex)}
              className="rounded-full border border-dashed border-line px-3 py-1 text-xs text-stone-600 hover:border-pm hover:text-pm"
            >
              {ex}
            </button>
          ))}
        </div>

        {HEARING_QUESTIONS.map(q => (
          <fieldset key={q.id}>
            <legend className="text-sm font-bold">
              {q.label} <span className="font-normal text-stone-500">（えらばなくてもOK）</span>
            </legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {q.options.map(opt => {
                const on = answers[q.id] === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setAnswers(a => ({ ...a, [q.id]: on ? '' : opt }))}
                    className={`rounded-full px-4 py-1.5 text-sm transition ${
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
          className="w-full rounded-2xl bg-ink py-3.5 font-bold text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-30"
        >
          PMに相談する
        </button>
      </form>
    </section>
  );
}
