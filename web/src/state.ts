import { DEPARTMENT_NAMES } from '../../core/src/types';
import type { Bug, CompanyEvent, DepartmentId, ProjectPlan, ProjectResult, Task } from '../../core/src';

export type Phase = 'order' | 'planning' | 'review' | 'working' | 'done' | 'error';

export interface LogEntry {
  id: number;
  who: DepartmentId | 'pm' | 'boss';
  text: string;
  tone?: 'bug' | 'good';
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
function say(state: OfficeState, who: LogEntry['who'], text: string, tone?: LogEntry['tone']): LogEntry[] {
  return [...state.log, { id: nextLogId++, who, text, tone }];
}

function replaceTask(tasks: Task[], task: Task): Task[] {
  return tasks.map(t => (t.id === task.id ? task : t));
}

/** 会社の出来事（CompanyEvent）を受けて、画面の状態を進める */
export function reducer(state: OfficeState, action: Action): OfficeState {
  switch (action.type) {
    case 'ordered':
      return { ...initialState, phase: 'planning', log: say(initialState, 'boss', action.request) };
    case 'approved':
      return { ...state, phase: 'working', log: say(state, 'boss', 'この内容で発注します！') };
    case 'failed':
      return { ...state, phase: 'error', error: action.message, log: say(state, 'pm', `トラブルが起きました：${action.message}`, 'bug') };
    case 'reset':
      return initialState;
    case 'event':
      return onEvent(state, action.event);
  }
}

function onEvent(state: OfficeState, e: CompanyEvent): OfficeState {
  switch (e.type) {
    case 'planning-started':
      return { ...state, log: say(state, 'pm', '案件を受け取りました。要件書をまとめます…') };
    case 'spec-ready':
      return {
        ...state,
        phase: 'review',
        plan: { spec: e.spec, tasks: e.tasks },
        tasks: e.tasks,
        log: say(state, 'pm', `要件書ができました。仕事を${e.tasks.length}つに分けました。確認をお願いします。`),
      };
    case 'task-started':
      return {
        ...state,
        tasks: replaceTask(state.tasks, e.task),
        log: say(state, e.task.department, startLine(e.task)),
      };
    case 'task-done':
      return {
        ...state,
        tasks: replaceTask(state.tasks, e.task),
        log: e.task.department === 'dev' || e.task.department === 'qa'
          ? state.log
          : say(state, e.task.department, `「${e.task.title}」が終わりました。`, 'good'),
      };
    case 'task-updated': {
      const text = e.task.status === 'review'
        ? 'できました！QA部さん、確認お願いします。'
        : '差し戻し、了解です。直します！';
      return { ...state, tasks: replaceTask(state.tasks, e.task), log: say(state, e.task.department, text) };
    }
    case 'qa-started':
      return { ...state, round: e.round, log: say(state, 'qa', `${e.round}回目のチェック：実際に動かしてみます…`) };
    case 'bugs-found':
      return {
        ...state,
        bugs: [...state.bugs, ...e.bugs],
        log: say(state, 'qa', `バグを${e.bugs.length}件見つけました：${e.bugs.map(bugLine).join(' / ')}`, 'bug'),
      };
    case 'fix-started':
      return { ...state, log: say(state, 'pm', '開発部に差し戻します。') };
    case 'qa-passed':
      return { ...state, log: say(state, 'qa', '問題ありません。合格です！', 'good') };
    case 'gave-up':
      return { ...state, log: say(state, 'pm', '修正の上限に達しました。いまの状態で納品します。', 'bug') };
    case 'project-done':
      return {
        ...state,
        phase: 'done',
        result: e.result,
        tasks: e.result.tasks,
        log: say(state, 'pm', e.result.passed ? '納品です！遊んでみてください。' : '納品します（直しきれていない所があります）。', e.result.passed ? 'good' : 'bug'),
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

export const WHO_NAMES: Record<LogEntry['who'], string> = { ...DEPARTMENT_NAMES, pm: 'PM', boss: '社長（あなた）' };
