/**
 * 練習モードの、ゲーム以外の決まった流れ（Webページ・プレゼン・ツール）。
 * どれも最初の版には関数名のタイプミスがあり、小窓で動かすとエラーになる。QAが見つけて直させる。
 */
export interface PracticeFlow {
  plan: string;
  planning: string;
  design: string;
  v1: string;
  v2: string;
}

const fence = (html: string) => '```html\n' + html.trim() + '\n```';

function flow(plan: object, planning: string, design: string, page: (call: string) => string, good: string, typo: string): PracticeFlow {
  return { plan: JSON.stringify(plan), planning, design, v1: fence(page(typo)), v2: fence(page(good)) };
}

const webPage = (call: string) => `
<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>こむぎ堂</title><style>
*{box-sizing:border-box}body{margin:0;font-family:sans-serif;color:#4a3426;background:#fffaf2;line-height:1.7}
header{background:#c9773a;color:#fff;padding:48px 20px;text-align:center}h1{margin:0;font-size:2.2rem}
nav{display:flex;gap:16px;justify-content:center;flex-wrap:wrap;padding:10px;background:#f3e1c8}nav a{color:#4a3426}
section{max-width:720px;margin:0 auto;padding:32px 20px}h2{border-left:6px solid #c9773a;padding-left:10px}
.photo{height:180px;border-radius:16px;background:repeating-linear-gradient(45deg,#f3d9b5 0 14px,#f8e6cc 14px 28px);display:grid;place-items:center;color:#9a6a3f}
.menu{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;padding:0;list-style:none}
.menu li{background:#fff;border-radius:12px;padding:12px;box-shadow:0 2px 6px #0001}footer{text-align:center;padding:24px;font-size:.85rem;color:#8a6a55}
</style></head><body>
<header><h1>こむぎ堂</h1><p>まいにち焼きたて、まちのパン屋さん</p><p id="open"></p></header>
<nav><a href="#menu">メニュー</a><a href="#about">お店のこと</a><a href="#access">アクセス</a></nav>
<section><div class="photo">（お店の写真が入る場所）</div></section>
<section id="menu"><h2>人気のパン</h2><ul class="menu"><li>こむぎ食パン<br>380円</li><li>クリームパン<br>180円</li><li>くるみパン<br>220円</li></ul></section>
<section id="about"><h2>お店のこと</h2><p>朝7時から、国産小麦のパンを焼いています。いちばん人気は、もっちりしたこむぎ食パンです。</p></section>
<section id="access"><h2>アクセス</h2><p>〇〇駅から歩いて5分<br>営業時間 7:00〜18:00／月曜定休</p></section>
<footer>© こむぎ堂</footer>
<script>
function showOpen(){var h=new Date().getHours();document.getElementById('open').textContent=(h>=7&&h<18)?'ただいま営業中です':'本日の営業は終了しました';}
${call}
</script></body></html>`;

const slides = (call: string) => `
<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>AIのチーム開発</title><style>
html,body{margin:0;height:100%;font-family:sans-serif;background:#1d2340;color:#fff}
.slide{display:none;height:100vh;box-sizing:border-box;padding:6vh 8vw;flex-direction:column;justify-content:center}
.slide.on{display:flex}h1{font-size:2.4rem;margin:0 0 .5em}h2{font-size:1.8rem;color:#ffd166;margin:0 0 .6em}li{font-size:1.2rem;margin:.4em 0}
#bar{position:fixed;bottom:12px;left:0;right:0;display:flex;justify-content:center;gap:12px;align-items:center}
button{font-size:1rem;padding:8px 16px;border:0;border-radius:999px;background:#ffd166;color:#1d2340}
@media print{.slide{display:flex!important;page-break-after:always;height:100vh}#bar{display:none}}
</style></head><body>
<div class="slide"><h1>AIのチーム開発</h1><p>1人のAIより、チームのAI</p></div>
<div class="slide"><h2>1人で作ると</h2><ul><li>自分のバグに気づきにくい</li><li>確かめる人がいない</li></ul></div>
<div class="slide"><h2>チームで作ると</h2><ul><li>企画・デザイン・開発・QAで分担</li><li>QAが実際に動かしてバグを見つける</li><li>開発に差し戻して直す</li></ul></div>
<div class="slide"><h2>まとめ</h2><ul><li>役割を分けると見落としが減る</li><li>「動かして確かめる」がいちばん大事</li></ul></div>
<div id="bar"><button id="prev">← 前</button><span id="count"></span><button id="next">次 →</button></div>
<script>
var i=0,s=document.querySelectorAll('.slide');
function show(n){i=Math.max(0,Math.min(s.length-1,n));s.forEach(function(e,k){e.classList.toggle('on',k===i)});document.getElementById('count').textContent=(i+1)+' / '+s.length;}
document.getElementById('prev').onclick=function(){show(i-1)};document.getElementById('next').onclick=function(){show(i+1)};
document.addEventListener('keydown',function(e){if(e.key==='ArrowRight')show(i+1);if(e.key==='ArrowLeft')show(i-1);});
${call}
</script></body></html>`;

