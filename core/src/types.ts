export type DepartmentId = 'planning' | 'design' | 'dev' | 'qa';

export const DEPARTMENT_NAMES: Record<DepartmentId, string> = {
  planning: '企画部',
  design: 'デザイン部',
  dev: '開発部',
  qa: 'QA部',
};

/** 作れるもの（どれも1つのHTML） */
export type OrderKind = 'game' | 'web' | 'slides' | 'tool';

/** 社長（使う人）が出す案件。ヒアリングの答えも含む。 */
export interface Order {
  /** 作るもの。なければゲーム */
  kind?: OrderKind;
  request: string;
  answers: Record<string, string>;
  /** 作るものに入れる情報（店名・発表のタイトルなど、入力欄のid → 中身） */
  details?: Record<string, string>;
  /** 社長が自由に書き足したひとこと */
  note?: string;
  /** PMと相談してまとめた指示文（いちばん大事な情報） */
  brief?: string;
}

/** PMがまとめる要件書。 */
export interface Spec {
  /** 作るもの（案件から引き継ぐ） */
  kind?: OrderKind;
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
  /** 担当する社員のid（company/employees のmd） */
  assignee?: string;
  /** PMがその社員を選んだ理由 */
  reason?: string;
}

/** 書類やコードを渡す相手。社長（boss）とPM・人事も含む。 */
export type Desk = DepartmentId | 'pm' | 'hr' | 'boss';

export interface Handoff {
  from: Desk;
  to: Desk;
  /** 画面に出す書類の名前 */
  item: string;
  kind: 'doc' | 'code' | 'bug';
}

export interface Bug {
  /** runtime: 小窓で実際に出たエラー / review: QAのAIの指摘 */
  source: 'runtime' | 'review';
  message: string;
}

export interface ProjectResult {
  kind: OrderKind;
  spec: Spec;
  tasks: Task[];
  html: string;
  /** QAがチェックした回数 */
  qaRounds: number;
  bugsFound: Bug[];
  passed: boolean;
  /** 何版目か（追加注文のたびに増える） */
  revision?: number;
}

/** 画面に知らせる会社の出来事。画面はこれを受け取ってカンバンやキャラを動かす。 */
export type CompanyEvent =
  | { type: 'planning-started' }
  | { type: 'spec-ready'; spec: Spec; tasks: Task[] }
  | { type: 'task-started'; task: Task }
  | { type: 'task-done'; task: Task }
  /** 差し戻しなどで仕事の状態だけが変わった */
  | { type: 'task-updated'; task: Task }
  /** 書類・コード・バグの報告が、席から席へ渡った */
  | ({ type: 'handoff' } & Handoff)
  | { type: 'qa-started'; round: number }
  | { type: 'bugs-found'; round: number; bugs: Bug[] }
  | { type: 'fix-started'; round: number }
  | { type: 'qa-passed'; round: number }
  | { type: 'gave-up'; round: number; bugs: Bug[] }
  | { type: 'project-done'; result: ProjectResult };

/** PMの質問と、社長の答え */
export interface InterviewTurn {
  question: string;
  choices: string[];
  answer: string;
}

/** PMとの相談の1回分。次の質問と、ここまでで育った指示文。 */
export interface InterviewStep {
  /** これで十分なので、質問は終わり */
  done: boolean;
  question?: string;
  choices: string[];
  /** 社長の言葉としてまとめた指示文 */
  draft: string;
  /** PMが判断した、作るものの種類 */
  kind?: OrderKind;
}
