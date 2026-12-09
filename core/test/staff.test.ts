import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { runProject } from '../src/company';
import { FakeAI } from '../src/fake-ai';
import { TAG } from '../src/prompts';
import { buildCompanyBook, matchSkills, parseFrontmatter, pickEmployee, skillsOf, type CompanyBook } from '../src/staff';
import type { CompanyEvent } from '../src/types';

const ROOT = fileURLToPath(new URL('../../company', import.meta.url));

function readCompany(): Record<string, string> {
  const files: Record<string, string> = {};
  const walk = (dir: string) => {
    for (const ent of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, ent.name);
      if (ent.isDirectory()) walk(p);
      else if (ent.name.endsWith('.md')) files[relative(ROOT, p).split('\\').join('/')] = readFileSync(p, 'utf8');
    }
  };
  walk(ROOT);
  return files;
}

const book = (): CompanyBook => buildCompanyBook(readCompany());

describe('会社の設定（company/ のmd）', () => {
  it('mdの先頭の設定と本文を分けられる', () => {
    const { data, body } = parseFrontmatter('---\nid: a\nlikes: [クイズ, "パズル"]\n---\n本文');
    expect(data).toEqual({ id: 'a', likes: ['クイズ', 'パズル'] });
    expect(body).toBe('本文');
  });

  it('社員10人・全部署の仕事のしかた・会社のルールが読める', () => {
    const b = book();
    expect(b.employees).toHaveLength(10);
    expect(Object.keys(b.guides).sort()).toEqual(['design', 'dev', 'planning', 'pm', 'qa']);
    expect(b.rules).toContain('1つのHTMLファイル');
    // スキルはすべて、その部署の社員がいる
    for (const s of b.skills) expect(b.employees.some(e => e.department === s.department)).toBe(true);
  });

  it('ヒアリングの答えに合う、好きなものを持った社員を選ぶ', () => {
    const b = book();
    const quiz = pickEmployee(b, 'planning', { request: 'ゲーム', answers: { genre: 'クイズ' } });
    expect(quiz?.employee.id).toBe('plan-tanaka');
    expect(quiz?.reason).toContain('クイズ');
    const retro = pickEmployee(b, 'design', { request: 'ゲーム', answers: { mood: 'レトロ' } });
    expect(retro?.employee.id).toBe('design-kuroki');
  });

  it('社長の言葉から、身につけられるスキルを探す（同じ部署・未修得のものだけ）', () => {
    const b = book();
    const kuroki = b.employees.find(e => e.id === 'design-kuroki')!;
    expect(matchSkills(b, kuroki, 'もっとレトロにして').map(s => s.id)).toEqual(['retro-colors']);
    expect(matchSkills(b, kuroki, 'スマホのタップで遊べるように')).toEqual([]);
    const learned = { ...kuroki, skills: ['retro-colors'] };
    expect(matchSkills(b, learned, 'レトロ')).toEqual([]);
    expect(skillsOf(b, learned).map(s => s.name)).toEqual(['レトロ配色']);
  });
});

describe('社員の設定で会社を動かす', () => {
  const PLAN = JSON.stringify({
    summary: 'クイズ', requirements: ['問題が出る'],
    tasks: [{ department: 'planning', title: '問題を考える', instructions: '3問' }],
  });
  const rules = () => [
    { match: TAG.pm, reply: PLAN },
    { match: TAG.planning, reply: '- 問題' },
    { match: TAG.build, reply: '```html\n<!DOCTYPE html><p>q</p>\n```' },
    { match: TAG.qa, reply: '{"pass":true,"bugs":[]}' },
  ];

  it('担当と理由が決まり、依頼文には仕事のしかたとスキルが入り、プロフィールは入らない', async () => {
    const b = book();
    b.employees = b.employees.map(e => (e.id === 'plan-tanaka' ? { ...e, skills: ['howto-first'] } : e));
    const ai = new FakeAI(rules());
    const result = await runProject({ request: 'クイズを作って', answers: { genre: 'クイズ' } }, { ai, book: b });
    const planning = result.tasks.find(t => t.department === 'planning')!;
    expect(planning.assignee).toBe('plan-tanaka');
    const prompt = ai.calls.find(c => c.prompt.includes(TAG.planning))!.prompt;
    expect(prompt).toContain('田中 ひより');
    expect(prompt).toContain('# 仕事のしかた');
    expect(prompt).toContain('遊び方を最初に見せる');
    expect(prompt).not.toContain('なぞなぞを考えている'); // プロフィールは入れない
    expect(ai.calls[0]!.prompt).toContain('# 会社のルール');
  });

  it('書類の受け渡しを、PM→部署→開発→QA→PM→社長の順に知らせる', async () => {
    const events: CompanyEvent[] = [];
    await runProject({ request: 'クイズ', answers: {} }, { ai: new FakeAI(rules()), book: book(), onEvent: e => events.push(e) });
    const hands = events.flatMap(e => (e.type === 'handoff' ? [`${e.from}>${e.to}`] : []));
    expect(hands).toEqual(['pm>planning', 'planning>dev', 'dev>qa', 'qa>pm', 'pm>boss']);
  });
});

describe('作るものを選ぶ（ゲーム・Webページ・プレゼン・ツール）', () => {
  it('4種類の決まりが読める', () => {
    expect(Object.keys(book().kinds).sort()).toEqual(['game', 'slides', 'tool', 'web']);
  });

  it('Webページを頼むと、全員の依頼文にWebページの決まりが入り、結果にも残る', async () => {
    const ai = new FakeAI([
      { match: TAG.pm, reply: '{"summary":"パン屋のページ","requirements":["店名が出る"],"tasks":[]}' },
      { match: TAG.build, reply: '```html\n<!DOCTYPE html><h1>パン</h1>\n```' },
      { match: TAG.qa, reply: '{"pass":true,"bugs":[]}' },
    ]);
    const result = await runProject({ kind: 'web', request: 'パン屋さんのページ', answers: { purpose: 'お店' } }, { ai, book: book() });
    expect(result.kind).toBe('web');
    expect(ai.calls[0]!.prompt).toContain('作るもの：Webページ');
    for (const c of ai.calls) expect(c.prompt).toContain('スマホの幅（375px）');
    // PMが企画とデザインの仕事を入れなければ、開発とQAだけで作る
    expect(result.tasks.map(t => t.department)).toEqual(['dev', 'qa']);
  });

  it('種類を指定しない案件はゲームとして扱う', async () => {
    const ai = new FakeAI([
      { match: TAG.pm, reply: '{"summary":"g","requirements":["r"],"tasks":[]}' },
      { match: TAG.build, reply: '```html\n<!DOCTYPE html><p>g</p>\n```' },
      { match: TAG.qa, reply: '{"pass":true,"bugs":[]}' },
    ]);
    const result = await runProject({ request: 'ゲーム', answers: {} }, { ai, book: book() });
    expect(result.kind).toBe('game');
    expect(ai.calls[1]!.prompt).toContain('今回作るもの：ゲーム');
  });
});
