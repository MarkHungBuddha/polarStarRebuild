import { useState } from 'react';
import type { InteractiveAnswer } from './interactiveTypes';
import { RedesignQuestion } from './RedesignQuestion';
import { redesignScenarios } from './redesignRegistry';
import { ScenarioProgress } from './ScenarioFrame';
import { StarIcon } from './StarIcon';
import { ThemeControl } from './ThemeControl';

/** The 45 questions that will replace the live bank; trial scenes stay out of this list. */
const questions = redesignScenarios.filter(question => question.id.startsWith('interactive-slot'));
const initialIndex = () => Math.max(0, questions.findIndex(question => question.id === new URLSearchParams(window.location.search).get('question')));

/** Development-only walkthrough: opens any of the 45 questions directly, with no first act and nothing saved. */
export function ReviewBrowser() {
  const [index, setIndex] = useState(initialIndex);
  const [answers, setAnswers] = useState<Record<string, InteractiveAnswer>>({});
  const question = questions[index];
  const open = (next: number) => {
    const clamped = Math.min(Math.max(next, 0), questions.length - 1);
    setIndex(clamped);
    window.history.replaceState(null, '', `?question=${questions[clamped].id}`);
    window.scrollTo({ top: 0 });
  };
  return <main className="app-shell screen-scenario">
    <header className="masthead"><a href="./dev/review" onClick={event => { event.preventDefault(); open(0); }}><StarIcon />北極星</a><span className="notebook-stamp">審閱模式</span></header>
    <ThemeControl />
    <p role="status" className="storage-notice">審閱模式：直接開任一題，不用做第一幕，答案不會儲存。{question.id} · {question.interaction.kind}</p>
    <label>跳到題目 <select aria-label="跳到題目" value={index} onChange={event => open(Number(event.target.value))}>
      {questions.map((item, position) => <option key={item.id} value={position}>{position + 1}. {item.id.replace('interactive-', '')} {item.title}</option>)}
    </select></label>
    <ScenarioProgress current={index + 1} total={questions.length} />
    <RedesignQuestion key={question.id} scenario={question} answer={answers[question.id]} onBack={() => open(index - 1)}
      onConfirm={answer => { setAnswers(current => ({ ...current, [question.id]: answer })); open(index + 1); }} />
    <nav className="actions">
      <button className="secondary" disabled={index === 0} onClick={() => open(index - 1)}>上一題</button>
      <button className="secondary" disabled={index === questions.length - 1} onClick={() => open(index + 1)}>下一題（略過）</button>
    </nav>
  </main>;
}
