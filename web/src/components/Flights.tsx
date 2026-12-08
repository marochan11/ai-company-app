import { useLayoutEffect, useRef } from 'react';
import type { Handoff } from '../../../core/src/types';

export interface Flight extends Handoff {
  id: number;
  /** 同時に渡すときに重ならないよう、少しずらす（ミリ秒） */
  delay?: number;
}

/** 書類・コード・バグの報告が、席から席へ飛んでいく演出 */
export function Flights({ flights, onDone }: { flights: Flight[]; onDone: (id: number) => void }) {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-40">
      {flights.map(f => <Paper key={f.id} flight={f} onDone={onDone} />)}
    </div>
  );
}

const STYLE: Record<Handoff['kind'], string> = {
  doc: 'bg-white text-ink border border-line',
  code: 'bg-ink text-white',
  bug: 'bg-red-600 text-white',
};

function center(desk: string): { x: number; y: number } | null {
  const el = document.querySelector(`[data-desk="${desk}"]`);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

function Paper({ flight, onDone }: { flight: Flight; onDone: (id: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const a = center(flight.from);
    const b = center(flight.to);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!el || !a || !b || reduce) {
      onDone(flight.id);
      return;
    }
    el.style.left = `${a.x}px`;
    el.style.top = `${a.y}px`;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const anim = el.animate(
      [
        { transform: 'translate(-50%,-50%) scale(.6)', opacity: 0 },
        { transform: `translate(calc(-50% + ${dx * 0.5}px), calc(-50% + ${dy * 0.5 - 40}px)) scale(1.05)`, opacity: 1, offset: 0.5 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.8)`, opacity: 0 },
      ],
      { duration: 1100, delay: flight.delay ?? 0, easing: 'ease-in-out', fill: 'backwards' },
    );
    anim.onfinish = () => onDone(flight.id);
    return () => anim.cancel();
  }, [flight, onDone]);

  return (
    <div ref={ref} className={`absolute rounded-lg px-2.5 py-1 text-xs font-bold whitespace-nowrap shadow-lg ${STYLE[flight.kind]}`}>
      {flight.kind === 'code' ? '</> ' : flight.kind === 'bug' ? '! ' : ''}
      {flight.item}
    </div>
  );
}
