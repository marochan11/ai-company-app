export type DepartmentId = 'planning' | 'design' | 'dev' | 'qa';

export const DEPARTMENT_NAMES: Record<DepartmentId, string> = {
  planning: '企画部',
  design: 'デザイン部',
  dev: '開発部',
  qa: 'QA部',
};

/** 社長（使う人）が出す案件。ヒアリングの答えも含む。 */
export interface Order {
  request: string;
  answers: Record<string, string>;
}

/** PMがまとめる要件書。 */
export interface Spec {
  summary: string;
  requirements: string[];
}

export type TaskStatus = 'todo' | 'doing' | 'review' | 'done';

export interface Task {
  id: string;
  department: DepartmentId;
  title: string;
  instructions: string;
  status: TaskStatus;
  output?: string;
}

export interface Bug {
  /** runtime: 小窓で実際に出たエラー / review: QAのAIの指摘 */
  source: 'runtime' | 'review';
  message: string;
}

export interface ProjectResult {
  spec: Spec;
  tasks: Task[];
  html: string;
  /** QAがチェックした回数 */
  qaRounds: number;
  bugsFound: Bug[];
  passed: boolean;
}

/** 画面に知らせる会社の出来事。画面はこれを受け取ってカンバンやキャラを動かす。 */
export type CompanyEvent =
  | { type: 'planning-started' }
  | { type: 'spec-ready'; spec: Spec; tasks: Task[] }
  | { type: 'task-started'; task: Task }
  | { type: 'task-done'; task: Task }
  /** 差し戻しなどで仕事の状態だけが変わった */
  | { type: 'task-updated'; task: Task }
  | { type: 'qa-started'; round: number }
  | { type: 'bugs-found'; round: number; bugs: Bug[] }
  | { type: 'fix-started'; round: number }
  | { type: 'qa-passed'; round: number }
  | { type: 'gave-up'; round: number; bugs: Bug[] }
  | { type: 'project-done'; result: ProjectResult };
