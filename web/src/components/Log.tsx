import { useEffect, useRef } from 'react';
import type { LogEntry } from '../state';
import { Face, PEOPLE } from '../people';

/** 社内チャット。社員どうしのやりとりが流れる。 */
export function Log({ log }: { log: LogEntry[] }) {
  const list = useRef<HTMLOListElement>(null);
  // チャット欄の中だけを一番下まで送る（ページ全体は動かさない）
  useEffect(() => {
    const el = list.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [log.length]);

  return (
    <section aria-label="社内チャット" className="flex h-full max-h-[32rem] flex-col rounded-2xl border border-line bg-white">
      <h3 className="border-b border-line px-4 py-2.5 text-sm font-bold">社内チャット</h3>
      <ol ref={list} aria-live="polite" className="flex-1 space-y-3 overflow-y-auto p-4">
        {log.map(l => (
          <li key={l.id} className="animate-pop flex gap-2">
            <Face who={l.who} size="sm" />
            <div className="min-w-0">
              <div className={`text-[11px] font-bold ${PEOPLE[l.who].text}`}>{PEOPLE[l.who].name}</div>
              <p
                className={`mt-0.5 break-words rounded-xl rounded-tl-sm px-3 py-1.5 text-sm leading-relaxed ${
                  l.tone === 'bug' ? 'bg-red-50 text-red-800' : l.tone === 'good' ? 'bg-emerald-50 text-emerald-900' : 'bg-stone-100'
                }`}
              >
                {l.text}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
