import { BRIEF_POINTS, kindName, kindOf, orderToText } from './hearing';
import type { Bug, InterviewTurn, Order, Spec, Task } from './types';

/** プロンプトの先頭に付ける役割の印。テスト用の偽物のAIが、どの社員への依頼かを見分けるのに使う。 */
export const TAG = {
  pm: '【役割:PM】',
  interview: '【役割:PM・相談】',
  planning: '【役割:企画部】',
  design: '【役割:デザイン部】',
  build: '【役割:開発部・作成】',
  fix: '【役割:開発部・修正】',
  revise: '【役割:開発部・改修】',
  qa: '【役割:QA部】',
} as const;

/**
 * 依頼文に入れる、会社と社員の設定（company/ のmdから作る）。
 * 性格やプロフィールは入れず、仕事の正確さに関わることだけを入れる。
 */
export interface PromptContext {
  companyName?: string;
  rules?: string;
  /** 部署の仕事のしかた（読む物・書く物・大事なこと・やってはいけないこと） */
  guide?: string;
  name?: string;
  /** 作るものごとの決まり（ゲーム・Webページ・プレゼン・ツール） */
  kindGuide?: string;
  /** 身につけたスキル（こだわり） */
  skills?: string[];
}

function intro(role: string, ctx?: PromptContext): string {
  const company = ctx?.companyName ? `「${ctx.companyName}」` : '';
  const name = ctx?.name ? `、${ctx.name}` : '';
  return `あなたはAI企業${company}の${role}${name}です。`;
}

function contextBlock(ctx?: PromptContext): string {
  if (!ctx) return '';
  const parts: string[] = [];
  if (ctx.rules) parts.push(`# 会社のルール\n${ctx.rules}`);
  if (ctx.guide) parts.push(`# 仕事のしかた\n${ctx.guide}`);
  if (ctx.kindGuide) parts.push(`# 作るものの決まり\n${ctx.kindGuide}`);
  if (ctx.skills?.length) {
    parts.push(`# こだわり（社長の指示で身につけたもの。会社のルールと仕事のしかたを守った上で取り入れる）\n${ctx.skills.map(s => `- ${s}`).join('\n')}`);
  }
  return parts.length ? `${parts.join('\n\n')}\n\n` : '';
}

function specText(spec: Spec): string {
  const kind = spec.kind ? [`作るもの：${kindName(spec.kind)}`] : [];
  return [...kind, `概要：${spec.summary}`, '要件：', ...spec.requirements.map(r => `- ${r}`)].join('\n');
}

export function pmPlanPrompt(order: Order, ctx?: PromptContext): string {
  return `${TAG.pm}
${intro('PM', ctx)}案件を読み、要件書と部署への仕事をまとめてください。

${contextBlock(ctx)}# 今回の案件
${orderToText(order)}

作るものは、ブラウザで動く小さなもの（ゲーム・Webページ・プレゼン資料・便利ツールのどれか）を1つのHTMLファイルにしたものです。
開発部とQA部の仕事はこちらで必ず追加するので、tasks には企画部（planning）とデザイン部（design）の仕事を、必要な場合だけ入れてください。

次の形のJSONだけを返してください。
{"summary":"1文の概要","requirements":["満たすべき条件を3〜6個"],"tasks":[{"department":"planning または design","title":"仕事の名前","instructions":"具体的な指示"}]}`;
}

export function deptPrompt(task: Task, spec: Spec, ctx?: PromptContext): string {
  const tag = task.department === 'design' ? TAG.design : TAG.planning;
  const role = task.department === 'design' ? 'デザイン部の社員' : '企画部の社員';
  return `${tag}
${intro(role, ctx)}次の仕事をしてください。

${contextBlock(ctx)}# 要件書
${specText(spec)}

# 今回の仕事
仕事：${task.title}
指示：${task.instructions}

開発部がそのまま使えるように、短い箇条書きで答えてください。`;
}

export function buildPrompt(spec: Spec, notes: Task[], ctx?: PromptContext): string {
  const memo = notes
    .filter(t => t.output)
    .map(t => `■ ${t.title}\n${t.output}`)
    .join('\n\n');
  return `${TAG.build}
${intro('開発部の社員', ctx)}要件書と各部署のメモをもとに、アプリを作ってください。

${contextBlock(ctx)}# 要件書
${specText(spec)}

${memo ? `# 各部署のメモ\n${memo}\n\n` : ''}# 条件
- 1つのHTMLファイルにCSSとJavaScriptも入れる
- 外部のファイルやライブラリは使わない
- 返事はHTMLだけを \`\`\`html のコードブロックで返す`;
}

