import type { Desk } from '../../core/src/types';
import { surname, type Employee } from '../../core/src/staff';

/** 部署ごとの色。Tailwindのクラスはそのまま書いておかないと消されるので、ここにまとめる。 */
export const DESKS: Record<Desk, { name: string; bg: string; text: string; ring: string; zone: string; pill: string }> = {
  boss: { name: '社長', bg: 'bg-boss', text: 'text-boss', ring: 'ring-boss', zone: 'bg-stone-100', pill: 'bg-boss text-white' },
  pm: { name: 'PM', bg: 'bg-pm', text: 'text-pm', ring: 'ring-pm', zone: 'bg-violet-50', pill: 'bg-pm text-white' },
  planning: { name: '企画部', bg: 'bg-planning', text: 'text-amber-700', ring: 'ring-planning', zone: 'bg-amber-50', pill: 'bg-planning text-ink' },
  design: { name: 'デザイン部', bg: 'bg-design', text: 'text-design', ring: 'ring-design', zone: 'bg-pink-50', pill: 'bg-design text-white' },
  dev: { name: '開発部', bg: 'bg-dev', text: 'text-dev', ring: 'ring-dev', zone: 'bg-blue-50', pill: 'bg-dev text-white' },
  qa: { name: 'QA部', bg: 'bg-qa', text: 'text-qa', ring: 'ring-qa', zone: 'bg-orange-50', pill: 'bg-qa text-white' },
  hr: { name: '人事部', bg: 'bg-hr', text: 'text-emerald-700', ring: 'ring-hr', zone: 'bg-emerald-50', pill: 'bg-hr text-white' },
};

type Size = 'sm' | 'md' | 'lg';
const DIM: Record<Size, string> = { sm: 'size-7 text-xs', md: 'size-10 text-base', lg: 'size-16 text-2xl' };

/** 社員の顔（名字の1文字目）。社長は「社」。 */
export function Face({ employee, desk, size = 'md', busy = false }: { employee?: Employee; desk: Desk; size?: Size; busy?: boolean }) {
  const label = employee ? surname(employee).slice(0, 1) : desk === 'boss' ? '社' : DESKS[desk].name.slice(0, 1);
  return (
    <span
      aria-hidden
      className={`${DIM[size]} ${DESKS[desk].bg} ${busy ? 'animate-bob' : ''} inline-grid shrink-0 place-items-center rounded-full font-bold text-white shadow-sm ring-2 ring-white`}
    >
      {label}
    </span>
  );
}