const tool = (call: string) => `
<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>わりかん計算</title><style>
body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:sans-serif;background:#eef6f1;color:#123}
.card{background:#fff;border-radius:20px;padding:24px;width:min(340px,90vw);box-shadow:0 6px 20px #0001}
label{display:block;margin:12px 0 4px;font-weight:bold}input{width:100%;box-sizing:border-box;font-size:1.2rem;padding:10px;border:2px solid #cfe3d7;border-radius:10px}
#result{margin-top:18px;font-size:2rem;font-weight:bold;text-align:center;color:#16a37a}#note{text-align:center;color:#c0392b;min-height:1.4em}
</style></head><body><div class="card"><h1>わりかん計算</h1>
<label for="total">合計金額（円）</label><input id="total" inputmode="numeric" value="3000">
<label for="people">人数</label><input id="people" inputmode="numeric" value="3">
<div id="result"></div><div id="note"></div></div>
<script>
function calc(){var t=Number(document.getElementById('total').value),p=Number(document.getElementById('people').value),note=document.getElementById('note'),r=document.getElementById('result');
if(!t||!p||p<1||t<0){r.textContent='—';note.textContent='金額と人数を数字で入れてください';return;}
var each=Math.ceil(t/p);r.textContent='1人 '+each.toLocaleString()+' 円';note.textContent=each*p>t?'（'+(each*p-t)+'円多めに集まります）':'';}
document.getElementById('total').oninput=calc;document.getElementById('people').oninput=calc;
${call}
</script></body></html>`;

export const PRACTICE_FLOWS: Record<'web' | 'slides' | 'tool', PracticeFlow> = {
  web: flow(
    {
      summary: 'あたたかい雰囲気の、まちのパン屋さんのページ',
      requirements: ['店名とキャッチコピーが一番上に大きく出る', '人気のパンが値段つきで並ぶ', '営業時間とアクセスが載っている', 'スマホでも横にはみ出さない'],
      tasks: [
        { department: 'planning', title: 'ページの構成と文章', instructions: '載せる順番と見出し' },
        { department: 'design', title: '配色とレイアウト', instructions: 'あたたかいパン屋さんらしく' },
      ],
    },
    '- 1. 店名とキャッチコピー\n- 2. お店の写真の場所\n- 3. 人気のパン（3つ）\n- 4. お店のこと\n- 5. アクセスと営業時間\n- 一番上に「営業中かどうか」を出す',
    '- メインはパンの焼き色（#c9773a）、背景はクリーム色（#fffaf2）\n- 見出しの左に太い線\n- メニューはカードを並べ、スマホでは縦に積む',
    webPage, 'showOpen();', 'showOpne();',
  ),
  slides: flow(
    {
      summary: 'AIのチーム開発のよさを伝える4枚の発表資料',
      requirements: ['タイトル・問題・解決・まとめの4枚', '矢印キーとボタンでめくれる', '今何枚目かが分かる', '印刷すると1枚1ページになる'],
      tasks: [
        { department: 'planning', title: '構成と原稿', instructions: '4枚で言うことを決める' },
        { department: 'design', title: 'スライドのテーマ', instructions: '発表で見やすく' },
      ],
    },
    '- 1枚目：タイトル「AIのチーム開発」\n- 2枚目：1人で作ると自分のバグに気づきにくい\n- 3枚目：チームで分担し、QAが動かして確かめる\n- 4枚目：まとめ',
    '- 背景は紺（#1d2340）、見出しは黄色（#ffd166）\n- 文字は大きく、1枚に箇条書き3つまで\n- 下にページ番号とめくるボタン',
    slides, 'show(0);', 'shwo(0);',
  ),
  tool: flow(
    {
      summary: '合計金額と人数から1人分を出す、わりかん計算機',
      requirements: ['合計金額と人数を入れると1人分が出る', '端数は切り上げて、多めに集まる額も出す', '空や0の入力でも止まらず知らせる'],
      tasks: [
        { department: 'planning', title: '計算のルール', instructions: '端数の扱いを決める' },
        { department: 'design', title: '画面の配置', instructions: 'すぐ使えるように' },
      ],
    },
    '- 1人分 = 合計 ÷ 人数（1円未満は切り上げ）\n- 多めに集まる額も表示\n- 入力のたびにすぐ計算する',
    '- 白いカードを真ん中に1枚\n- 結果は緑（#16a37a）で大きく\n- 注意は赤で小さく',
    tool, 'calc();', 'clac();',
  ),
};
