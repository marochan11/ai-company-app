import type { Order } from './types';

/** PMのヒアリングの質問。選択肢はアプリ側で用意するので、AIのトークンを使わない。 */
export interface HearingQuestion {
  id: string;
  label: string;
  options: string[];
}

export const HEARING_QUESTIONS: HearingQuestion[] = [
  { id: 'genre', label: 'どんなゲームにしますか？', options: ['よける系', 'クイズ', 'クリック連打', 'パズル'] },
  { id: 'difficulty', label: '難しさは？', options: ['やさしい', 'ふつう', 'むずかしい'] },
  { id: 'mood', label: '雰囲気は？', options: ['かわいい', 'かっこいい', 'レトロ'] },
];

/** 案件とヒアリングの答えを、PMに渡す文章にまとめる。 */
export function orderToText(order: Order): string {
  const lines = [`社長からの案件：${order.request.trim()}`];
  for (const q of HEARING_QUESTIONS) {
    const a = order.answers[q.id];
    if (a) lines.push(`${q.label} → ${a}`);
  }
  return lines.join('\n');
}
