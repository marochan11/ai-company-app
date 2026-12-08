import type { Task } from '../../../core/src/types';
import type { LogEntry, Phase } from '../state';
import { Face, PEOPLE } from '../people';

type Who = Exclude<LogEntry['who'], 'boss'>;
const STAFF: Who[] = ['pm', 'planning', 'design', 'dev', 'qa'];

/** オフィスのフロア。社員ごとに、いまの様子と最後のひとことを出す。 */
export function Floor({ phase, tasks, log }: { phase: Phase; tasks: Task[]; log: LogEntry[] }) {
  const busy = (who: Who) =>
    who === 'pm' ? phase === 'planning' : tasks.some(t => t.department === who && t.status === 'doing');
  const lastLine = (who: Who) => [...log].reverse().find(l => l.who === who);

  return (
    <section aria-label="オフィス" className="grid grid-cols-2 gap-3 sm:grid-cols-5">
      {STAFF.map(who => {
        const isBusy = busy(who);
        const has = who === 'pm' || tasks.some(t => t.department === who);
        const line = lastLine(who);
        return (
          <div
            key={who}
            className={`rounded-2xl border bg-white p-3 transition ${
              isBusy ? `border-transparent ring-2 ${PEOPLE[who].ring} shadow-md` : 'border-line'
            } ${has ? '' : 'opacity-40'}`}
          >
            <div className="flex items-center gap-2">
              <Face who={who} busy={isBusy} />
              <div>
                <div className="text-sm font-bold">{PEOPLE[who].name}</div>
                <div className={`text-xs ${isBusy ? PEOPLE[who].text : 'text-stone-400'}`}>
                  {isBusy ? '作業中…' : has ? '待機中' : '今回はお休み'}
                </div>
              </div>
            </div>
            <p className="mt-2 line-clamp-2 min-h-[2.5em] text-xs leading-snug text-stone-600">{line?.text ?? ''}</p>
          </div>
        );
      })}
    </section>
  );
}
