import { describe, expect, it } from 'vitest';
import { executeProject, planProject, planRevision, runProject } from '../src/company';
import { FakeAI, type FakeRule } from '../src/fake-ai';
import { TAG } from '../src/prompts';
import type { CompanyEvent, Order } from '../src/types';

const ORDER: Order = { request: 'ゲームを作って', answers: { genre: 'クリック連打', difficulty: 'やさしい' } };

const PLAN = JSON.stringify({
  summary: 'クリックすると点数が増えるゲーム',
  requirements: ['ボタンを押すと点数が1増える', '点数が画面に表示される'],
  tasks: [
    { department: 'planning', title: 'ルールを決める', instructions: '遊び方を3行で' },
    { department: 'design', title: '配色を決める', instructions: 'かわいい配色' },
  ],
});
const HTML_V1 = '```html\n<!DOCTYPE html><button>v1</button>\n```';
const HTML_V2 = '```html\n<!DOCTYPE html><button>v2</button>\n```';
const PASS = '{"pass":true,"bugs":[]}';
const FAIL = '{"pass":false,"bugs":["点数が増えない"]}';

function rules(overrides: Partial<Record<keyof typeof TAG, FakeRule['reply']>> = {}, delayMs = 0): FakeRule[] {
  return [
    { match: TAG.pm, reply: overrides.pm ?? PLAN },
    { match: TAG.planning, reply: overrides.planning ?? '- ボタンを押す', delayMs },
    { match: TAG.design, reply: overrides.design ?? '- ピンクと白', delayMs },
    { match: TAG.build, reply: overrides.build ?? HTML_V1 },
    { match: TAG.fix, reply: overrides.fix ?? HTML_V2 },
    { match: TAG.qa, reply: overrides.qa ?? PASS },
  ];
}

function collect() {
  const events: CompanyEvent[] = [];
  return { events, onEvent: (e: CompanyEvent) => events.push(e) };
}

