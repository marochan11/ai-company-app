import { FakeAI } from '../../../core/src/fake-ai';
import { TAG } from '../../../core/src/prompts';
import type { OrderKind } from '../../../core/src/types';
import { PRACTICE_FLOWS, type PracticeFlow } from './practice-flows';

/**
 * 練習モードのAI。本物のClaudeを使わず、決まった返事を少し待ってから返す。
 * 最初に作るゲームにはわざとタイプミスのバグがあり、小窓で動かすとエラーになる。
 * QAがそれを見つけて差し戻し、開発部が直すところまでを体験できる。
 */
const PLAN = JSON.stringify({
  summary: '10秒間でボタンを何回押せるかを競う、かわいい連打ゲーム',
  requirements: [
    'スタートを押すと10秒のカウントダウンが始まる',
    'ボタンを押すたびに点数が1増える',
    '残り時間と点数が画面に表示される',
    '時間切れで結果を表示し、もう一度遊べる',
  ],
  tasks: [
    { department: 'planning', title: '遊び方を決める', instructions: 'ルールと終わり方を3行で' },
    { department: 'design', title: '見た目を決める', instructions: '色とボタンの形をかわいく' },
  ],
});

const PLANNING = `- スタートで10秒の制限時間が始まる
- 押した回数がそのまま点数になる
- 時間切れで「○回！」と出して、もう一度ボタンを出す`;

const DESIGN = `- 背景はうすいピンク（#fff0f5）、文字はこげ茶
- 大きな丸いボタン（ピンク #ff5c8a、押すと少し縮む）
- 点数は大きく真ん中に`;

function game(timerCall: string): string {
  return `\`\`\`html
<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8"><title>れんだ10びょう</title>
<style>
body{margin:0;height:100vh;display:grid;place-items:center;background:#fff0f5;color:#4a2b2b;font-family:sans-serif;text-align:center}
#score{font-size:64px;font-weight:bold;margin:8px 0}
#time{font-size:18px}
button{font-size:22px;border:0;border-radius:999px;width:160px;height:160px;background:#ff5c8a;color:#fff;box-shadow:0 6px 0 #c93a64;cursor:pointer}
button:active{transform:translateY(4px) scale(.97);box-shadow:0 2px 0 #c93a64}
</style></head>
<body><div>
<div id="time">のこり 10 びょう</div>
<div id="score">0</div>
<button id="btn">スタート</button>
<p id="msg">ボタンを押して はじめよう</p>
</div>
<script>
let score = 0, left = 10, timer = null, playing = false;
const $ = id => document.getElementById(id);
function updateTimer(){ $('time').textContent = 'のこり ' + left + ' びょう'; }
function start(){
  score = 0; left = 10; playing = true;
  $('score').textContent = 0; $('btn').textContent = 'おす！'; $('msg').textContent = '';
  updateTimer();
  timer = setInterval(() => {
    left--; updateTimer();
    if (left <= 0){ clearInterval(timer); playing = false; $('btn').textContent = 'もういちど'; $('msg').textContent = score + 'かい おせた！'; }
  }, 1000);
}
$('btn').addEventListener('click', () => {
  if (!playing) return start();
  score++; $('score').textContent = score;
});
${timerCall}
</script></body></html>
\`\`\``;
}

// v1：関数名のタイプミス（updateTimr）で、読み込んだ瞬間にエラーになる
const HTML_V1 = game('updateTimr();');
const HTML_V2 = game('updateTimer();');

const GAME: PracticeFlow = { plan: PLAN, planning: PLANNING, design: DESIGN, v1: HTML_V1, v2: HTML_V2 };

/** 練習モードのAI。作るものの種類ごとに、決まった流れで答える。 */
export function createPracticeAI(kind: OrderKind = 'game', speed = 1): FakeAI {
  const f = kind === 'game' ? GAME : PRACTICE_FLOWS[kind];
  const ms = (n: number) => Math.round(n / speed);
  return new FakeAI([
    { match: TAG.pm, reply: f.plan, delayMs: ms(1800) },
    { match: TAG.planning, reply: f.planning, delayMs: ms(2600) },
    { match: TAG.design, reply: f.design, delayMs: ms(3400) },
    { match: TAG.build, reply: f.v1, delayMs: ms(4000) },
    { match: TAG.fix, reply: f.v2, delayMs: ms(3000) },
    { match: TAG.revise, reply: practiceRevision, delayMs: ms(3500) },
    { match: TAG.interview, reply: practiceInterview, delayMs: ms(1200) },
    { match: TAG.qa, reply: '{"pass":true,"bugs":[]}', delayMs: ms(2200) },
  ]);
}

