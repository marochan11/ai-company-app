import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import type { AIClient } from '../../core/src/ai';
import { executeProject, planProject } from '../../core/src/company';
import type { CompanyEvent, Order } from '../../core/src/types';
import { connectClaude, explainError } from './ai/artifact';
import { createPracticeAI } from './ai/practice';
import { runHtml } from './sandbox';
import { initialState, reducer } from './state';
import { Board } from './components/Board';
import { Floor } from './components/Floor';
import { Log } from './components/Log';
import { OrderForm } from './components/OrderForm';
import { Result } from './components/Result';
import { SpecReview } from './components/SpecReview';

type Connection = 'checking' | 'claude' | 'none';

export function App() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [connection, setConnection] = useState<Connection>('checking');
  const [claude, setClaude] = useState<AIClient | null>(null);
  const [practice, setPractice] = useState(false);
  const [lastOrder, setLastOrder] = useState<Order | null>(null);
  // 新しい案件を出したら、前の案件の出来事は無視する
  const runId = useRef(0);

  useEffect(() => {
    connectClaude().then(ai => {
      setClaude(ai);
      setConnection(ai ? 'claude' : 'none');
    });
  }, []);

  const usingPractice = practice || connection !== 'claude';
  const aiRef = useRef<AIClient | null>(null);

  const listener = (id: number) => (event: CompanyEvent) => {
    if (runId.current === id) dispatch({ type: 'event', event });
  };

  const order = useCallback(
    async (o: Order) => {
      const id = ++runId.current;
      const ai = usingPractice || !claude ? createPracticeAI() : claude;
      aiRef.current = ai;
      setLastOrder(o);
      dispatch({ type: 'ordered', request: o.request });
      try {
        await planProject(o, { ai, onEvent: listener(id) });
      } catch (e) {
        if (runId.current === id) dispatch({ type: 'failed', message: explainError(e) });
      }
    },
    [usingPractice, claude],
  );

  const approve = async () => {
    if (!state.plan || !aiRef.current) return;
    const id = runId.current;
    dispatch({ type: 'approved' });
    try {
      await executeProject(state.plan, { ai: aiRef.current, runHtml: html => runHtml(html), onEvent: listener(id) });
    } catch (e) {
      if (runId.current === id) dispatch({ type: 'failed', message: explainError(e) });
    }
  };

  const reset = () => {
    runId.current++;
    dispatch({ type: 'reset' });
  };

  const atOffice = state.phase !== 'order';

  return (
    <div className="mx-auto min-h-screen max-w-6xl px-4 pb-16">
      <header className="flex flex-wrap items-center gap-3 py-5">
        <div className="flex items-center gap-2">
          <span className="grid size-9 place-items-center rounded-xl bg-ink font-bold text-white">AI</span>
          <div>
            <h1 className="text-xl leading-none font-bold">AIカンパニー</h1>
            <p className="mt-1 text-xs text-stone-500">あなたが社長。AI社員がチームでアプリを作ります</p>
          </div>
        </div>
        <div className="ml-auto flex items-center gap-2 text-sm">
          {connection === 'checking' ? (
            <span className="text-stone-400">Claudeを確認中…</span>
          ) : connection === 'claude' ? (
            <label className="flex cursor-pointer items-center gap-2 rounded-full border border-line bg-white px-3 py-1.5">
              <input
                type="checkbox"
                checked={practice}
                disabled={atOffice && state.phase !== 'done' && state.phase !== 'error'}
                onChange={e => setPractice(e.target.checked)}
                className="accent-pm"
              />
              練習モード（Claudeを使わない）
            </label>
          ) : null}
        </div>
      </header>

      {usingPractice && connection !== 'checking' && (
        <p className="mb-4 rounded-2xl bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
          <b>練習モード：</b>本物のAIは使っていません。決まった流れで、チーム開発の様子を体験できます。
          {connection === 'none' && ' 本物のClaudeで動かすには、claude.ai にログインしてこのページを開いてください。'}
        </p>
      )}

      {!atOffice ? (
        <OrderForm onOrder={order} />
      ) : (
        <div className="space-y-4">
          <Floor phase={state.phase} tasks={state.tasks} log={state.log} />
          <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
            <div className="space-y-4">
              {state.phase === 'planning' && (
                <div className="animate-pop rounded-3xl border border-line bg-white p-6 text-center text-stone-500">
                  PMが要件書をまとめています…
                </div>
              )}
              {state.phase === 'review' && state.plan && (
                <SpecReview plan={state.plan} onApprove={approve} onRedo={reset} />
              )}
              {state.phase === 'done' && state.result && <Result result={state.result} onNew={reset} />}
              {state.phase === 'error' && (
                <div className="animate-pop rounded-3xl border border-red-200 bg-red-50 p-6">
                  <p className="font-bold text-red-800">うまく進められませんでした</p>
                  <p className="mt-1 text-sm text-red-700">{state.error}</p>
                  <div className="mt-4 flex gap-2">
                    {lastOrder && (
                      <button onClick={() => order(lastOrder)} className="rounded-xl bg-ink px-5 py-2 font-bold text-white">
                        もう一度
                      </button>
                    )}
                    <button onClick={reset} className="rounded-xl border border-line bg-white px-5 py-2">
                      案件を出し直す
                    </button>
                  </div>
                </div>
              )}
              {state.tasks.length > 0 && <Board tasks={state.tasks} />}
            </div>
            <Log log={state.log} />
          </div>
        </div>
      )}
    </div>
  );
}
