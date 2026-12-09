import type { DepartmentId, Order, OrderKind } from './types';
import type { PromptContext } from './prompts';

/** 社員がいる部署。PMと人事は案件の作業はしないが、社員としてオフィスにいる。 */
export type StaffDepartment = DepartmentId | 'pm' | 'hr';

export interface Employee {
  id: string;
  name: string;
  kana: string;
  department: StaffDepartment;
  role: string;
  likes: string[];
  strengths: string[];
  catchphrase: string;
  /** 身につけたスキル（部品）のid */
  skills: string[];
  /** プロフィールの文。仕事の依頼文には入れない */
  profile: string;
  /** 元のmdの全文（画面で読めるようにする） */
  source: string;
}

/** 社員に付け外しできる「こだわり」の部品。 */
export interface Skill {
  id: string;
  name: string;
  department: DepartmentId;
  keywords: string[];
  instruction: string;
}

/** company/ フォルダのmdから作る、会社の設定一式。 */
export interface CompanyBook {
  companyName: string;
  rules: string;
  guides: Partial<Record<DepartmentId | 'pm', string>>;
  /** 作るものごとの決まり（kinds/*.md） */
  kinds: Partial<Record<OrderKind, string>>;
  employees: Employee[];
  skills: Skill[];
}

type FrontValue = string | string[];

/** mdの先頭の --- で囲まれた設定と、本文に分ける（key: value と key: [a, b] だけに対応）。 */
export function parseFrontmatter(text: string): { data: Record<string, FrontValue>; body: string } {
  const src = text.replace(/^﻿/, '').replace(/\r\n/g, '\n');
  const m = src.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) return { data: {}, body: src.trim() };
  const data: Record<string, FrontValue> = {};
  for (const line of m[1]!.split('\n')) {
    const kv = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (!kv) continue;
    const value = kv[2]!.trim();
    if (value.startsWith('[') && value.endsWith(']')) {
      data[kv[1]!] = value.slice(1, -1).split(',').map(s => unquote(s.trim())).filter(Boolean);
    } else {
      data[kv[1]!] = unquote(value);
    }
  }
  return { data, body: m[2]!.trim() };
}

