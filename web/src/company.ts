import { buildCompanyBook, MAX_SKILLS, type CompanyBook } from '../../core/src/staff';

/** company/ のmdを、ビルドのときにアプリへ組み込む */
const files = import.meta.glob('../../company/**/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

export const baseBook: CompanyBook = buildCompanyBook(files);

const KEY = 'ai-company:skills:v1';

/** 研修で身につけたスキル（社員id → スキルid）。このブラウザにだけ保存する。 */
export type LearnedSkills = Record<string, string[]>;

export function loadLearned(): LearnedSkills {
  try {
    const raw = localStorage.getItem(KEY);
    const data = raw ? (JSON.parse(raw) as unknown) : {};
    return data && typeof data === 'object' ? (data as LearnedSkills) : {};
  } catch {
    return {};
  }
}

export function saveLearned(learned: LearnedSkills): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(learned));
  } catch {
    // 保存できない環境では、開いている間だけ覚えておく
  }
}

/** mdの初期スキルに、研修で身につけたスキルを足した会社の設定 */
export function withLearned(book: CompanyBook, learned: LearnedSkills): CompanyBook {
  return {
    ...book,
    employees: book.employees.map(e => {
      const extra = (learned[e.id] ?? []).filter(id => book.skills.some(s => s.id === id && s.department === e.department));
      return { ...e, skills: [...new Set([...e.skills, ...extra])].slice(0, MAX_SKILLS) };
    }),
  };
}
