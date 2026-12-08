import type { AIClient, AskOptions } from '../../../core/src/ai';

/** アーティファクトの中で claude.use('sample') から受け取る関数の形 */
type SampleFn = (
  input: string,
  options?: { modelTier?: 'quick' | 'default' | 'complex'; cache?: boolean; onText?: (p: { text: string }) => void },
) => Promise<{ text: string; truncated?: boolean }>;

declare global {
  interface Window {
    claude?: { use(name: 'sample'): Promise<SampleFn | null> };
  }
}

/** claude.ai のアーティファクトとして開かれていれば、見ている人のClaudeアカウントで動くAIを返す。 */
export async function connectClaude(timeoutMs = 10000): Promise<AIClient | null> {
  if (!window.claude?.use) return null;
  try {
    const sample = await Promise.race([
      window.claude.use('sample'),
      new Promise<null>(resolve => setTimeout(() => resolve(null), timeoutMs)),
    ]);
    return sample ? new ArtifactClaude(sample) : null;
  } catch {
    return null;
  }
}

class ArtifactClaude implements AIClient {
  constructor(private readonly sample: SampleFn) {}

  async ask(prompt: string, options?: AskOptions): Promise<string> {
    const r = await this.sample(prompt, {
      modelTier: options?.tier ?? 'default',
      cache: false,
      onText: options?.onText ? ({ text }) => options.onText?.(text) : undefined,
    });
    return r.text;
  }
}

/** Claudeのエラーを、初心者にもわかる文に直す */
export function explainError(e: unknown): string {
  const code = (e as { code?: string } | null)?.code;
  if (code === 'not_granted') return 'Claudeを使う許可がもらえませんでした。もう一度押して、許可してください。';
  if (code === 'rate_limited') return 'Claudeの使える量の上限に達しました。少し時間をおいてから試してください。';
  return e instanceof Error ? e.message : String(e);
}
