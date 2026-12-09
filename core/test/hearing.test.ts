import { describe, expect, it } from 'vitest';
import { buildRequest, orderToText, visibleFields } from '../src/hearing';

describe('ボタンで案件を作る', () => {
  it('えらんだ答えと入れた情報から、案件の1文ができる', () => {
    expect(buildRequest('web', { purpose: 'お店', mood: 'あたたかい' }, { name: 'こむぎ堂' }))
      .toBe('あたたかい雰囲気の、「こむぎ堂」のお店のWebページ');
    expect(buildRequest('slides', { purpose: '発表', length: '5枚' }, { title: 'AIのチーム開発' }))
      .toBe('「AIのチーム開発」の発表用のプレゼン資料（5枚）');
    expect(buildRequest('game', {})).toBe('ミニゲーム');
  });

  it('クイズの問題の欄は、クイズをえらんだときだけ出る', () => {
    expect(visibleFields('game', { genre: 'よける系' }).map(f => f.id)).not.toContain('quiz');
    expect(visibleFields('game', { genre: 'クイズ' }).map(f => f.id)).toContain('quiz');
  });

  it('入れた情報は「そのまま正確に使う」としてPMに渡り、見えていない欄の中身は渡らない', () => {
    const text = orderToText({
      kind: 'game',
      request: 'クイズゲーム',
      answers: { genre: 'よける系', extras: 'スコア表示、制限時間' },
      details: { title: 'ほしよけ', quiz: '出さない問題' },
      note: 'はやめに',
    });
    expect(text).toContain('入れたいもの（いくつでも） → スコア表示、制限時間');
    expect(text).toContain('そのまま正確に使う');
    expect(text).toContain('- ゲームのタイトル：ほしよけ');
    expect(text).not.toContain('出さない問題');
    expect(text).toContain('社長のひとこと：はやめに');
  });
});
