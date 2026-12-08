import type { Bug, CompanyEvent, DepartmentId, Desk, ProjectResult, Task } from '../../core/src/types';
import type { ProjectPlan } from '../../core/src/company';

export type Phase = 'order' | 'planning' | 'review' | 'working' | 'done' | 'error';

export interface LogEntry {
  id: number;
  desk: Desk;
  /** 話している社員のid。なければその部署の代表（PMなど） */
  employeeId?: string;
  text: string;
  tone?: 'bug' | 'good';
  /** 要件書のカード（発注ボタン付き）として出す */
  kind?: 'spec';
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
}

export const initialState: OfficeState = {
  phase: 'order', plan: null, tasks: [], log: [], round: 0, bugs: [], result: null, error: null,
};

export type Action =
  | { type: 'ordered'; request: string }
  | { type: 'event'; event: CompanyEvent }
  | { type: 'approved' }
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
      return { ...initialState, phase: 'planning', log: say(initialState, { desk: 'boss', text: action.request }) };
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
  if (task.department === 'dev') return '要件書とメモを読んで、作り始めます！';
  if (task.department === 'qa') return 'テストの準備をします。';
  return `「${task.title}」に取りかかります。`;
}

export function bugLine(b: Bug): string {
  return b.source === 'runtime' ? `［実際のエラー］${b.message}` : b.message;
}
