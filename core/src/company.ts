import type { AIClient } from './ai';
import { asStringArray, extractHtml, extractJson } from './parse';
import { buildPrompt, deptPrompt, fixPrompt, interviewPrompt, MAX_QUESTIONS, pmPlanPrompt, qaPrompt, revisePrompt, type PromptContext } from './prompts';
import { isOrderKind, kindName, kindOf } from './hearing';
import { pickEmployee, staffContext, type CompanyBook } from './staff';
import type { Bug, CompanyEvent, DepartmentId, Desk, Handoff, InterviewStep, InterviewTurn, Order, OrderKind, ProjectResult, Spec, Task } from './types';

export interface CompanyDeps {
  ai: AIClient;
  /** 会社の設定（company/ のmd）。なければ社員の設定なしで動く。 */
  book?: CompanyBook;
  /** 作ったHTMLを隔離した小窓で動かし、出たエラーの文章を返す。なければ実行チェックはしない。 */
  runHtml?: (html: string) => Promise<string[]>;
  onEvent?: (event: CompanyEvent) => void;
  /** QAに差し戻されたときに直す回数の上限 */
  maxFixRounds?: number;
}

interface Plan {
  spec: Spec;
  tasks: { department: DepartmentId; title: string; instructions: string }[];
}

const PREP_DEPARTMENTS: DepartmentId[] = ['planning', 'design'];

export function parsePlan(text: string): Plan {
  const raw = extractJson<Record<string, unknown>>(text);
  const summary = typeof raw.summary === 'string' ? raw.summary.trim() : '';
  const requirements = asStringArray(raw.requirements);
  if (!summary && requirements.length === 0) throw new Error('PMの返事に要件書がありませんでした');
  const tasks: Plan['tasks'] = [];
  if (Array.isArray(raw.tasks)) {
    for (const t of raw.tasks as unknown[]) {
      if (!t || typeof t !== 'object') continue;
      const item = t as Record<string, unknown>;
      const department = item.department as DepartmentId;
      if (!PREP_DEPARTMENTS.includes(department)) continue;
      const title = typeof item.title === 'string' ? item.title.trim() : '';
      if (!title) continue;
      const instructions = typeof item.instructions === 'string' ? item.instructions.trim() : title;
      tasks.push({ department, title, instructions });
    }
  }
  return { spec: { summary, requirements }, tasks };
}

export function parseQa(text: string): { pass: boolean; bugs: string[] } {
  const raw = extractJson<Record<string, unknown>>(text);
  const bugs = asStringArray(raw.bugs);
  const pass = raw.pass === true && bugs.length === 0;
  // 不合格なのに理由がない場合も、見逃さないようにバグとして扱う
  if (!pass && bugs.length === 0) bugs.push('QA部が不合格と判断しました（理由の記載なし）');
  return { pass, bugs };
}

function requireHtml(text: string): string {
  const html = extractHtml(text);
  if (!html) throw new Error('開発部の返事からHTMLを取り出せませんでした');
  return html;
}

const copy = (t: Task): Task => ({ ...t });

export interface ProjectPlan {
  spec: Spec;
  tasks: Task[];
  /** 追加注文（改修）のときの、前のコードと注文の内容 */
  base?: { html: string; request: string };
  /** 何版目か（最初は1） */
  revision?: number;
}

/**
 * 納品したものへの追加注文（改修）の計画を作る。AIは使わない。
 * 前回と同じ開発部とQA部の担当が、前のコードをもとに直して確かめる。
 */
export function planRevision(prev: ProjectResult, request: string): ProjectPlan {
  const text = request.trim();
  if (!text) throw new Error('追加注文の内容がありません');
  const revision = (prev.revision ?? 1) + 1;
  const assignee = (d: DepartmentId) => prev.tasks.find(t => t.department === d)?.assignee;
  const tasks: Task[] = [
    { id: `r${revision}-dev`, department: 'dev', title: `追加注文を反映する（第${revision}版）`, instructions: text, status: 'todo', assignee: assignee('dev') },
    { id: `r${revision}-qa`, department: 'qa', title: '動作を確かめる', instructions: '追加注文が反映され、これまでの要件も守られているかを確かめる', status: 'todo', assignee: assignee('qa') },
  ];
  const spec: Spec = { ...prev.spec, requirements: [...prev.spec.requirements, `追加注文：${text}`] };
  return { spec, tasks, base: { html: prev.html, request: text }, revision };
}