describe('runProject', () => {
  it('バグがなければ、1回のQAで合格して完成する', async () => {
    const ai = new FakeAI(rules());
    const result = await runProject(ORDER, { ai });
    expect(result.passed).toBe(true);
    expect(result.qaRounds).toBe(1);
    expect(result.html).toContain('v1');
    expect(ai.callsWith(TAG.fix)).toBe(0);
  });

  it('PMがQAの仕事を入れなくても、開発部とQA部は必ず入る', async () => {
    const noTasks = JSON.stringify({ summary: 'ゲーム', requirements: ['動く'], tasks: [] });
    const ai = new FakeAI(rules({ pm: noTasks }));
    const result = await runProject(ORDER, { ai });
    expect(result.tasks.map(t => t.department)).toEqual(['dev', 'qa']);
    expect(ai.callsWith(TAG.qa)).toBe(1);
  });

  it('企画部とデザイン部は同時に作業する', async () => {
    const { events, onEvent } = collect();
    const ai = new FakeAI(rules({}, 20));
    await runProject(ORDER, { ai, onEvent });
    const log = events
      .filter(e => e.type === 'task-started' || e.type === 'task-done')
      .map(e => `${e.type}:${(e as { task: { department: string } }).task.department}`);
    // 2人とも始まってから、どちらかが終わる
    expect(log.slice(0, 2).sort()).toEqual(['task-started:design', 'task-started:planning']);
  });

  it('QAがバグを見つけたら差し戻し、直ったら合格する', async () => {
    const { events, onEvent } = collect();
    const ai = new FakeAI(rules({ qa: n => (n === 1 ? FAIL : PASS) }));
    const result = await runProject(ORDER, { ai, onEvent });
    expect(result.passed).toBe(true);
    expect(result.qaRounds).toBe(2);
    expect(result.html).toContain('v2');
    expect(result.bugsFound).toEqual([{ source: 'review', message: '点数が増えない' }]);
    const types = events.map(e => e.type);
    expect(types).toContain('bugs-found');
    expect(types.indexOf('fix-started')).toBeGreaterThan(types.indexOf('bugs-found'));
    expect(types.at(-1)).toBe('project-done');
  });

  it('直らないときは、修正の上限で打ち切る', async () => {
    const { events, onEvent } = collect();
    const ai = new FakeAI(rules({ qa: FAIL }));
    const result = await runProject(ORDER, { ai, onEvent, maxFixRounds: 2 });
    expect(result.passed).toBe(false);
    expect(ai.callsWith(TAG.fix)).toBe(2);
    expect(result.qaRounds).toBe(3);
    expect(events.some(e => e.type === 'gave-up')).toBe(true);
  });

  it('小窓で出た実際のエラーは、QAのAIが合格と言ってもバグとして扱う', async () => {
    let runs = 0;
    const runHtml = async () => (++runs === 1 ? ['ReferenceError: scoree is not defined'] : []);
    const ai = new FakeAI(rules());
    const result = await runProject(ORDER, { ai, runHtml });
    expect(result.passed).toBe(true);
    expect(result.qaRounds).toBe(2);
    expect(result.bugsFound[0]).toEqual({ source: 'runtime', message: 'ReferenceError: scoree is not defined' });
    // 実際のエラーは修正の依頼に入る
    const fixCall = ai.calls.find(c => c.prompt.includes(TAG.fix));
    expect(fixCall?.prompt).toContain('［実際のエラー］ReferenceError');
  });

  it('部署ごとに使うモデルの大きさを変える', async () => {
    const ai = new FakeAI(rules());
    await runProject(ORDER, { ai });
    const tierOf = (tag: string) => ai.calls.find(c => c.prompt.includes(tag))?.options?.tier;
    expect(tierOf(TAG.planning)).toBe('quick');
    expect(tierOf(TAG.build)).toBe('complex');
  });

  it('PMの計画を確認してから発注できる（計画と実行を分けて動かせる）', async () => {
    const ai = new FakeAI(rules());
    const plan = await planProject(ORDER, { ai });
    expect(plan.spec.requirements).toHaveLength(2);
    expect(ai.callsWith(TAG.build)).toBe(0);
    const result = await executeProject(plan, { ai });
    expect(result.passed).toBe(true);
    // 計画のオブジェクトは書き換えない
    expect(plan.tasks.every(t => t.status === 'todo')).toBe(true);
  });

  it('差し戻されると、開発部の仕事が作業中に戻ったことを知らせる', async () => {
    const { events, onEvent } = collect();
    const ai = new FakeAI(rules({ qa: n => (n === 1 ? FAIL : PASS) }));
    await runProject(ORDER, { ai, onEvent });
    const devStatuses = events
      .filter(e => e.type === 'task-updated')
      .map(e => (e as { task: { status: string } }).task.status);
    expect(devStatuses).toEqual(['review', 'doing', 'review']);
  });

  it('開発部の返事にHTMLがなければエラーにする', async () => {
    const ai = new FakeAI(rules({ build: 'すみません、作れませんでした' }));
    await expect(runProject(ORDER, { ai })).rejects.toThrow('HTML');
  });
});

describe('追加注文（改修）', () => {
  it('前のコードをもとに開発部が改修し、QAが確かめて第2版になる', async () => {
    const ai = new FakeAI([
      ...rules(),
      { match: TAG.revise, reply: '```html\n<!DOCTYPE html><button>v1 赤</button>\n```' },
    ]);
    const first = await runProject(ORDER, { ai });
    const plan = planRevision(first, 'ボタンを赤くして');
    expect(plan.tasks.map(t => t.department)).toEqual(['dev', 'qa']);
    expect(plan.spec.requirements.at(-1)).toBe('追加注文：ボタンを赤くして');
    const events: CompanyEvent[] = [];
    const second = await executeProject(plan, { ai, onEvent: e => events.push(e) });
    expect(second.revision).toBe(2);
    expect(second.html).toContain('赤');
    const revise = ai.calls.find(c => c.prompt.includes(TAG.revise))!;
    expect(revise.prompt).toContain('ボタンを赤くして');
    expect(revise.prompt).toContain('v1'); // 前のコードが入っている
    expect(revise.options?.tier).toBe('complex');
    // 企画部とデザイン部は呼ばない（最初の1回だけ）
    expect(ai.callsWith(TAG.planning)).toBe(1);
    expect(events.some(e => e.type === 'handoff' && e.item === '追加注文')).toBe(true);
  });

  it('空の追加注文は受け付けない', async () => {
    const first = await runProject(ORDER, { ai: new FakeAI(rules()) });
    expect(() => planRevision(first, '  ')).toThrow('追加注文');
  });
});
