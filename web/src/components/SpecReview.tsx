import type { ProjectPlan } from '../../../core/src/company';
import { Face, PEOPLE } from '../people';

export function SpecReview({ plan, onApprove, onRedo }: { plan: ProjectPlan; onApprove: () => void; onRedo: () => void }) {
  return (
    <section className="animate-pop rounded-3xl border border-line bg-white p-6 shadow-sm">
      <div className="flex items-center gap-3">
        <Face who="pm" />
        <h2 className="text-lg font-bold">要件書（PMがまとめました）</h2>
      </div>
      <p className="mt-4 rounded-xl bg-violet-50 px-4 py-3 font-bold">{plan.spec.summary}</p>
      <h3 className="mt-5 text-sm font-bold text-stone-500">満たすこと</h3>
      <ul className="mt-2 space-y-1.5">
        {plan.spec.requirements.map(r => (
          <li key={r} className="flex gap-2">
            <span className="text-pm">✓</span>
            {r}
          </li>
        ))}
      </ul>
      <h3 className="mt-5 text-sm font-bold text-stone-500">仕事の分担</h3>
      <ul className="mt-2 grid gap-2 sm:grid-cols-2">
        {plan.tasks.map(t => (
          <li key={t.id} className={`flex items-center gap-3 rounded-xl px-3 py-2 ${PEOPLE[t.department].soft}`}>
            <Face who={t.department} size="sm" />
            <span>
              <span className={`block text-xs font-bold ${PEOPLE[t.department].text}`}>{PEOPLE[t.department].name}</span>
              {t.title}
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex flex-col gap-2 sm:flex-row">
        <button onClick={onApprove} className="flex-1 rounded-2xl bg-ink py-3 font-bold text-white hover:bg-black">
          この内容で発注する
        </button>
        <button onClick={onRedo} className="rounded-2xl border border-line px-6 py-3 hover:bg-stone-50">
          案件を出し直す
        </button>
      </div>
    </section>
  );
}
