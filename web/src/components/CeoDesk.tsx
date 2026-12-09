import { useEffect, useRef, useState } from 'react';
import { kindName, ORDER_EXAMPLES } from '../../../core/src/hearing';
import type { CompanyBook } from '../../../core/src/staff';
import { surname } from '../../../core/src/staff';
import type { Interview, Phase } from '../state';
import { Face } from '../people';

interface Props {
  book: CompanyBook;
  phase: Phase;
  interview: Interview | null;
  onOrder: (text: string) => void;
  onAnswer: (answer: string) => void;
  onFinish: () => void;
  onCancel: () => void;
}

/**
 * 社長の席。PMとチャットで相談して、指示文を作る。
 * ざっくり書けばPMが質問してくれて、答えるたびに指示文が育っていく。
 */
export function CeoDesk({ book, phase, interview, onOrder, onAnswer, onFinish, onCancel }: Props) {
  const [text, setText] = useState('');
  const list = useRef<HTMLDivElement>(null);
  const pm = book.employees.find(e => e.department === 'pm');
  const pmName = pm ? `${surname(pm)}（PM）` : 'PM';
  const current = interview?.current ?? null;
  const talking = phase === 'interview';
  const canType = phase === 'order' || (talking && !!current?.question);
  const draft = current?.draft || interview?.order.brief || '';

  useEffect(() => {
    const el = list.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [interview?.turns.length, current, phase]);

  const send = (value: string) => {
    const v = value.trim();
    if (!v || !canType) return;
    if (phase === 'order') onOrder(v);
    else onAnswer(v);
    setText('');
  };

  return (
    <section data-desk="boss" aria-label="社長の席" className="flex flex-col rounded-3xl border border-line bg-white shadow-sm">
      <div className="flex items-center gap-2 border-b border-line px-4 py-3">
        <Face desk="boss" />
        <div className="min-w-0">
          <h2 className="font-bold leading-tight">社長の席</h2>
          <p className="text-xs text-stone-500">PMとチャットで案件を相談します</p>
        </div>
      </div>

      <div ref={list} aria-live="polite" className="max-h-[28rem] min-h-[14rem] space-y-2.5 overflow-y-auto p-3">
        <Bubble from="pm" name={pmName} employee={pm}>
          どんなものを作りましょう？ざっくりで大丈夫です。足りないところは私から質問します。
        </Bubble>

        {!interview && (
          <div className="rounded-2xl border border-line bg-paper p-3">
            <div className="text-xs font-bold text-stone-600">作れるものの例（押すと入力されます）</div>
            <ul className="mt-2 space-y-1.5">
              {ORDER_EXAMPLES.map(ex => (
                <li key={ex.text}>
                  <button
                    type="button"
                    disabled={!canType}
                    onClick={() => setText(ex.text)}
                    className="flex w-full items-start gap-2 rounded-xl bg-white px-2.5 py-1.5 text-left text-xs shadow-sm hover:bg-violet-50 disabled:opacity-50"
                  >
                    <span className="shrink-0 rounded-md bg-stone-100 px-1.5 py-0.5 text-[10px] font-bold text-stone-600">{kindName(ex.kind)}</span>
                    <span>{ex.text}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {interview && (
          <>
            <Bubble from="boss" name="社長（あなた）">{interview.order.request}</Bubble>
            {interview.turns.map((t, i) => (
              <div key={i} className="space-y-2.5">
                <Bubble from="pm" name={pmName} employee={pm}>{t.question}</Bubble>
                <Bubble from="boss" name="社長（あなた）">{t.answer}</Bubble>
              </div>
            ))}
            {talking && !current && <Bubble from="pm" name={pmName} employee={pm}><span className="text-stone-400">考え中…</span></Bubble>}
            {current?.question && (
              <Bubble from="pm" name={pmName} employee={pm}>
                {current.question}
                {talking && current.choices.length > 0 && (
                  <span className="mt-2 flex flex-wrap gap-1.5">
                    {current.choices.map(c => (
                      <button key={c} type="button" onClick={() => send(c)} className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-pm shadow-sm hover:bg-violet-100">
                        {c}
                      </button>
                    ))}
                  </span>
                )}
              </Bubble>
            )}
            {current?.done && (
              <Bubble from="pm" name={pmName} employee={pm}>
                指示文がまとまりました！これで良ければ「この指示文で相談する」を押してください。
              </Bubble>
            )}
            {draft && (
              <div className="rounded-2xl border border-orange-200 bg-orange-50/40 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-orange-500 px-2 py-0.5 text-xs font-bold text-white">社長からの指示文</span>
                  <span className="text-[11px] text-stone-500">{kindName(interview.order.kind ?? 'web')}・答えた質問 {interview.turns.length}問</span>
                </div>
                <p className="mt-2 text-sm leading-relaxed whitespace-pre-wrap">{draft}</p>
              </div>
            )}
            {!talking && phase !== 'order' && (
              <p className="text-center text-xs text-stone-500">この指示文で、会社が動いています。要件書や進み具合は右の社内チャットで見られます。</p>
            )}
          </>
        )}
      </div>

      <div className="space-y-2 border-t border-line p-3">
        <form
          className="flex gap-2"
          onSubmit={e => {
            e.preventDefault();
            send(text);
          }}
        >
          <textarea
            value={text}
            onChange={e => setText(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send(text);
              }
            }}
            disabled={!canType}
            rows={2}
            maxLength={600}
            aria-label={phase === 'order' ? '作りたいものを書く' : 'PMの質問に答える'}
            placeholder={phase === 'order' ? '例：うちの会社のホームページを作ってほしい' : canType ? '自分の言葉で答える（上のボタンでもOK）' : ''}
            className="min-w-0 flex-1 resize-none rounded-xl border border-line bg-paper px-3 py-2 text-base outline-none focus:border-pm focus:ring-2 focus:ring-pm/20 disabled:opacity-50"
          />
          <button disabled={!canType || !text.trim()} className="rounded-xl bg-ink px-4 text-sm font-bold text-white disabled:opacity-30">
            送る
          </button>
        </form>
        {talking && (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onFinish}
              disabled={!current}
              className={`flex-1 rounded-xl py-2 text-sm font-bold disabled:opacity-40 ${current?.done ? 'bg-pm text-white' : 'border border-line hover:bg-stone-50'}`}
            >
              {current?.done ? 'この指示文で相談する' : 'ここまでの指示文で相談する'}
            </button>
            <button type="button" onClick={onCancel} className="rounded-xl px-3 text-xs text-stone-500 hover:bg-stone-100">やめる</button>
          </div>
        )}
      </div>
    </section>
  );
}

function Bubble({ from, name, employee, children }: {
  from: 'pm' | 'boss'; name: string; employee?: CompanyBook['employees'][number]; children: React.ReactNode;
}) {
  const boss = from === 'boss';
  return (
    <div className={`flex gap-2 ${boss ? 'flex-row-reverse' : ''}`}>
      <Face desk={boss ? 'boss' : 'pm'} employee={boss ? undefined : employee} size="sm" />
      <div className={`min-w-0 max-w-[85%] ${boss ? 'text-right' : ''}`}>
        <div className="text-[11px] font-bold text-stone-500">{name}</div>
        <div className={`mt-0.5 inline-block rounded-2xl px-3 py-2 text-left text-sm leading-relaxed break-words ${boss ? 'rounded-tr-sm bg-ink text-white' : 'rounded-tl-sm bg-violet-50'}`}>
          {children}
        </div>
      </div>
    </div>
  );
}
