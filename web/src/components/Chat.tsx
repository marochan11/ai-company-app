import { useEffect, useRef } from 'react';
import type { ProjectPlan } from '../../../core/src/company';
import { surname, type CompanyBook } from '../../../core/src/staff';
import type { LogEntry, Phase } from '../state';
import { DESKS, Face } from '../people';

interface Props {
  book: CompanyBook;
  log: LogEntry[];
  phase: Phase;
  plan: ProjectPlan | null;
  onApprove: () => void;
  onRedo: () => void;
}

/** 社内チャット。社員どうしのやりとりと、PMの要件書が流れる。 */
export function Chat({ book, log, phase, plan, onApprove, onRedo }: Props) {
  const list = useRef<HTMLOListElement>(null);
  // チャット欄の中だけを一番下まで送る（ページ全体は動かさない）
  useEffect(() => {
    const el = list.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [log.length, phase]);

  const speaker = (l: LogEntry) =>
    l.desk === 'boss' ? undefined
      : book.employees.find(e => e.id === l.employeeId) ?? book.employees.find(e => e.department === l.desk);
  const lastSpec = [...log].reverse().find(l => l.kind === 'spec')?.id;

  return (
    <section aria-label="社内チャット" className="flex h-[min(40rem,80vh)] flex-col rounded-3xl border border-line bg-white shadow-sm lg:sticky lg:top-4">
      <h2 className="border-b border-line px-4 py-3 font-bold">社内チャット</h2>
      <ol ref={list} aria-live="polite" className="flex-1 space-y-3 overflow-y-auto p-4">
        {log.length === 0 && (
          <li className="text-sm text-stone-400">まだ静かです。社長の席から案件を出すと、ここで社員が話し始めます。</li>
        )}
        {log.map(l => {
          const who = speaker(l);
          const name = l.desk === 'boss' ? '社長（あなた）' : who ? `${surname(who)}（${DESKS[l.desk].name}）` : DESKS[l.desk].name;
          return (
            <li key={l.id} className="animate-pop flex gap-2">
              <Face employee={who} desk={l.desk} size="sm" />
              <div className="min-w-0 flex-1">
                <div className={`text-[11px] font-bold ${DESKS[l.desk].text}`}>{name}</div>
                <p
                  className={`mt-0.5 break-words rounded-xl rounded-tl-sm px-3 py-1.5 text-sm leading-relaxed ${
                    l.tone === 'bug' ? 'bg-red-50 text-red-800' : l.tone === 'good' ? 'bg-emerald-50 text-emerald-900' : 'bg-stone-100'
                  }`}
                >
                  {l.text}
                </p>
                {l.kind === 'spec' && plan && (
                  <SpecCard plan={plan} book={book} active={phase === 'review' && l.id === lastSpec} onApprove={onApprove} onRedo={onRedo} />
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function SpecCard({ plan, book, active, onApprove, onRedo }: {
  plan: ProjectPlan; book: CompanyBook; active: boolean; onApprove: () => void; onRedo: () => void;
}) {
  return (
    <div className="mt-2 rounded-2xl border-2 border-pm/30 bg-violet-50/60 p-3 text-sm">
      <div className="text-xs font-bold text-pm">要件書</div>
      <p className="mt-1 font-bold">{plan.spec.summary}</p>
      <ul className="mt-2 space-y-1">
        {plan.spec.requirements.map(r => (
          <li key={r} className="flex gap-1.5"><span className="text-pm">✓</span>{r}</li>
        ))}
      </ul>
      <div className="mt-3 text-xs font-bold text-stone-500">分担</div>
      <ul className="mt-1 space-y-1">
        {plan.tasks.map(t => {
          const e = book.employees.find(x => x.id === t.assignee);
          return (
            <li key={t.id} className="flex items-center gap-1.5">
              <Face employee={e} desk={t.department} size="sm" />
              <span className="min-w-0">
                <span className={`text-xs font-bold ${DESKS[t.department].text}`}>{e ? surname(e) : DESKS[t.department].name}</span>
                <span className="ml-1">{t.title}</span>
              </span>
            </li>
          );
        })}
      </ul>
      {active && (
        <div className="mt-3 flex gap-2">
          <button onClick={onApprove} className="flex-1 rounded-xl bg-ink py-2 font-bold text-white hover:bg-black">この内容で発注する</button>
          <button onClick={onRedo} className="rounded-xl border border-line bg-white px-3 py-2 hover:bg-stone-50">やめる</button>
        </div>
      )}
    </div>
  );
}
