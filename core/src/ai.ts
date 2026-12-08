/**
 * AIに依頼する部分の共通の窓口。
 * 本物（アーティファクトの claude.use("sample")）・記録の再生・テスト用の偽物を、この形にそろえて差し替える。
 */
export type ModelTier = 'quick' | 'default' | 'complex';

export interface AskOptions {
  tier?: ModelTier;
  /** 返事が少しずつ届くたびに、ここまでの全文を渡す */
  onText?: (textSoFar: string) => void;
}

export interface AIClient {
  ask(prompt: string, options?: AskOptions): Promise<string>;
}
