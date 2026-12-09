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
    { match: TAG.qa, reply: '{"pass":true,"bugs":[]}', delayMs: ms(2200) },
  ]);
}
