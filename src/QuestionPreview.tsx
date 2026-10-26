import { useState } from 'react';
import { InteractiveQuestion } from './App';
import { decisionText } from './interactiveAnswers';
import { interactiveScenarios } from './interactiveScenarios';
import type { InteractiveAnswer } from './interactiveTypes';
import { ThemeControl } from './ThemeControl';

const labels = { choose: '選方案', allocate: '分配資源', adjust: '調整安排' };

/** Local-only manual review of every variant, using the production question controls without session storage. */
export default function QuestionPreview() {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, InteractiveAnswer>>({});
  const [revision, setRevision] = useState(0);
  const scenario = interactiveScenarios[index];
  const select = (next: number) => {
    setIndex(next);
    window.scrollTo({ top: 0 });
  };
  const confirm = (answer: InteractiveAnswer) => {
    setAnswers(current => ({ ...current, [answer.variantId]: answer }));
    if (index < interactiveScenarios.length - 1) select(index + 1);
  };
  return <main className="app-shell screen-scenario">
    <ThemeControl />
    <aside className="storage-notice"><a href="/dev/questions?prototype=1">試玩新版六種互動：拖拉、刪稿、排序與時鐘 →</a></aside>
    <header>
      <h2>全部題目測試</h2>
      <p>共 {interactiveScenarios.length} 題，已確認 {Object.keys(answers).length} 題。確認答案後自動進入下一題，也可以直接選題。</p>
      <p>這裡的答案只保留到頁面關閉或重新整理。</p>
      <label>選擇題目 <select value={index} onChange={event => select(Number(event.target.value))}>
        {interactiveScenarios.map((item, at) => <option key={item.id} value={at}>
          {answers[item.id] ? '✓ ' : ''}{at + 1}. {item.title}（{labels[item.interaction.kind]}）
        </option>)}
      </select></label>
      <p>第 {index + 1} 題，共 {interactiveScenarios.length} 題 · {scenario.slotId} · {scenario.id}</p>
      <nav className="actions">
        <button className="secondary" disabled={index === 0} onClick={() => select(index - 1)}>上一題</button>
        <button className="secondary" disabled={index === interactiveScenarios.length - 1} onClick={() => select(index + 1)}>下一題</button>
        <button className="secondary" onClick={() => {
          setAnswers(current => { const next = { ...current }; delete next[scenario.id]; return next; });
          setRevision(current => current + 1);
        }}>重測這題</button>
        <a href="/">回正式流程</a>
      </nav>
      {answers[scenario.id] && <p role="status">已確認：{decisionText(scenario, answers[scenario.id])}</p>}
      {Object.keys(answers).length === interactiveScenarios.length && <p role="status">全部題目都已測完，可以選題回看或重測。</p>}
    </header>
    <InteractiveQuestion key={`${scenario.id}-${revision}`} scenario={scenario} answer={answers[scenario.id]}
      onBack={() => select(Math.max(0, index - 1))} onConfirm={confirm} />
  </main>;
}
