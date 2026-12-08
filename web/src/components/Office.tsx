import { surname, type CompanyBook, type Employee, type StaffDepartment } from '../../../core/src/staff';
import type { Task } from '../../../core/src/types';
import type { Phase } from '../state';
import { DESKS, Face } from '../people';

interface Props {
  book: CompanyBook;
  phase: Phase;
  tasks: Task[];
  onOpen: (employee: Employee) => void;
}

type Status = 'busy' | 'assigned' | 'idle';

/** 上から見たオフィス。部署ごとに床の色を分け、真ん中にPMの会議テーブルを置く。 */
export function Office({ book, phase, tasks, onOpen }: Props) {
  const statusOf = (e: Employee): Status => {
    if (e.department === 'pm') return phase === 'planning' ? 'busy' : phase === 'review' || phase === 'working' ? 'assigned' : 'idle';
    const mine = tasks.filter(t => t.assignee === e.id);
    if (mine.some(t => t.status === 'doing')) return 'busy';
    return mine.length > 0 && phase !== 'done' && phase !== 'order' ? 'assigned' : 'idle';
  };
  const staff = (d: StaffDepartment) => book.employees.filter(e => e.department === d);
  const zone = (d: Exclude<StaffDepartment, 'pm'>) => (
    <Zone key={d} desk={d} people={staff(d)} statusOf={statusOf} onOpen={onOpen} />
  );

  return (
    <section aria-label="オフィス" className="relative rounded-3xl border border-line bg-white/70 p-3 shadow-sm">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {zone('planning')}
        <div data-desk="pm" className="order-first col-span-2 grid place-items-center rounded-2xl p-2 md:order-none md:col-span-1">
          <div className="grid w-full max-w-60 place-items-center rounded-[2rem] border-2 border-dashed border-pm/40 bg-violet-50 px-3 py-4">
            <span className={`rounded-full px-3 py-0.5 text-xs font-bold ${DESKS.pm.pill}`}>企画会議テーブル</span>
            <div className="mt-2 flex flex-wrap justify-center gap-2">
              {staff('pm').map(e => (
                <DeskCard key={e.id} employee={e} status={statusOf(e)} onOpen={onOpen} />
              ))}
            </div>
          </div>
        </div>
        {zone('design')}
        {zone('dev')}
        {zone('hr')}
        {zone('qa')}
      </div>
    </section>
  );
}

function Zone({ desk, people, statusOf, onOpen }: {
  desk: Exclude<StaffDepartment, 'pm'>;
  people: Employee[];
  statusOf: (e: Employee) => Status;
  onOpen: (e: Employee) => void;
}) {
  return (
    <div data-desk={desk} className={`rounded-2xl p-2.5 ${DESKS[desk].zone}`}>
      <span className={`inline-block rounded-full px-3 py-0.5 text-xs font-bold ${DESKS[desk].pill}`}>{DESKS[desk].name}</span>
      <div className="mt-2 grid gap-2">
        {people.map(e => (
          <DeskCard key={e.id} employee={e} status={statusOf(e)} onOpen={onOpen} />
        ))}
      </div>
    </div>
  );
}

const STATUS_TEXT: Record<Status, string> = { busy: '作業中…', assigned: '今回の担当', idle: '待機中' };

function DeskCard({ employee, status, onOpen }: { employee: Employee; status: Status; onOpen: (e: Employee) => void }) {
  const d = DESKS[employee.department];
  return (
    <button
      type="button"
      onClick={() => onOpen(employee)}
      aria-label={`${employee.name}（${employee.role}）${STATUS_TEXT[status]}。プロフィールを開く`}
      className={`flex w-full min-w-0 items-center gap-2 rounded-xl bg-white px-2 py-1.5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
        status === 'busy' ? `ring-2 ${d.ring}` : ''
      }`}
    >
      <Face employee={employee} desk={employee.department} busy={status === 'busy'} />
      <span className="min-w-0">
        <span className="block truncate text-sm font-bold">{surname(employee)}<span className="ml-1 text-xs font-normal text-stone-500">{employee.name.split(/[\s　]/)[1] ?? ''}</span></span>
        <span className={`block truncate text-[11px] ${status === 'idle' ? 'text-stone-400' : d.text}`}>
          {status === 'busy' && <Dots />}
          {STATUS_TEXT[status]}・{employee.role.replace(/（.*）/, '')}
        </span>
      </span>
    </button>
  );
}

function Dots() {
  return (
    <span aria-hidden className="mr-1 inline-flex gap-0.5 align-middle">
      {[0, 1, 2].map(i => (
        <span key={i} className="size-1 animate-bounce rounded-full bg-current" style={{ animationDelay: `${i * 120}ms` }} />
      ))}
    </span>
  );
}
