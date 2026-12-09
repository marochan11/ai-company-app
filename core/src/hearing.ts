import type { Order, OrderKind } from './types';

/**
 * 社長の席の「ボタンで案件を作る」ための設定。
 * 選択肢はアプリ側で用意するので、AIのトークンを使わない。
 */
export interface HearingQuestion {
  id: string;
  label: string;
  options: string[];
  /** 複数えらべる */
  multi?: boolean;
}

/** 作るものに入れる情報（店名・発表のタイトル・クイズの問題など）の入力欄 */
export interface DetailField {
  id: string;
  label: string;
  placeholder: string;
  multiline?: boolean;
  /** この質問でこの答えをえらんだときだけ出す */
  when?: { question: string; is: string[] };
}

/** 作れるもの。どれも1つのHTMLで、その場で動かしてQAが確かめられる。 */
export const ORDER_KINDS: { id: OrderKind; name: string; description: string }[] = [
  { id: 'game', name: 'ゲーム', description: 'その場で遊べるミニゲーム' },
  { id: 'web', name: 'Webページ', description: 'お店や自己紹介のページ' },
  { id: 'slides', name: 'プレゼン', description: 'めくれる発表スライド' },
  { id: 'tool', name: 'ツール', description: '計算やタイマーの道具' },
];

export const HEARING_BY_KIND: Record<OrderKind, HearingQuestion[]> = {
  game: [
    { id: 'genre', label: 'どんなゲーム？', options: ['よける系', 'クイズ', 'クリック連打', 'パズル'] },
    { id: 'difficulty', label: '難しさは？', options: ['やさしい', 'ふつう', 'むずかしい'] },
    { id: 'mood', label: '雰囲気は？', options: ['かわいい', 'かっこいい', 'レトロ', 'ポップ'] },
    { id: 'extras', label: '入れたいもの（いくつでも）', options: ['スコア表示', '制限時間', 'ステージ', 'ライフ', '遊び方の説明'], multi: true },
  ],
  web: [
    { id: 'purpose', label: 'なんのページ？', options: ['お店', '自己紹介', 'イベント告知', '商品紹介'] },
    { id: 'mood', label: '雰囲気は？', options: ['あたたかい', 'かわいい', 'かっこいい', 'シンプル'] },
    { id: 'color', label: 'メインの色は？', options: ['赤・ピンク', 'オレンジ・茶', '緑', '青', 'おまかせ'] },
    { id: 'sections', label: '載せたいもの（いくつでも）', options: ['メニュー・商品', '紹介文', '写真の場所', 'アクセス・日時', 'よくある質問', 'お問い合わせ'], multi: true },
  ],
  slides: [
    { id: 'purpose', label: 'どんな場で使う？', options: ['発表', '授業', '企画の提案', '自己紹介'] },
    { id: 'length', label: '枚数は？', options: ['3枚', '5枚', '8枚'] },
    { id: 'mood', label: '雰囲気は？', options: ['シンプル', 'ポップ', 'かっこいい'] },
    { id: 'extras', label: '入れたいもの（いくつでも）', options: ['表紙', '目次', '図やグラフ', 'まとめ', '発表メモ'], multi: true },
  ],
  tool: [
    { id: 'type', label: 'どんなツール？', options: ['計算', 'タイマー', 'ランダム', '練習・学習', 'メモ・チェック'] },
    { id: 'mood', label: '雰囲気は？', options: ['シンプル', 'かわいい', 'かっこいい'] },
  ],
};

export const DETAIL_FIELDS: Record<OrderKind, DetailField[]> = {
  game: [
    { id: 'title', label: 'ゲームのタイトル', placeholder: '例：ほしよけ' },
    { id: 'theme', label: '主人公やテーマ', placeholder: '例：ねこが流れ星をよける' },
    { id: 'quiz', label: 'クイズの問題（1行に1問）', placeholder: '例：日本でいちばん高い山は？ → 富士山', multiline: true, when: { question: 'genre', is: ['クイズ'] } },
  ],
  web: [
    { id: 'name', label: '名前（お店・あなた・イベント・商品）', placeholder: '例：こむぎ堂' },
    { id: 'catch', label: 'キャッチコピー', placeholder: '例：まいにち焼きたて、まちのパン屋さん' },
    { id: 'content', label: '載せたい内容（メニュー・紹介・日時など）', placeholder: '例：食パン 380円\nクリームパン 180円\n朝7時から営業', multiline: true },
  ],
  slides: [
    { id: 'title', label: '発表のタイトル', placeholder: '例：AIのチーム開発' },
    { id: 'points', label: '伝えたいこと（1行に1つ）', placeholder: '例：1人だとバグに気づきにくい\nQAが動かして確かめる', multiline: true },
    { id: 'speaker', label: '発表する人', placeholder: '例：山田 花子' },
  ],
  tool: [
    { id: 'what', label: '何をするツール？', placeholder: '例：割り勘の計算' },
    { id: 'io', label: '入れるものと、出してほしい結果', placeholder: '例：合計金額と人数を入れると、1人分が出る', multiline: true },
  ],
};

/**
 * 指示文に入れること（内容と流れだけ）。PMはこれを見て、足りないものを1つずつ社長に聞く。
 * 雰囲気・スマホ対応・書かないことなどは、ボタンや会社のルールで決めるので入れない。
 */
