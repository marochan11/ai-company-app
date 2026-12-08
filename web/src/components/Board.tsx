import { surname, type CompanyBook } from '../../../core/src/staff';
import type { Task, TaskStatus } from '../../../core/src/types';
import { DESKS, Face } from '../people';

const COLUMNS: { id: string; label: string; match: (t: Task) => boolean }[] = [
  { id: 'todo', label: 'やること', match: t => t.status === 'todo' },
  { id: 'doing', label: '作業中', match: t => t.status === 'doing' && t.department !== 'qa' },
  { id: 'test', label: 'テスト', match: t => t.status === 'review' || (t.status === 'doing' && t.department === 'qa') },
  { id: 'done', label: '完了', match: t => t.status === 'done' },
];

const STATUS_DOT: Record<TaskStatus, string> = {
  todo: 'bg-stone-300', doing: 'bg-amber-400', review: 'bg-sky-400', done: 'bg-emerald-500',
};

/** 壁のホワイトボード（カンバン）。仕事のカードが列を移動していく。 */
export function Board({ book, tasks }: { book: CompanyBook; tasks: Task[] }) {
  return (
    <section aria-label="ホワイトボード" className="@container rounded-3xl border-4 border-stone-200 bg-white p-3 shadow-sm">
      <h2 className="mb-2 px-1 text-sm font-bold text-stone-500">ホワイトボード</h2>
      <div className="grid grid-cols-2 gap-2 @2xl:grid-cols-4">
        {COLUMNS.map(col => {
          const items = tasks.filter(col.match);
          return (
            <div key={col.id} className="min-h-28 rounded-2xl bg-stone-50 p-2">
              <h3 className="mb-2 flex items-center justify-between px-1 text-xs font-bold text-stone-600">
                {col.label}
                <span className="rounded-full bg-white px-2">{items.length}</span>
              </h3>
              <ul className="space-y-2">
                {items.map(t => {
                  const e = book.employees.find(x => x.id === t.assignee);
                  return (
                    <li key={t.id} className="animate-pop rounded-xl border border-line bg-white p-2 shadow-sm">
                      <div className="flex items-center gap-2">
                        <Face employee={e} desk={t.department} size="sm" busy={t.status === 'doing'} />
                        <div className="min-w-0">
                          <div className={`text-[11px] font-bold ${DESKS[t.department].text}`}>{e ? surname(e) : DESKS[t.department].name}</div>
                          <div className="text-sm leading-snug">{t.title}</div>
                        </div>
                        <span className={`ml-auto size-2 shrink-0 rounded-full ${STATUS_DOT[t.status]}`} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}
