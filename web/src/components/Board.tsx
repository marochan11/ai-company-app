import type { Task, TaskStatus } from '../../../core/src/types';
import { Face, PEOPLE } from '../people';

const COLUMNS: { id: string; label: string; match: (t: Task) => boolean }[] = [
  { id: 'todo', label: 'やること', match: t => t.status === 'todo' },
  { id: 'doing', label: '作業中', match: t => t.status === 'doing' && t.department !== 'qa' },
  { id: 'test', label: 'テスト', match: t => t.status === 'review' || (t.status === 'doing' && t.department === 'qa') },
  { id: 'done', label: '完了', match: t => t.status === 'done' },
];

const STATUS_DOT: Record<TaskStatus, string> = {
  todo: 'bg-stone-300', doing: 'bg-amber-400', review: 'bg-sky-400', done: 'bg-emerald-500',
};

/** カンバンボード。仕事のカードが列を移動していく。 */
export function Board({ tasks }: { tasks: Task[] }) {
  return (
    <section aria-label="カンバン" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {COLUMNS.map(col => {
        const items = tasks.filter(col.match);
        return (
          <div key={col.id} className="min-h-40 rounded-2xl bg-stone-100/70 p-3">
            <h3 className="mb-2 flex items-center justify-between text-sm font-bold text-stone-600">
              {col.label}
              <span className="rounded-full bg-white px-2 text-xs">{items.length}</span>
            </h3>
            <ul className="space-y-2">
              {items.map(t => (
                <li key={t.id} className="animate-pop rounded-xl border border-line bg-white p-2.5 shadow-sm">
                  <div className="flex items-center gap-2">
                    <Face who={t.department} size="sm" busy={t.status === 'doing'} />
                    <div className="min-w-0">
                      <div className={`text-[11px] font-bold ${PEOPLE[t.department].text}`}>{PEOPLE[t.department].name}</div>
                      <div className="text-sm leading-snug">{t.title}</div>
                    </div>
                    <span className={`ml-auto size-2 shrink-0 rounded-full ${STATUS_DOT[t.status]}`} />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
