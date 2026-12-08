import type { AIClient, AskOptions } from './ai';

export interface FakeRule {
  /** この文字列（役割の印など）を含むプロンプトに答える */
  match: string;
  /** 返事。関数なら、このルールが何回目に呼ばれたか（1から）を受け取る */
  reply: string | ((callNumber: number, prompt: string) => string);
  /** 返事までの待ち時間（並列のテスト用） */
  delayMs?: number;
}

/** テストと開発用の偽物のAI。決まった返事を返し、呼ばれた内容を記録する。 */
export class FakeAI implements AIClient {
  readonly calls: { prompt: string; options?: AskOptions }[] = [];
  private counts = new Map<FakeRule, number>();

  constructor(private readonly rules: FakeRule[]) {}

  async ask(prompt: string, options?: AskOptions): Promise<string> {
    this.calls.push({ prompt, options });
    const rule = this.rules.find(r => prompt.includes(r.match));
    if (!rule) throw new Error(`FakeAI: このプロンプトに答えるルールがありません：${prompt.slice(0, 40)}`);
    const n = (this.counts.get(rule) ?? 0) + 1;
    this.counts.set(rule, n);
    if (rule.delayMs) await new Promise(resolve => setTimeout(resolve, rule.delayMs));
    const text = typeof rule.reply === 'function' ? rule.reply(n, prompt) : rule.reply;
    options?.onText?.(text);
    return text;
  }

  callsWith(match: string): number {
    return this.calls.filter(c => c.prompt.includes(match)).length;
  }
}