function unquote(s: string): string {
  return s.replace(/^["'](.*)["']$/, '$1');
}

const str = (v: FrontValue | undefined): string => (typeof v === 'string' ? v : '');
const list = (v: FrontValue | undefined): string[] => (Array.isArray(v) ? v : v ? [v] : []);

const STAFF_DEPARTMENTS: StaffDepartment[] = ['pm', 'planning', 'design', 'dev', 'qa', 'hr'];
const WORK_DEPARTMENTS: DepartmentId[] = ['planning', 'design', 'dev', 'qa'];

export function parseEmployee(text: string): Employee {
  const { data, body } = parseFrontmatter(text);
  const id = str(data.id);
  const department = str(data.department) as StaffDepartment;
  if (!id || !STAFF_DEPARTMENTS.includes(department)) throw new Error(`社員のmdに id か department がありません：${id || text.slice(0, 30)}`);
  return {
    id,
    name: str(data.name) || id,
    kana: str(data.kana),
    department,
    role: str(data.role),
    likes: list(data.likes),
    strengths: list(data.strengths),
    catchphrase: str(data.catchphrase),
    skills: list(data.skills),
    profile: body,
    source: text,
  };
}

export function parseSkill(text: string): Skill {
  const { data, body } = parseFrontmatter(text);
  const id = str(data.id);
  const department = str(data.department) as DepartmentId;
  if (!id || !WORK_DEPARTMENTS.includes(department)) throw new Error(`スキルのmdに id か department がありません：${id || text.slice(0, 30)}`);
  return { id, name: str(data.name) || id, department, keywords: list(data.keywords), instruction: body };
}

/**
 * company/ 以下のファイル（パス → 中身）から会社の設定を作る。
 * rules.md / departments/*.md / employees/*.md / skills/*.md を見分ける。
 */
export function buildCompanyBook(files: Record<string, string>): CompanyBook {
  const book: CompanyBook = { companyName: 'AIカンパニー', rules: '', guides: {}, kinds: {}, employees: [], skills: [] };
  for (const [path, text] of Object.entries(files).sort(([a], [b]) => a.localeCompare(b))) {
    const p = path.replace(/\\/g, '/');
    if (p.endsWith('/rules.md') || p === 'rules.md') {
      const { data, body } = parseFrontmatter(text);
      book.companyName = str(data.name) || book.companyName;
      book.rules = body.replace(/^#\s.*\n+/, '').trim();
    } else if (p.includes('kinds/')) {
      const { data, body } = parseFrontmatter(text);
      const id = str(data.id) as OrderKind;
      if (id) book.kinds[id] = body;
    } else if (p.includes('departments/')) {
      const { data, body } = parseFrontmatter(text);
      const id = str(data.id) as DepartmentId | 'pm';
      if (id) book.guides[id] = body;
    } else if (p.includes('employees/')) {
      book.employees.push(parseEmployee(text));
    } else if (p.includes('skills/')) {
      book.skills.push(parseSkill(text));
    }
  }
  return book;
}

export const surname = (e: Employee): string => e.name.split(/[\s　]/)[0] ?? e.name;

export function skillsOf(book: CompanyBook, employee: Employee): Skill[] {
  return employee.skills
    .map(id => book.skills.find(s => s.id === id))
    .filter((s): s is Skill => !!s && s.department === employee.department);
}

/** 1人が身につけられるスキルの上限（依頼文が長くなりすぎないように） */
export const MAX_SKILLS = 3;

/** 社長の言葉から、その社員が身につけられるスキルを探す（AIは使わない）。 */
export function matchSkills(book: CompanyBook, employee: Employee, text: string): Skill[] {
  const t = text.trim();
  if (!t) return [];
  return book.skills.filter(s =>
    s.department === employee.department &&
    !employee.skills.includes(s.id) &&
    (s.keywords.some(k => t.includes(k)) || t.includes(s.name)),
  );
}

/** 依頼文に入れる、その社員の仕事の設定。性格やプロフィールは入れない。 */
export function staffContext(book: CompanyBook, employee: Employee | undefined, department: DepartmentId | 'pm', kind?: OrderKind): PromptContext {
  return {
    companyName: book.companyName,
    rules: book.rules,
    guide: book.guides[department],
    kindGuide: kind ? book.kinds[kind] : undefined,
    name: employee?.name,
    skills: employee ? skillsOf(book, employee).map(s => `${s.name}：${s.instruction}`) : [],
  };
}

/**
 * 部署の中から、案件に合う社員を1人選ぶ。
 * 好きなもの（likes）が案件やヒアリングの答えに合う人を優先し、同点なら順番に回す。
 */
export function pickEmployee(book: CompanyBook, department: StaffDepartment, order: Order): { employee: Employee; reason: string } | null {
  const staff = book.employees.filter(e => e.department === department);
  if (staff.length === 0) return null;
  const words = [order.request, ...Object.values(order.answers)].filter(Boolean);
  const matchOf = (e: Employee) => e.likes.find(like => words.some(w => w.includes(like)));
  const scored = staff.map(e => ({ e, like: matchOf(e) }));
  const matched = scored.filter(s => s.like);
  if (matched.length > 0) {
    const pick = matched[order.request.length % matched.length]!;
    return { employee: pick.e, reason: `「${pick.like}」が好きな${surname(pick.e)}さん` };
  }
  const pick = staff[order.request.length % staff.length]!;
  const strength = pick.strengths[0];
  return { employee: pick, reason: strength ? `「${strength}」が得意な${surname(pick)}さん` : `${surname(pick)}さん` };
}
