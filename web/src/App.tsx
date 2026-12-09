import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { AIClient } from '../../core/src/ai';
import { executeProject, interviewStep, planProject, planRevision } from '../../core/src/company';
import type { CompanyBook, Skill } from '../../core/src/staff';
import type { CompanyEvent, Order } from '../../core/src/types';
import { guessKind } from '../../core/src/hearing';
import { connectClaude, explainError } from './ai/artifact';
import { createPracticeAI } from './ai/practice';
import { baseBook, loadLearned, saveLearned, withLearned, type LearnedSkills } from './company';
import { runHtml } from './sandbox';
import { initialState, reducer } from './state';
import { Board } from './components/Board';
import { CeoDesk } from './components/CeoDesk';
import { Chat } from './components/Chat';
import { EmployeePanel } from './components/EmployeePanel';
import { Flights, type Flight } from './components/Flights';
import { Office } from './components/Office';
import { Result } from './components/Result';

type Connection = 'checking' | 'claude' | 'none';

let flightId = 1;

export function App() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [connection, setConnection] = useState<Connection>('checking');
  const [claude, setClaude] = useState<AIClient | null>(null);
  const [practice, setPractice] = useState(false);
  const [learned, setLearned] = useState<LearnedSkills>(loadLearned);
  const [openId, setOpenId] = useState<string | null>(null);
  const [flights, setFlights] = useState<Flight[]>([]);
  const book = useMemo(() => withLearned(baseBook, learned), [learned]);
  // 新しい案件を出したら、前の案件の出来事は無視する
  const runId = useRef(0);
  const aiRef = useRef<AIClient | null>(null);
  // 発注した時点の会社の設定で最後まで動かす（途中で研修しても、次の案件から反映）
  const bookRef = useRef<CompanyBook>(book);

  useEffect(() => {
    connectClaude().then(ai => {
      setClaude(ai);
      setConnection(ai ? 'claude' : 'none');
    });
  }, []);

  const usingPractice = practice || connection !== 'claude';
  const working = state.phase === 'interview' || state.phase === 'planning' || state.phase === 'review' || state.phase === 'working';

  const listener = (id: number) => (event: CompanyEvent) => {
    if (runId.current !== id) return;
    if (event.type === 'handoff') {
      const { type: _t, ...h } = event;
      setFlights(f => [...f, { id: flightId++, ...h, delay: Math.min(f.length, 3) * 450 }]);
    }
    dispatch({ type: 'event', event });
  };

  /** 社長の席から案件が来たら、まずPMが質問して指示文を一緒に作る */
  const order = useCallback(
    async (text: string) => {
      const id = ++runId.current;
      const o: Order = { kind: guessKind(text), request: text, answers: {} };
      const ai = usingPractice || !claude ? createPracticeAI(o.kind) : claude;
      aiRef.current = ai;
      bookRef.current = book;
      dispatch({ type: 'interview-start', order: o });
      setFlights(f => [...f, { id: flightId++, from: 'boss', to: 'pm', item: '案件', kind: 'doc' }]);
      try {
        const step = await interviewStep(o, [], { ai, book });
        if (runId.current === id) dispatch({ type: 'interview-step', step });
      } catch (e) {
        if (runId.current === id) dispatch({ type: 'failed', message: explainError(e) });
      }
    },
    [usingPractice, claude, book],
  );

  const answer = async (text: string) => {
    const iv = state.interview;
    if (!iv?.current?.question || !aiRef.current) return;
    const id = runId.current;
    const turns = [...iv.turns, { question: iv.current.question, choices: iv.current.choices, answer: text }];
    dispatch({ type: 'interview-answer', answer: text });
    try {
      const step = await interviewStep(iv.order, turns, { ai: aiRef.current, book: bookRef.current });
      if (runId.current === id) dispatch({ type: 'interview-step', step });
    } catch (e) {
      if (runId.current === id) dispatch({ type: 'failed', message: explainError(e) });
    }
  };

  /** 育った指示文を付けて、PMが要件書をまとめる */
  const finishInterview = async () => {
    const iv = state.interview;
    if (!iv || !aiRef.current) return;
    const id = ++runId.current;
    const draft = iv.current?.draft.trim();
    const o: Order = { ...iv.order, brief: draft || undefined };
    dispatch({ type: 'ordered', request: o.request, keepLog: true });
    try {
      await planProject(o, { ai: aiRef.current, book: bookRef.current, onEvent: listener(id) });
    } catch (e) {
      if (runId.current === id) dispatch({ type: 'failed', message: explainError(e) });
    }
  };

  const approve = async () => {
    if (!state.plan || !aiRef.current) return;
    const id = runId.current;
    dispatch({ type: 'approved' });
    try {
      await executeProject(state.plan, { ai: aiRef.current, book: bookRef.current, runHtml: html => runHtml(html), onEvent: listener(id) });
    } catch (e) {
      if (runId.current === id) dispatch({ type: 'failed', message: explainError(e) });
    }
  };

  /** 納品したものへの追加注文。PMは考えずに、前回と同じ開発部とQA部が直す。 */
  const revise = async (request: string) => {
    if (!state.result || !aiRef.current) return;
    const id = ++runId.current;
    const plan = planRevision(state.result, request);
    dispatch({ type: 'revise', request, plan });
    setFlights(f => [...f, { id: flightId++, from: 'boss', to: 'pm', item: '追加注文', kind: 'doc' }]);
    try {
      await executeProject(plan, { ai: aiRef.current, book: bookRef.current, runHtml: html => runHtml(html), onEvent: listener(id) });
    } catch (e) {
      if (runId.current === id) dispatch({ type: 'failed', message: explainError(e) });
    }
  };

  const reset = () => {
    runId.current++;
    dispatch({ type: 'reset' });
  };

  const updateSkills = (employeeId: string, change: (ids: string[]) => string[]) => {
    setLearned(prev => {
      const next = { ...prev, [employeeId]: change(prev[employeeId] ?? []) };
      saveLearned(next);
      return next;
    });
  };
  const learn = (skill: Skill) => openId && updateSkills(openId, ids => [...new Set([...ids, skill.id])]);
  const forget = (skill: Skill) => openId && updateSkills(openId, ids => ids.filter(id => id !== skill.id));
  const doneFlight = useCallback((id: number) => setFlights(f => f.filter(x => x.id !== id)), []);
  const closePanel = useCallback(() => setOpenId(null), []);
  const openEmployee = book.employees.find(e => e.id === openId);

  return (
    <div className="mx-auto min-h-screen max-w-7xl px-3 pb-16 sm:px-4">
      <header className="flex flex-wrap items-center gap-3 py-4">
        <div className="flex items-center gap-2">
          <span className="grid size-9 place-items-center rounded-xl bg-ink font-bold text-white">AI</span>
          <div>
            <h1 className="text-xl leading-none font-bold">{book.companyName}</h1>
            <p className="mt-1 text-xs text-stone-500">あなたが社長。社員をクリックすると、話しかけたり研修したりできます</p>
          </div>
        </div>
        <div className="ml-auto text-sm">
          {connection === 'checking' ? (
            <span className="text-stone-400">Claudeを確認中…</span>
          ) : connection === 'claude' ? (
            <label className="flex cursor-pointer items-center gap-2 rounded-full border border-line bg-white px-3 py-1.5">
              <input type="checkbox" checked={practice} disabled={working} onChange={e => setPractice(e.target.checked)} className="accent-pm" />
              練習モード（Claudeを使わない）
            </label>
          ) : null}
        </div>
      </header>

      {usingPractice && connection !== 'checking' && (
        <p className="mb-3 rounded-2xl bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
          <b>練習モード：</b>本物のAIは使っていません。決まった流れで、チーム開発の様子を体験できます。
          {connection === 'none' && ' 本物のClaudeで動かすには、claude.ai にログインしてこのページを開いてください。'}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-4">
          <Office book={book} phase={state.phase} tasks={state.tasks} onOpen={e => setOpenId(e.id)} />
          <div className="grid gap-4 md:grid-cols-[19rem_minmax(0,1fr)]">
            <CeoDesk book={book} phase={state.phase} interview={state.interview} onOrder={order} onAnswer={answer} onFinish={finishInterview} onCancel={reset} />
            <div className="min-w-0 space-y-4">
              {state.phase === 'done' && state.result && <Result result={state.result} onRevise={revise} onNew={reset} />}
              {state.phase === 'error' && (
                <div className="animate-pop rounded-3xl border border-red-200 bg-red-50 p-5">
                  <p className="font-bold text-red-800">うまく進められませんでした</p>
                  <p className="mt-1 text-sm text-red-700">{state.error}</p>
                  <button onClick={reset} className="mt-3 rounded-xl border border-line bg-white px-5 py-2">わかった</button>
                </div>
              )}
              {state.tasks.length > 0 ? (
                <Board book={book} tasks={state.tasks} />
              ) : (
                state.phase === 'order' && (
                  <div className="grid h-full min-h-40 place-items-center rounded-3xl border-4 border-dashed border-stone-200 p-6 text-center text-sm text-stone-400">
                    ホワイトボードはまだ空です。<br />社長の席から案件を出すと、仕事のカードが並びます。
                  </div>
                )
              )}
              {state.phase === 'planning' && (
                <p className="text-center text-sm text-stone-500">PMが要件書をまとめています…</p>
              )}
            </div>
          </div>
        </div>
        <Chat book={book} log={state.log} phase={state.phase} plan={state.plan} onApprove={approve} onRedo={reset} />
      </div>

      <Flights flights={flights} onDone={doneFlight} />
      {openEmployee && (
        <EmployeePanel book={book} employee={openEmployee} onLearn={learn} onForget={forget} onClose={closePanel} />
      )}
    </div>
  );
}