export const BRIEF_POINTS: Record<OrderKind, string[]> = {
  game: ['だれが遊ぶか', 'どんな遊びか（ルールと操作）', '長さ（ステージ数や1回の時間）', '始まりから終わりまでの流れ（勝ち負け・終わり方）'],
  web: ['目的（集客・紹介・申し込みなど）', '見る人と、その人の悩みや気持ち', 'いちばん伝えたいこと（1〜3つ）', 'ページ数（1枚のページか、タブで切りかえる何ページか）', '内容の順番（上から何をどの順で見せるか）'],
  slides: ['だれに見せるか', 'いちばん伝えたいこと', '枚数', '話の順番（1枚ずつ、何を見せるか）'],
  tool: ['だれが、どんな場面で使うか', '何を入れて、何が出てくるか', '使う流れ（入れる → 結果 → その後）'],
};

/** ゲームのヒアリング（以前からの名前） */
export const HEARING_QUESTIONS = HEARING_BY_KIND.game;

export const kindOf = (order: Order): OrderKind => order.kind ?? 'game';
export const kindName = (kind: OrderKind): string => ORDER_KINDS.find(k => k.id === kind)?.name ?? kind;

/** 複数えらんだ答えは「、」でつなぐ */
export const joinChoices = (values: string[]): string => values.join('、');

/** その答えのときに出す入力欄だけを返す */
export function visibleFields(kind: OrderKind, answers: Record<string, string>): DetailField[] {
  return DETAIL_FIELDS[kind].filter(f => !f.when || f.when.is.some(v => (answers[f.when!.question] ?? '').split('、').includes(v)));
}

/** ボタンでえらんだ答えから、案件の1文を作る（例：「あたたかい雰囲気の、お店のWebページ」） */
export function buildRequest(kind: OrderKind, answers: Record<string, string>, details: Record<string, string> = {}): string {
  const a = (id: string) => answers[id]?.trim() ?? '';
  const d = (id: string) => details[id]?.trim() ?? '';
  const mood = a('mood') ? `${a('mood')}雰囲気の、` : '';
  switch (kind) {
    case 'game': {
      const name = d('title') ? `「${d('title')}」という` : '';
      const theme = d('theme') ? `${d('theme')}` : '';
      return `${mood}${name}${a('genre') || 'ミニ'}ゲーム${theme ? `（${theme}）` : ''}`;
    }
    case 'web': {
      const name = d('name') ? `「${d('name')}」の` : '';
      return `${mood}${name}${a('purpose') ? `${a('purpose')}の` : ''}Webページ`;
    }
    case 'slides': {
      const title = d('title') ? `「${d('title')}」の` : '';
      return `${mood}${title}${a('purpose') || '発表'}用のプレゼン資料${a('length') ? `（${a('length')}）` : ''}`;
    }
    case 'tool':
      return `${mood}${d('what') || a('type') || '便利'}のツール`;
  }
}

/** 案件とヒアリングの答えを、PMに渡す文章（プロンプト）にまとめる。 */
export function orderToText(order: Order): string {
  const kind = kindOf(order);
  const lines = [`作るもの：${kindName(kind)}`, `案件：${order.request.trim()}`];
  if (order.note?.trim()) lines.push(`社長のひとこと：${order.note.trim()}`);
  if (order.brief?.trim()) lines.push('', '社長の指示文（PMと相談してまとめたもの。いちばん大事。この内容を正確に守る）：', order.brief.trim(), '');
  for (const q of HEARING_BY_KIND[kind]) {
    const a = order.answers[q.id];
    if (a) lines.push(`${q.label} → ${a}`);
  }
  const fields = visibleFields(kind, order.answers).filter(f => order.details?.[f.id]?.trim());
  if (fields.length) {
    lines.push('', '社長が入れた情報（この内容をそのまま正確に使う）：');
    for (const f of fields) {
      const value = order.details![f.id]!.trim();
      lines.push(value.includes('\n') ? `■ ${f.label}\n${value}` : `- ${f.label}：${value}`);
    }
  }
  return lines.join('\n');
}

/** 社長の席にのせる、作れるものの例 */
export const ORDER_EXAMPLES: { kind: OrderKind; text: string }[] = [
  { kind: 'web', text: 'うちのパン屋さんのホームページを作ってほしい' },
  { kind: 'web', text: 'SNS運用の会社の紹介ページを作りたい' },
  { kind: 'slides', text: '授業で使う、地球温暖化の発表スライドがほしい' },
  { kind: 'game', text: '小学生が遊べる、かんたんな計算ゲーム' },
  { kind: 'tool', text: '飲み会の割り勘を計算するツール' },
];

const KIND_WORDS: [OrderKind, RegExp][] = [
  ['slides', /スライド|プレゼン|発表|資料/],
  ['game', /ゲーム|遊べ|遊び|クイズ|パズル/],
  ['tool', /ツール|計算機|タイマー|電卓|割り勘|変換|チェック表/],
  ['web', /ページ|サイト|HP|紹介|お店|告知|LP/i],
];

/** 案件の文から、作るものの種類の見当をつける（AIを使わない）。PMが相談のときに直すこともある。 */
export function guessKind(text: string): OrderKind {
  return KIND_WORDS.find(([, re]) => re.test(text))?.[0] ?? 'web';
}

export const isOrderKind = (v: unknown): v is OrderKind => v === 'game' || v === 'web' || v === 'slides' || v === 'tool';