/** 担当の社員の設定から、依頼文に入れる内容を作る */
function contextFor(book: CompanyBook | undefined, department: DepartmentId | 'pm', kind: OrderKind, assignee?: string): PromptContext | undefined {
  if (!book) return undefined;
  const employee = book.employees.find(e => e.id === assignee)
    ?? (department === 'pm' ? book.employees.find(e => e.department === 'pm') : undefined);
  return staffContext(book, employee, department, kind);
}

/** 1. PMが案件を読み、要件書と仕事を作る。社長はこの結果を確認してから発注する。 */
export async function planProject(order: Order, deps: Pick<CompanyDeps, 'ai' | 'onEvent' | 'book'>): Promise<ProjectPlan> {
  const emit = deps.onEvent ?? (() => {});
  emit({ type: 'planning-started' });
  const parsed = parsePlan(await deps.ai.ask(pmPlanPrompt(order, contextFor(deps.book, 'pm', kindOf(order))), { tier: 'default' }));
  const plan = { ...parsed, spec: { kind: kindOf(order), ...parsed.spec } };

  let count = 0;
  const makeTask = (department: DepartmentId, title: string, instructions: string): Task => {
    const task: Task = { id: `t${++count}`, department, title, instructions, status: 'todo' };
    // 得意分野を見て、担当の社員を決める
    const pick = deps.book ? pickEmployee(deps.book, department, order) : null;
    if (pick) {
      task.assignee = pick.employee.id;
      task.reason = pick.reason;
    }
    return task;
  };
  const tasks: Task[] = plan.tasks.map(t => makeTask(t.department, t.title, t.instructions));
  // 開発部とQA部は、PMの判断に関係なく必ず入れる
  tasks.push(
    makeTask('dev', `${kindName(kindOf(order))}を作る`, '要件書と各部署のメモをもとに、1つのHTMLファイルで作る'),
    makeTask('qa', '動作を確かめる', '実際に動かしたときのエラーと、要件を満たしているかを確かめる'),
  );
  emit({ type: 'spec-ready', spec: plan.spec, tasks: tasks.map(copy) });
  return { spec: plan.spec, tasks: tasks.map(copy) };
}

/** 案件を受けてから完成までを、確認なしで続けて動かす。 */
export async function runProject(order: Order, deps: CompanyDeps): Promise<ProjectResult> {
  return executeProject(await planProject(order, deps), deps);
}

