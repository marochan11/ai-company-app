import type { Order, OrderKind } from './types';

/** PMのヒアリングの質問。選択肢はアプリ側で用意するので、AIのトークンを使わない。 */
export interface HearingQuestion {
  id: string;
  label: string;
  options: string[];
}

/** 作れるもの。どれも1つのHTMLで、その場で動かしてQAが確かめられる。 */
export const ORDER_KINDS: { id: OrderKind; name: string; examples: string[] }[] = [
  { id: 'game', name: 'ゲーム', examples: ['10秒でどれだけ押せるか競うゲーム', '落ちてくる星をよけるゲーム', '動物の名前当てクイズ'] },
  { id: 'web', name: 'Webページ', examples: ['パン屋さんのお店のページ', 'エンジニア志望の自己紹介ページ', '文化祭のイベント告知ページ'] },
  { id: 'slides', name: 'プレゼン', examples: ['AIのチーム開発を紹介する発表', '新しい部活を作る企画の提案', '夏休みの自由研究の発表'] },
  { id: 'tool', name: 'ツール', examples: ['割り勘の計算機', 'ポモドーロのタイマー', '今日のごはんを決めるルーレット'] },
];

export const HEARING_BY_KIND: Record<OrderKind, HearingQuestion[]> = {
  game: [
    { id: 'genre', label: 'どんなゲームにしますか？', options: ['よける系', 'クイズ', 'クリック連打', 'パズル'] },
    { id: 'difficulty', label: '難しさは？', options: ['やさしい', 'ふつう', 'むずかしい'] },
    { id: 'mood', label: '雰囲気は？', options: ['かわいい', 'かっこいい', 'レトロ'] },
  ],
  web: [
    { id: 'purpose', label: 'なんのページですか？', options: ['お店', '自己紹介', 'イベント告知', '商品紹介'] },
    { id: 'mood', label: '雰囲気は？', options: ['あたたかい', 'かわいい', 'かっこいい', 'シンプル'] },
  ],
  slides: [
    { id: 'purpose', label: 'どんな場で使いますか？', options: ['発表', '授業', '企画の提案', '自己紹介'] },
    { id: 'length', label: '枚数は？', options: ['3枚', '5枚', '8枚'] },
    { id: 'mood', label: '雰囲気は？', options: ['シンプル', 'ポップ', 'かっこいい'] },
  ],
  tool: [
    { id: 'type', label: 'どんなツールですか？', options: ['計算', 'タイマー', 'ランダム', '練習・学習'] },
    { id: 'mood', label: '雰囲気は？', options: ['シンプル', 'かわいい', 'かっこいい'] },
  ],
};

/** ゲームのヒアリング（以前からの名前） */
export const HEARING_QUESTIONS = HEARING_BY_KIND.game;

export const kindOf = (order: Order): OrderKind => order.kind ?? 'game';
export const kindName = (kind: OrderKind): string => ORDER_KINDS.find(k => k.id === kind)?.name ?? kind;

/** 案件とヒアリングの答えを、PMに渡す文章にまとめる。 */
export function orderToText(order: Order): string {
  const kind = kindOf(order);
  const lines = [`作るもの：${kindName(kind)}`, `社長からの案件：${order.request.trim()}`];
  for (const q of HEARING_BY_KIND[kind]) {
    const a = order.answers[q.id];
    if (a) lines.push(`${q.label} → ${a}`);
  }
  return lines.join('\n');
}
