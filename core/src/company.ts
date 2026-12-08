import type { AIClient } from './ai';
import { asStringArray, extractHtml, extractJson } from './parse';
import { buildPrompt, deptPrompt, fixPrompt, pmPlanPrompt, qaPrompt } from './prompts';
import type { Bug, CompanyEvent, DepartmentId, Order, ProjectResult, Spec, Task } from './types';

export interface CompanyDeps {
  ai: AIClient;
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
}

/** 1. PMが案件を読み、要件書と仕事を作る。社長はこの結果を確認してから発注する。 */
export async function planProject(order: Order, deps: Pick<CompanyDeps, 'ai' | 'onEvent'>): Promise<ProjectPlan> {
  const emit = deps.onEvent ?? (() => {});
  emit({ type: 'planning-started' });
  const plan = parsePlan(await deps.ai.ask(pmPlanPrompt(order), { tier: 'default' }));

  let count = 0;
  const makeTask = (department: DepartmentId, title: string, instructions: string): Task => ({
    id: `t${++count}`, department, title, instructions, status: 'todo',
  });
  const tasks: Task[] = plan.tasks.map(t => makeTask(t.department, t.title, t.instructions));
  // 開発部とQA部は、PMの判断に関係なく必ず入れる
  tasks.push(
    makeTask('dev', 'アプリを作る', '要件書と各部署のメモをもとに、1つのHTMLファイルで作る'),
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
  const { ai, runHtml, maxFixRounds = 2 } = deps;
  const emit = deps.onEvent ?? (() => {});
  const spec = plan.spec;
  const tasks = plan.tasks.map(copy);
  const devTask = tasks.find(t => t.department === 'dev');
  const qaTask = tasks.find(t => t.department === 'qa');
  if (!devTask || !qaTask) throw new Error('計画に開発部とQA部の仕事がありません');
  const updated = (task: Task) => emit({ type: 'task-updated', task: copy(task) });

  // 2. 企画部とデザイン部は同時に作業する
  const prepTasks = tasks.filter(t => PREP_DEPARTMENTS.includes(t.department));
  await Promise.all(prepTasks.map(async task => {
    task.status = 'doing';
    emit({ type: 'task-started', task: copy(task) });
    task.output = await ai.ask(deptPrompt(task, spec), { tier: 'quick' });
    task.status = 'done';
    emit({ type: 'task-done', task: copy(task) });
  }));

  // 3. 開発部が作る
  devTask.status = 'doing';
  emit({ type: 'task-started', task: copy(devTask) });
  let html = requireHtml(await ai.ask(buildPrompt(spec, prepTasks), { tier: 'complex' }));
  devTask.output = html;
  devTask.status = 'review';
  updated(devTask);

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
    const review = parseQa(await ai.ask(qaPrompt(spec, html, runtimeBugs), { tier: 'default' }));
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
    emit({ type: 'fix-started', round });
    devTask.status = 'doing';
    updated(devTask);
    html = requireHtml(await ai.ask(fixPrompt(spec, html, bugs), { tier: 'complex' }));
    devTask.output = html;
    devTask.status = 'review';
    updated(devTask);
  }

  devTask.status = 'done';
  emit({ type: 'task-done', task: copy(devTask) });
  qaTask.status = 'done';
  qaTask.output = passed ? '合格' : '不合格（修正の上限に達した）';
  emit({ type: 'task-done', task: copy(qaTask) });

  const result: ProjectResult = { spec, tasks: tasks.map(copy), html, qaRounds: round, bugsFound, passed };
  emit({ type: 'project-done', result });
  return result;
}
