import { describe, expect, it } from 'vitest';
import { extractHtml, extractJson } from '../src/parse';
import { parsePlan, parseQa } from '../src/company';

describe('extractJson', () => {
  it('```json のコードブロックから取り出す', () => {
    expect(extractJson('はい。\n```json\n{"a":1}\n```\n以上です')).toEqual({ a: 1 });
  });
  it('前後に文章があっても { から } までを読む', () => {
    expect(extractJson('結果は {"pass":true,"bugs":[]} です')).toEqual({ pass: true, bugs: [] });
  });
  it('JSONがなければエラーにする', () => {
    expect(() => extractJson('JSONはありません')).toThrow();
  });
});

describe('extractHtml', () => {
  it('```html のコードブロックから取り出す', () => {
    expect(extractHtml('どうぞ\n```html\n<!DOCTYPE html><p>hi</p>\n```')).toBe('<!DOCTYPE html><p>hi</p>');
  });
  it('コードブロックがなくてもHTMLそのものなら読む', () => {
    expect(extractHtml('<html><body>ok</body></html>')).toBe('<html><body>ok</body></html>');
  });
  it('HTMLがなければ null', () => {
    expect(extractHtml('すみません、作れませんでした')).toBeNull();
  });
});

describe('parsePlan', () => {
  it('企画部とデザイン部以外の仕事は捨てる', () => {
    const plan = parsePlan(JSON.stringify({
      summary: 'クリックゲーム',
      requirements: ['クリックで点数が増える'],
      tasks: [
        { department: 'planning', title: 'ルール', instructions: 'ルールを決める' },
        { department: 'dev', title: '実装', instructions: '作る' },
        { department: 'sales', title: '営業', instructions: '売る' },
        null,
      ],
    }));
    expect(plan.tasks.map(t => t.department)).toEqual(['planning']);
  });
  it('要件書がなければエラーにする', () => {
    expect(() => parsePlan('{"tasks":[]}')).toThrow();
  });
});

describe('parseQa', () => {
  it('合格', () => {
    expect(parseQa('{"pass":true,"bugs":[]}')).toEqual({ pass: true, bugs: [] });
  });
  it('不合格なのに理由がなければ、バグとして扱う', () => {
    const r = parseQa('{"pass":false,"bugs":[]}');
    expect(r.pass).toBe(false);
    expect(r.bugs).toHaveLength(1);
  });
  it('pass が true でもバグが書かれていれば不合格', () => {
    expect(parseQa('{"pass":true,"bugs":["点数が増えない"]}').pass).toBe(false);
  });
});
