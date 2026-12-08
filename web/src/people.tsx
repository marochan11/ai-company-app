import type { LogEntry } from './state';

type Who = LogEntry['who'];

/** 部署ごとの色と顔。Tailwindのクラスはそのまま書いておかないと消されるので、ここにまとめる。 */
export const PEOPLE: Record<Who, { name: string; face: string; bg: string; text: string; ring: string; soft: string }> = {
  boss: { name: '社長（あなた）', face: '社', bg: 'bg-boss', text: 'text-boss', ring: 'ring-boss', soft: 'bg-stone-100' },
  pm: { name: 'PM', face: 'PM', bg: 'bg-pm', text: 'text-pm', ring: 'ring-pm', soft: 'bg-violet-50' },
  planning: { name: '企画部', face: '企', bg: 'bg-planning', text: 'text-amber-700', ring: 'ring-planning', soft: 'bg-amber-50' },
  design: { name: 'デザイン部', face: 'デ', bg: 'bg-design', text: 'text-design', ring: 'ring-design', soft: 'bg-pink-50' },
  dev: { name: '開発部', face: '開', bg: 'bg-dev', text: 'text-dev', ring: 'ring-dev', soft: 'bg-blue-50' },
  qa: { name: 'QA部', face: 'QA', bg: 'bg-qa', text: 'text-qa', ring: 'ring-qa', soft: 'bg-orange-50' },
};

export function Face({ who, size = 'md', busy = false }: { who: Who; size?: 'sm' | 'md' | 'lg'; busy?: boolean }) {
  const p = PEOPLE[who];
  const dim = size === 'sm' ? 'size-7 text-[11px]' : size === 'lg' ? 'size-14 text-lg' : 'size-10 text-sm';
  return (
    <span
      aria-hidden
      className={`${dim} ${p.bg} ${busy ? 'animate-bob' : ''} inline-grid shrink-0 place-items-center rounded-full font-bold text-white shadow-sm`}
    >
      {p.face}
    </span>
  );
}
