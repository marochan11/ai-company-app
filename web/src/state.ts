import type { Bug, CompanyEvent, DepartmentId, Desk, InterviewStep, InterviewTurn, Order, ProjectResult, Task } from '../../core/src/types';
import type { ProjectPlan } from '../../core/src/company';

export type Phase = 'order' | 'interview' | 'planning' | 'review' | 'working' | 'done' | 'error';

export interface LogEntry {
  id: number;
  desk: Desk;
  /** 話している社員のid。なければその部署の代表（PMなど） */
  employeeId?: string;
  text: string;
  tone?: 'bug' | 'good';
  /** 要件書のカード（発注ボタン付き）として出す */
  kind?: 'spec' | 'question';
}

export interface OfficeState {
  phase: Phase;
  plan: ProjectPlan | null;
  tasks: Task[];
  log: LogEntry[];
  round: number;
  bugs: Bug[];
  result: ProjectResult | null;
  error: string | null;
  /** PMとの相談（指示文づくり）の様子 */
  interview: Interview | null;
}

export interface Interview {
  order: Order;
  turns: InterviewTurn[];
  /** PMの最新の返事。考え中はnull */
  current: InterviewStep | null;
}

export const initialState: OfficeState = {
  phase: 'order', plan: null, tasks: [], log: [], round: 0, bugs: [], result: null, error: null, interview: null,
};

export type Action =
  | { type: 'ordered'; request: string; keepLog?: boolean }
  /** PMとの相談 */
  | { type: 'interview-start'; order: Order }
  | { type: 'interview-step'; step: InterviewStep }
  | { type: 'interview-answer'; answer: string }
  | { type: 'event'; event: CompanyEvent }
  | { type: 'approved' }
  /** 納品したものへの追加注文 */
  | { type: 'revise'; request: string; plan: ProjectPlan }
  | { type: 'failed'; message: string }
  | { type: 'reset' };

let nextLogId = 1;
function say(state: OfficeState, entry: Omit<LogEntry, 'id'>): LogEntry[] {
  return [...state.log, { id: nextLogId++, ...entry }];
}

function replaceTask(tasks: Task[], task: Task): Task[] {
  return tasks.map(t => (t.id === task.id ? task : t));
}

const assigneeOf = (state: OfficeState, department: DepartmentId) =>
  state.tasks.find(t => t.department === department)?.assignee;

/** 会社の出来事（CompanyEvent）を受けて、画面の状態を進める */
export function reducer(state: OfficeState, action: Action): OfficeState {
  switch (action.type) {
    case 'ordered':
      if (action.keepLog) return { ...initialState, phase: 'planning', interview: state.interview, log: say(state, { desk: 'pm', text: 'この指示文で、要件書をまとめます…' }) };
      return { ...initialState, phase: 'planning', log: say(initialState, { desk: 'boss', text: action.request }) };
    case 'interview-start': {
      const log = say(initialState, { desk: 'boss', text: action.order.request });
      return { ...initialState, phase: 'interview', interview: { order: action.order, turns: [], current: null }, log: [...log, { id: nextLogId++, desk: 'pm', text: '社長の席で、社長と指示文を相談しています。' }] };
    }
    case 'interview-step': {
      if (!state.interview) return state;
      const { step } = action;
      const order = step.kind ? { ...state.interview.order, kind: step.kind } : state.interview.order;
      return { ...state, interview: { ...state.interview, order, current: step } };
    }
    case 'interview-answer': {
      const iv = state.interview;
      if (!iv?.current?.question) return state;
      const turn = { question: iv.current.question, choices: iv.current.choices, answer: action.answer };
      return { ...state, interview: { ...iv, turns: [...iv.turns, turn], current: null } };
    }
    case 'revise': {
      let log = say(state, { desk: 'boss', text: `追加注文：${action.request}` });
      log = [...log, { id: nextLogId++, desk: 'pm', text: `追加注文、承りました。第${action.plan.revision ?? 2}版として、開発部に改修をお願いします。` }];
      return { ...state, phase: 'working', plan: action.plan, tasks: action.plan.tasks, log, round: 0, bugs: [], error: null };
    }
    case 'approved':
      return { ...state, phase: 'working', log: say(state, { desk: 'boss', text: 'この内容で発注します！' }) };
    case 'failed':
      return { ...state, phase: 'error', error: action.message, log: say(state, { desk: 'pm', text: `トラブルが起きました：${action.message}`, tone: 'bug' }) };
    case 'reset':
      return initialState;
    case 'event':
      return onEvent(state, action.event);
  }
}

