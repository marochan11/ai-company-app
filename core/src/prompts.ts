import { kindName, orderToText } from './hearing';
import type { Bug, Order, Spec, Task } from './types';

/** プロンプトの先頭に付ける役割の印。テスト用の偽物のAIが、どの社員への依頼かを見分けるのに使う。 */
export const TAG = {
  pm: '【役割:PM】',
  planning: '【役割:企画部】',
  design: '【役割:デザイン部】',
  build: '【役割:開発部・作成】',
  fix: '【役割:開発部・修正】',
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
${intro('PM', ctx)}社長からの案件を読み、要件書と部署への仕事をまとめてください。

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