/** 2〜4. 発注された計画を、各部署が作業してQAが確かめるところまで動かす。 */
export async function executeProject(plan: ProjectPlan, deps: CompanyDeps): Promise<ProjectResult> {
  const { ai, book, runHtml, maxFixRounds = 2 } = deps;
  const emit = deps.onEvent ?? (() => {});
  const spec = plan.spec;
  const tasks = plan.tasks.map(copy);
  const devTask = tasks.find(t => t.department === 'dev');
  const qaTask = tasks.find(t => t.department === 'qa');
  if (!devTask || !qaTask) throw new Error('計画に開発部とQA部の仕事がありません');
  const updated = (task: Task) => emit({ type: 'task-updated', task: copy(task) });
  const hand = (from: Desk, to: Desk, item: string, kind: Handoff['kind'] = 'doc') =>
    emit({ type: 'handoff', from, to, item, kind });
  const kind = spec.kind ?? 'game';
  const ctx = (task: Task) => contextFor(book, task.department, kind, task.assignee);

  // 2. 企画部とデザイン部は同時に作業する
  const prepTasks = tasks.filter(t => PREP_DEPARTMENTS.includes(t.department));
  if (plan.base) hand('pm', 'dev', '追加注文');
  else if (prepTasks.length === 0) hand('pm', 'dev', '要件書');
  await Promise.all(prepTasks.map(async task => {
    hand('pm', task.department, '指示書');
    task.status = 'doing';
    emit({ type: 'task-started', task: copy(task) });
    task.output = await ai.ask(deptPrompt(task, spec, ctx(task)), { tier: 'quick' });
    task.status = 'done';
    emit({ type: 'task-done', task: copy(task) });
    hand(task.department, 'dev', task.department === 'design' ? 'デザインメモ' : '企画メモ');
  }));

  // 3. 開発部が作る
  devTask.status = 'doing';
  emit({ type: 'task-started', task: copy(devTask) });
  const firstPrompt = plan.base
    ? revisePrompt(spec, plan.base.html, plan.base.request, ctx(devTask))
    : buildPrompt(spec, prepTasks, ctx(devTask));
  let html = requireHtml(await ai.ask(firstPrompt, { tier: 'complex' }));
  devTask.output = html;
  devTask.status = 'review';
  updated(devTask);
  hand('dev', 'qa', 'コード', 'code');

  // 4. QAが確かめ、バグがあれば差し戻す
  qaTask.status = 'doing';
  emit({ type: 'task-started', task: copy(qaTask) });
  const bugsFound: Bug[] = [];
  let round = 0;
  let passed = false;
  for (;;) {
    round++;
    emit({ type: 'qa-started', round });
    const runtimeBugs: Bug[] = runHtml
      ? (await runHtml(html)).map(message => ({ source: 'runtime' as const, message }))
      : [];
    const review = parseQa(await ai.ask(qaPrompt(spec, html, runtimeBugs, ctx(qaTask)), { tier: 'default' }));
    const bugs: Bug[] = [
      ...runtimeBugs,
      ...(review.pass ? [] : review.bugs.map(message => ({ source: 'review' as const, message }))),
    ];
    if (bugs.length === 0) {
      passed = true;
      emit({ type: 'qa-passed', round });
      break;
    }
    bugsFound.push(...bugs);
    emit({ type: 'bugs-found', round, bugs });
    if (round > maxFixRounds) {
      emit({ type: 'gave-up', round, bugs });
      break;
    }
    hand('qa', 'dev', `バグ${bugs.length}件`, 'bug');
    emit({ type: 'fix-started', round });
    devTask.status = 'doing';
    updated(devTask);
    html = requireHtml(await ai.ask(fixPrompt(spec, html, bugs, ctx(devTask)), { tier: 'complex' }));
    devTask.output = html;
    devTask.status = 'review';
    updated(devTask);
    hand('dev', 'qa', '直したコード', 'code');
  }

  devTask.status = 'done';
  emit({ type: 'task-done', task: copy(devTask) });
  qaTask.status = 'done';
  qaTask.output = passed ? '合格' : '不合格（修正の上限に達した）';
  emit({ type: 'task-done', task: copy(qaTask) });
  hand('qa', 'pm', '検査結果');
  hand('pm', 'boss', '納品物');

  const result: ProjectResult = { kind, spec, tasks: tasks.map(copy), html, qaRounds: round, bugsFound, passed, revision: plan.revision ?? 1 };
  emit({ type: 'project-done', result });
  return result;
}

/** AIの返事から、相談の1回分を読み取る */
export function parseInterview(text: string): InterviewStep {
  const raw = extractJson<{ kind?: unknown; draft?: unknown; done?: unknown; question?: unknown; choices?: unknown }>(text);
  const draft = typeof raw.draft === 'string' ? raw.draft.trim() : '';
  const question = typeof raw.question === 'string' && raw.question.trim() ? raw.question.trim() : undefined;
  const done = raw.done === true || !question;
  const step: InterviewStep = { done, question: done ? undefined : question, choices: done ? [] : asStringArray(raw.choices).slice(0, 4), draft };
  if (isOrderKind(raw.kind)) step.kind = raw.kind;
  return step;
}

/** 0. 案件を出す前に、PMが社長に質問して指示文を育てる（1回分）。 */
export async function interviewStep(order: Order, turns: InterviewTurn[], deps: Pick<CompanyDeps, 'ai' | 'book'>): Promise<InterviewStep> {
  const step = parseInterview(
    await deps.ai.ask(interviewPrompt(order, turns, contextFor(deps.book, 'pm', kindOf(order))), { tier: 'default' }),
  );
  // 上限まで聞いたら、AIが質問を返してきても終わりにする
  if (turns.length >= MAX_QUESTIONS) return { ...step, done: true, question: undefined, choices: [] };
  return step;
}