function onEvent(state: OfficeState, e: CompanyEvent): OfficeState {
  switch (e.type) {
    case 'planning-started':
      return { ...state, log: say(state, { desk: 'pm', text: '案件を受け取りました。要件書をまとめます…' }) };
    case 'spec-ready': {
      const plan = { spec: e.spec, tasks: e.tasks };
      const team = e.tasks.filter(t => t.reason).map(t => `「${t.title}」は${t.reason}`).join('、');
      let log = say(state, { desk: 'pm', text: team ? `担当を決めました。${team}にお願いします。` : '担当を決めました。' });
      log = [...log, { id: nextLogId++, desk: 'pm', text: '要件書です。確認をお願いします。', kind: 'spec' }];
      return { ...state, phase: 'review', plan, tasks: e.tasks, log };
    }
    case 'task-started':
      return {
        ...state,
        tasks: replaceTask(state.tasks, e.task),
        log: say(state, { desk: e.task.department, employeeId: e.task.assignee, text: startLine(e.task) }),
      };
    case 'task-done':
      return {
        ...state,
        tasks: replaceTask(state.tasks, e.task),
        log: e.task.department === 'dev' || e.task.department === 'qa'
          ? state.log
          : say(state, { desk: e.task.department, employeeId: e.task.assignee, text: `「${e.task.title}」ができました。開発部さんに渡します！`, tone: 'good' }),
      };
    case 'task-updated': {
      const text = e.task.status === 'review' ? 'できました！QA部さん、確認お願いします。' : '差し戻し、了解です。直します！';
      return {
        ...state,
        tasks: replaceTask(state.tasks, e.task),
        log: say(state, { desk: e.task.department, employeeId: e.task.assignee, text }),
      };
    }
    case 'handoff':
      return state;
    case 'qa-started':
      return { ...state, round: e.round, log: say(state, { desk: 'qa', employeeId: assigneeOf(state, 'qa'), text: `${e.round}回目のチェック：実際に動かしてみます…` }) };
    case 'bugs-found':
      return {
        ...state,
        bugs: [...state.bugs, ...e.bugs],
        log: say(state, { desk: 'qa', employeeId: assigneeOf(state, 'qa'), text: `バグを${e.bugs.length}件見つけました：${e.bugs.map(bugLine).join(' / ')}`, tone: 'bug' }),
      };
    case 'fix-started':
      return { ...state, log: say(state, { desk: 'pm', text: '開発部に差し戻します。' }) };
    case 'qa-passed':
      return { ...state, log: say(state, { desk: 'qa', employeeId: assigneeOf(state, 'qa'), text: '問題ありません。合格です！', tone: 'good' }) };
    case 'gave-up':
      return { ...state, log: say(state, { desk: 'pm', text: '修正の上限に達しました。いまの状態で納品します。', tone: 'bug' }) };
    case 'project-done':
      return {
        ...state,
        phase: 'done',
        result: e.result,
        tasks: e.result.tasks,
        log: say(state, {
          desk: 'pm',
          text: e.result.passed ? '社長、納品です！遊んでみてください。' : '納品します（直しきれていない所があります）。',
          tone: e.result.passed ? 'good' : 'bug',
        }),
      };
  }
}

function startLine(task: Task): string {
  if (task.department === 'dev') return task.id.startsWith('r') ? '追加注文を読んで、前のものを直します！' : '要件書とメモを読んで、作り始めます！';
  if (task.department === 'qa') return 'テストの準備をします。';
  return `「${task.title}」に取りかかります。`;
}

export function bugLine(b: Bug): string {
  return b.source === 'runtime' ? `［実際のエラー］${b.message}` : b.message;
}