const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/** 練習モードの追加注文：前のコードに「追加注文を反映しました」の札を付けて返す */
export function practiceRevision(_n: number, prompt: string): string {
  const html = prompt.match(/# 今のコード\n```html\n([\s\S]*?)\n```/)?.[1] ?? '<!DOCTYPE html><p>（前のコード）</p>';
  const request = prompt.match(/# 追加注文\n([\s\S]*?)\n\n# /)?.[1]?.trim() ?? '';
  const badge = `<div style="position:fixed;top:8px;right:8px;z-index:99;background:#6b4eff;color:#fff;padding:6px 12px;border-radius:999px;font:bold 12px sans-serif;box-shadow:0 2px 8px #0003">追加注文を反映：${esc(request).slice(0, 40)}</div>`;
  const out = /<\/body>/i.test(html) ? html.replace(/<\/body>/i, `${badge}</body>`) : html + badge;
  return '```html\n' + out + '\n```';
}

/** 練習モードの相談：作るものごとに、決まった質問を3つ順番に聞く */
const PRACTICE_QUESTIONS: Record<string, { q: string; choices: string[]; write: (a: string) => string }[]> = {
  ゲーム: [
    { q: 'だれが遊ぶゲームにしますか？', choices: ['小学生', '友だちどうし', '大人のひまつぶし'], write: a => `遊ぶのは${a}。` },
    { q: 'どんな遊びにしますか？', choices: ['落ちてくる物をよける', '問題に答えていく', 'ボタンをたくさん押す'], write: a => `遊びは「${a}」。` },
{ q: '1回はどのくらいの長さにしますか？', choices: ['30秒くらい', '1分くらい', '3ステージ'], write: a => `長さは${a}。` },
    { q: 'どんなふうに終わるのがいいですか？', choices: ['制限時間で終わる', 'ミスしたら終わる', 'ゴールしたら終わる'], write: a => `${a}ようにしてほしい。` },
  ],
  Webページ: [
    { q: 'このページのいちばんの目的は何ですか？', choices: ['お客さんを増やしたい', 'お店や人を知ってほしい', '申し込みを集めたい'], write: a => `目的は「${a}」。` },
    { q: 'どんな人に見てほしいですか？', choices: ['近所に住んでいる人', '初めて知った人', '前から知っている人'], write: a => `見る人は${a}。` },
{ q: 'ページは何ページにしますか？', choices: ['1枚のページ', 'タブで3ページ', 'おまかせ'], write: a => (a === 'おまかせ' ? '' : `ページは${a}。`) },
    { q: '上から、どんな順番で見せますか？', choices: ['お悩み → サービス内容 → 進め方 → よくある質問 → お問い合わせ', '紹介 → メニュー → アクセス', 'おまかせ'], write: a => (a === 'おまかせ' ? '' : `内容は${a}の順に。`) },
  ],
  プレゼン: [
    { q: 'だれに向けた発表ですか？', choices: ['クラスや授業', '会社の人', '初めて会う人'], write: a => `見せる相手は${a}。` },
    { q: 'いちばん伝えたいことは何ですか？', choices: ['なぜ大事なのか', 'やり方・手順', '提案して決めてほしいこと'], write: a => `いちばん伝えたいのは「${a}」。` },
{ q: '何枚にしますか？', choices: ['3枚', '5枚', '8枚'], write: a => `枚数は${a}。` },
    { q: 'どんな順番で話しますか？', choices: ['表紙 → 問題 → 理由 → 解決 → まとめ', '表紙 → 結論 → 理由 → まとめ', 'おまかせ'], write: a => (a === 'おまかせ' ? '' : `順番は${a}。`) },
  ],
  ツール: [
    { q: 'だれが、どんな場面で使いますか？', choices: ['自分が毎日', '友だちと集まったとき', 'お店や仕事で'], write: a => `使うのは${a}。` },
    { q: '今はどうしていますか？', choices: ['電卓で計算している', '紙にメモしている', '頭で考えている'], write: a => `今は${a}ので、もっと楽にしたい。` },
    { q: '使う流れはどうしますか？', choices: ['入れる → すぐ結果が出る', '入れる → ボタンで計算 → 結果', 'おまかせ'], write: a => (a === 'おまかせ' ? '' : `流れは「${a}」。`) },
  ],
};

export function practiceInterview(_n: number, prompt: string): string {
  const kind = prompt.match(/作るもの：(\S+)/)?.[1] ?? 'ゲーム';
  const request = prompt.match(/案件：(.+)/)?.[1]?.trim() ?? '';
  const answers = [...prompt.matchAll(/社長の答え：(.+)/g)].map(m => m[1]!.trim());
  const qs = PRACTICE_QUESTIONS[kind] ?? PRACTICE_QUESTIONS['ゲーム']!;
  const opening = /(ほしい|たい|して|作って)$/.test(request) ? `${request}。` : `${request}を作ってほしい。`;
  const draft = [opening, ...answers.map((a, i) => qs[i]?.write(a) ?? `${a}。`)].filter(Boolean).join('');
  const next = qs[answers.length];
  return '```json\n' + JSON.stringify(next ? { draft, done: false, question: next.q, choices: next.choices } : { draft, done: true }) + '\n```';
}
