import { describe, expect, it } from 'vitest';
import { interviewStep, parseInterview } from '../src/company';
import { FakeAI } from '../src/fake-ai';
import { orderToText } from '../src/hearing';
import { MAX_QUESTIONS, TAG } from '../src/prompts';
import type { InterviewTurn, Order } from '../src/types';

const ORDER: Order = { kind: 'web', request: '会社のホームページ', answers: {} };
const reply = (o: object) => '```json\n' + JSON.stringify(o) + '\n```';

describe('PMとの相談', () => {
  it('質問と選択肢と、育った指示文を返す', async () => {
    const ai = new FakeAI([{ match: TAG.interview, reply: reply({ draft: '会社のホームページを作ってほしい。', done: false, question: '目的は？', choices: ['集客', '採用', '紹介', '申し込み', '多すぎ'] }) }]);
    const step = await interviewStep(ORDER, [], { ai });
    expect(step).toMatchObject({ done: false, question: '目的は？', choices: ['集客', '採用', '紹介', '申し込み'], draft: '会社のホームページを作ってほしい。' });
    const prompt = ai.calls[0]!.prompt;
    expect(prompt).toContain('内容の順番'); // Webページで聞くこと（内容と流れ）
    expect(prompt).toContain('ページ数');
    expect(prompt).toContain('指示文に書かず、質問もしない'); // 雰囲気やスマホ対応は聞かない
    expect(prompt).toContain('（まだ質問していません）');
    expect(ai.calls[0]!.options?.tier).toBe('default');
  });

  it('これまでの答えがプロンプトに入り、上限まで聞いたら終わる', async () => {
    const turns: InterviewTurn[] = Array.from({ length: MAX_QUESTIONS }, (_, i) => ({ question: `質問${i}`, choices: [], answer: `答え${i}` }));
    const ai = new FakeAI([{ match: TAG.interview, reply: reply({ draft: 'まとめ', done: false, question: 'まだ聞く？', choices: ['a'] }) }]);
    const step = await interviewStep(ORDER, turns, { ai });
    expect(step.done).toBe(true);
    expect(step.question).toBeUndefined();
    expect(ai.calls[0]!.prompt).toContain('社長の答え：答え4');
    expect(ai.calls[0]!.prompt).toContain('もう質問はしない');
  });

  it('質問がなければ終わりとして読む', () => {
    expect(parseInterview('{"draft":"できた"}')).toEqual({ done: true, question: undefined, choices: [], draft: 'できた' });
  });

  it('まとめた指示文は、いちばん大事な情報としてPMの要件書づくりに渡る', () => {
    const text = orderToText({ ...ORDER, brief: '集客のためのページを作ってほしい。' });
    expect(text).toContain('社長の指示文');
    expect(text).toContain('集客のためのページを作ってほしい。');
  });
});

describe('作るものの種類', () => {
  it('案件の文から見当をつける', async () => {
    const { guessKind } = await import('../src/hearing');
    expect(guessKind('授業で使う発表スライド')).toBe('slides');
    expect(guessKind('小学生が遊べる計算ゲーム')).toBe('game');
    expect(guessKind('割り勘を計算するツール')).toBe('tool');
    expect(guessKind('会社のホームページ')).toBe('web');
    expect(guessKind('なにか作って')).toBe('web');
  });

  it('PMが種類を直したら、それを読み取る（変な値は無視）', () => {
    expect(parseInterview('{"kind":"slides","draft":"a","question":"q","choices":["x"]}').kind).toBe('slides');
    expect(parseInterview('{"kind":"movie","draft":"a"}').kind).toBeUndefined();
  });
});
