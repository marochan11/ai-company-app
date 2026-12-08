import { useEffect, useRef, useState } from 'react';
import { matchSkills, MAX_SKILLS, skillsOf, surname, type CompanyBook, type Employee, type Skill } from '../../../core/src/staff';
import { DESKS, Face } from '../people';

interface Props {
  book: CompanyBook;
  employee: Employee;
  onLearn: (skill: Skill) => void;
  onForget: (skill: Skill) => void;
  onClose: () => void;
}

interface Message {
  id: number;
  from: 'boss' | 'staff';
  text: string;
  options?: Skill[];
}

let nextId = 1;

/** 社員のプロフィールと研修。話しかけると、合うスキル（こだわりの部品）を提案してくれる。 */
export function EmployeePanel({ book, employee, onLearn, onForget, onClose }: Props) {
  const d = DESKS[employee.department];
  const learned = skillsOf(book, employee);
  const trainable = book.skills.filter(s => s.department === employee.department);
  const canTrain = trainable.length > 0;
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>(() => [
    { id: nextId++, from: 'staff', text: `${employee.catchphrase}${canTrain ? ' こうしてほしい、ということがあれば話しかけてください。' : ''}` },
  ]);
  const closeRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [messages.length]);

  const reply = (text: string, options?: Skill[]) => setMessages(m => [...m, { id: nextId++, from: 'staff', text, options }]);

  const talk = (text: string) => {
    setMessages(m => [...m, { id: nextId++, from: 'boss', text }]);
    if (!canTrain) {
      reply(employee.department === 'hr'
        ? '研修は、各部署の社員に直接話しかけると受けられますよ。だれが何を身につけているかは、社員カードで見られます。'
        : 'ありがとうございます！ぼくの仕事のしかたは決まっているので、こだわりは各部署のみんなに伝えてみてください。');
      return;
    }
    if (learned.length >= MAX_SKILLS) {
      reply(`もう${MAX_SKILLS}つ身につけていて、いっぱいです。どれかを外してから話しかけてください。`);
      return;
    }
    const found = matchSkills(book, employee, text);
    if (found.length > 0) {
      reply('それなら、この研修を受ければできるようになります！仕事のメモにこう書き足していいですか？', found);
    } else {
      const rest = trainable.filter(s => !employee.skills.includes(s.id));
      reply(rest.length
        ? 'うーん、その研修はまだないみたいです…。いま受けられるのはこの中からです。'
        : '受けられる研修は、もう全部身につけました！', rest);
    }
  };

  const learn = (skill: Skill) => {
    onLearn(skill);
    reply(`「${skill.name}」を身につけました！次の案件から活かします。`);
  };

  const mdPreview = learned.length
    ? `${employee.source.trim()}\n\n## こだわり（研修で身につけたもの）\n${learned.map(s => `- ${s.name}：${s.instruction}`).join('\n')}`
    : employee.source.trim();

  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-ink/30 p-0 backdrop-blur-[2px] sm:place-items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="employee-name"
        onClick={e => e.stopPropagation()}
        className="animate-pop flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
      >
        <header className={`flex items-center gap-3 p-4 ${d.zone}`}>
          <Face employee={employee} desk={employee.department} size="lg" />
          <div className="min-w-0 flex-1">
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${d.pill}`}>{d.name}</span>
            <h2 id="employee-name" className="mt-1 text-xl font-bold leading-tight">{employee.name}</h2>
            <p className="text-xs text-stone-500">{employee.kana}・{employee.role}</p>
          </div>
          <button ref={closeRef} onClick={onClose} className="grid size-11 place-items-center rounded-full text-2xl hover:bg-white/70" aria-label="閉じる">×</button>
        </header>

        <div className="overflow-y-auto p-4">
          <p className="text-sm leading-relaxed">{employee.profile}</p>
          <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-bold text-stone-500">好きなもの</dt>
              <dd className="mt-1 flex flex-wrap gap-1">{employee.likes.map(x => <Chip key={x}>{x}</Chip>)}</dd>
            </div>
            <div>
              <dt className="text-xs font-bold text-stone-500">得意なこと</dt>
              <dd className="mt-1 flex flex-wrap gap-1">{employee.strengths.map(x => <Chip key={x}>{x}</Chip>)}</dd>
            </div>
          </dl>

          {canTrain && (
            <div className="mt-4">
              <h3 className="text-xs font-bold text-stone-500">身につけたスキル（{learned.length}/{MAX_SKILLS}）</h3>
              {learned.length === 0 ? (
                <p className="mt-1 text-sm text-stone-400">まだありません。下で話しかけると研修を受けられます。</p>
              ) : (
                <ul className="mt-1 space-y-1.5">
                  {learned.map(s => (
                    <li key={s.id} className="flex items-start gap-2 rounded-xl bg-stone-50 p-2 text-sm">
                      <span className="min-w-0 flex-1"><b>{s.name}</b><span className="block text-xs text-stone-500">{s.instruction}</span></span>
                      <button onClick={() => onForget(s)} className="shrink-0 rounded-lg border border-line px-2 py-1 text-xs hover:bg-white">外す</button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="mt-4 rounded-2xl border border-line">
            <h3 className="border-b border-line px-3 py-2 text-xs font-bold text-stone-500">{surname(employee)}さんと話す</h3>
            <ol ref={listRef} className="max-h-60 space-y-2 overflow-y-auto p-3">
              {messages.map(m => (
                <li key={m.id} className={`flex ${m.from === 'boss' ? 'justify-end' : ''}`}>
                  <div className={`max-w-[85%] rounded-2xl px-3 py-1.5 text-sm ${m.from === 'boss' ? 'bg-ink text-white' : 'bg-stone-100'}`}>
                    {m.text}
                    {m.options && m.options.length > 0 && (
                      <ul className="mt-2 space-y-1.5">
                        {m.options.map(s => {
                          const has = employee.skills.includes(s.id);
                          return (
                            <li key={s.id} className="rounded-xl bg-white p-2 text-ink">
                              <div className="font-mono text-[11px] text-emerald-700">+ {s.name}：{s.instruction}</div>
                              <button
                                disabled={has || learned.length >= MAX_SKILLS}
                                onClick={() => learn(s)}
                                className="mt-1.5 w-full rounded-lg bg-hr py-1.5 text-xs font-bold text-white disabled:opacity-40"
                              >
                                {has ? '身につけました' : 'OK、書き足して'}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </li>
              ))}
            </ol>
            <form
              className="flex gap-2 border-t border-line p-2"
              onSubmit={e => {
                e.preventDefault();
                const t = input.trim();
                if (t) { talk(t); setInput(''); }
              }}
            >
              <label className="sr-only" htmlFor="talk">{surname(employee)}さんに話しかける</label>
              <input
                id="talk"
                value={input}
                onChange={e => setInput(e.target.value)}
                maxLength={120}
                placeholder={canTrain ? '例：もっとレトロな感じにして' : '話しかけてみる'}
                className="min-w-0 flex-1 rounded-xl border border-line bg-paper px-3 py-2 text-base outline-none focus:border-pm"
              />
              <button className="rounded-xl bg-ink px-4 text-sm font-bold text-white">話す</button>
            </form>
          </div>

          <details className="mt-4 text-sm">
            <summary className="cursor-pointer font-bold text-stone-600">設定ファイル（md）を見る</summary>
            <p className="mt-1 text-xs text-stone-500">性格やプロフィールは画面の表示だけに使い、仕事の依頼文に入るのは部署の仕事のしかたと「こだわり」だけです。</p>
            <pre className="mt-2 max-h-64 overflow-auto rounded-xl bg-stone-900 p-3 text-xs leading-relaxed whitespace-pre-wrap text-stone-100">{mdPreview}</pre>
          </details>
        </div>
      </div>
    </div>
  );
}

function Chip({ children }: { children: string }) {
  return <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs">{children}</span>;
}