export function qaPrompt(spec: Spec, html: string, runtimeBugs: Bug[], ctx?: PromptContext): string {
  const runtime = runtimeBugs.length
    ? `実際に動かしたときに出たエラー：\n${runtimeBugs.map(b => `- ${b.message}`).join('\n')}`
    : '実際に動かしたときのエラーはありませんでした。';
  return `${TAG.qa}
${intro('QA部の社員', ctx)}開発部が作ったアプリが要件を満たしているか、バグがないかを確かめてください。

${contextBlock(ctx)}# 要件書
${specText(spec)}

# 実際に動かした結果
${runtime}

# コード
\`\`\`html
${html}
\`\`\`

次の形のJSONだけを返してください。問題がなければ pass を true、bugs を空にしてください。
{"pass":true,"bugs":["見つけたバグや足りない点を1つずつ"]}`;
}

export function fixPrompt(spec: Spec, html: string, bugs: Bug[], ctx?: PromptContext): string {
  return `${TAG.fix}
${intro('開発部の社員', ctx)}QA部から差し戻されたので、指摘をすべて直してください。

${contextBlock(ctx)}# 要件書
${specText(spec)}

# QA部の指摘
${bugs.map(b => `- ${b.source === 'runtime' ? '［実際のエラー］' : ''}${b.message}`).join('\n')}

# 今のコード
\`\`\`html
${html}
\`\`\`

直したHTMLだけを \`\`\`html のコードブロックで返してください。`;
}

/** 納品したものへの追加注文（改修）。前のコードをもとに、頼まれた所だけを変える。 */
export function revisePrompt(spec: Spec, html: string, request: string, ctx?: PromptContext): string {
  return `${TAG.revise}
${intro('開発部の社員', ctx)}納品したものに追加注文が来たので、前のコードをもとに改修してください。

${contextBlock(ctx)}# 要件書（これまでの約束）
${specText(spec)}

# 追加注文
${request}

# 今のコード
\`\`\`html
${html}
\`\`\`

# 条件
- 追加注文の所だけを変え、ほかの動いている所は壊さない
- 要件書の約束は、これまでどおり守る
- 直したHTMLの全体だけを \`\`\`html のコードブロックで返す`;
}

/** 相談で聞く質問の上限。これを超えたら質問せずに指示文を仕上げる。 */
export const MAX_QUESTIONS = 6;

/**
 * PMが社長と相談して、指示文を育てる。
 * 足りないことを1つだけ、選択肢つきで聞き、ここまでの話を社長の言葉で指示文にまとめる。
 */
export function interviewPrompt(order: Order, turns: InterviewTurn[], ctx?: PromptContext): string {
  const points = BRIEF_POINTS[kindOf(order)].map(p => `- ${p}`).join('\n');
  const history = turns.length
    ? turns.map((t, i) => `Q${i + 1}. ${t.question}\n社長の答え：${t.answer}`).join('\n')
    : '（まだ質問していません）';
  const last = turns.length >= MAX_QUESTIONS;
  return `${TAG.interview}
${intro('PM', ctx)}社長と相談して、開発チームに渡す「指示文」を一緒に作ってください。社長はプログラミングやデザインを知らない人です。

${contextBlock(ctx)}# 社長からの最初の案件
${orderToText(order)}

# 指示文に入れること（内容と流れ）
${points}

# ここまでの相談
${history}

# やること
1. ここまでに分かったことだけを使い、社長の言葉（「〜してほしい」）で指示文をまとめる。分からないことは書かない。数字や名前を作らない
2. ${last ? 'もう質問はしない。done を true にする' : '「指示文に入れること」のうち、まだ分からない大事なことを1つだけ質問する。十分に分かったら done を true にする'}
- 質問は短く、やさしい言葉で1つだけ。choices には、そのまま答えにできる具体的な選択肢を3〜4個入れる（「その他」は入れない）
- 指示文に書くのは「内容」と「流れ」だけ。目的・見る人・伝えたいこと・ページ数（枚数）・見せる順番を、分かっている所だけ書く
- 見せる順番が分かったら、指示文の中で「お悩み → サービス内容 → 進め方」のように矢印でつなぐ
- kind には、作るもの（game ゲーム／web Webページ／slides プレゼン／tool ツール）のうち案件に合うものを入れる。上の「作るもの」は仮なので、合わなければ直す
- 雰囲気・色・スマホでの見え方・書かないこと・技術的なことは、指示文に書かず、質問もしない（別の所で決める）

次の形のJSONだけを返してください。
{"kind":"web","draft":"ここまでの指示文","done":false,"question":"次の質問","choices":["選択肢1","選択肢2","選択肢3"]}`;
}
