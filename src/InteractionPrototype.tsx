import { useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { ThemeControl } from './ThemeControl';
import { StarIcon } from './StarIcon';
import { usePrototypeDrag } from './PrototypeDrag';
import { learningActivities, messageFragments, prototypeQuestions } from './scenarios/prototype-interactions';
import './interaction-prototype.css';

type Draft = { placements: number[]; removed: number[]; hours: number; touched: boolean; undecided: boolean };
type Question = typeof prototypeQuestions[number];
type RecordEntry = { draft: Draft; text: string; direction?: string };
type ControlProps = { draft: Draft; change: (next: Draft) => void };

const initialDraft = (kind: Question['kind']): Draft => ({
  placements: kind === 'rank' ? [0, 3, 1, 4, 2, 5] : Array.from({ length: kind === 'scene' ? 1 : 6 }, () => -1),
  removed: [], hours: 3, touched: false, undecided: false,
});
const counts = (placements: number[]) => [placements.filter(side => side === 0).length, placements.filter(side => side === 1).length];
const majority = (left: number, right: number, pair: readonly string[]) => left === right ? undefined : pair[left > right ? 0 : 1];
const messageOf = (draft: Draft) => messageFragments.filter((_, index) => !draft.removed.includes(index)).join('');

function describe(question: Question, draft: Draft): Omit<RecordEntry, 'draft'> {
  if (draft.undecided) return { text: '目前無法決定。' };
  switch (question.kind) {
    case 'calendar': {
      const [left, right] = counts(draft.placements);
      return { text: draft.placements.map((side, index) => `第${index + 1}天：${question.sides[side]}`).join('；') + '。', direction: majority(left, right, question.pair) };
    }
    case 'tokens': {
      const [left, right] = counts(draft.placements);
      return { text: `家裡的準備 ${left} 小時；社區的防災資訊 ${right} 小時。`, direction: majority(left, right, question.pair) };
    }
    case 'scene': return { text: draft.placements[0] === 0 ? '今晚回沙發看完整部電影，與朋友另約時間聊。' : '今晚在餐桌旁陪朋友通話，電影改到另一天看。', direction: question.pair[draft.placements[0]] };
    // A combination of message fragments is not a binary value decision; preserve the text without inferring a winner.
    case 'message': return { text: draft.removed.length === messageFragments.length ? '這次不傳訊息。' : `傳出的訊息：「${messageOf(draft)}」` };
    case 'rank': {
      const kept = draft.placements.slice(0, 3);
      const left = kept.filter(index => learningActivities[index].side === 0).length;
      return {
        text: `這個月依序安排：${kept.map(index => learningActivities[index].title).join(' → ')}。延後：${draft.placements.slice(3).map(index => learningActivities[index].title).join('、')}。`,
        direction: majority(left, 3 - left, question.pair),
      };
    }
    case 'clock': return {
      text: `每週六休閒 ${draft.hours} 小時、作品 ${6 - draft.hours} 小時。八週共投入作品 ${8 * (6 - draft.hours)} 小時，${Math.max(0, 24 - 8 * (6 - draft.hours))} 小時留待發表日後補上。`,
      direction: majority(draft.hours, 6 - draft.hours, question.pair),
    };
  }
}

function CalendarControl({ draft, change }: ControlProps) {
  const question = prototypeQuestions[0];
  const drag = usePrototypeDrag((token, target) => {
    const placements = [...draft.placements];
    const from = token.startsWith('day:') ? Number(token.slice(4)) : -1;
    if (target === 'tray') { if (from < 0) return; placements[from] = -1; }
    else {
      const at = Number(target.slice(4));
      if (from >= 0) [placements[from], placements[at]] = [placements[at], placements[from]];
      else placements[at] = Number(token);
    }
    change({ ...draft, placements, touched: true });
  });
  const [left, right] = counts(draft.placements);
  return <>
    <div className="prototype-palette" data-prototype-drop="tray">
      {question.sides.map((label, side) => <button key={label} className={`prototype-activity side-${side}`} {...drag.source(String(side), label)}>
        <span className="prototype-grip" aria-hidden="true">⠿</span><strong>{label}</strong><small>{question.details[side]}</small>
      </button>)}
      <button className="prototype-return" {...drag.destination('tray')}>拖回這裡撤回行程</button>
    </div>
    {drag.feedback}
    <div className="prototype-calendar" aria-label="六天行事曆">
      {draft.placements.map((side, index) => <button key={index} className={`prototype-day side-${side}`} aria-label={`第${index + 1}天：${side < 0 ? '尚未安排' : question.sides[side]}`}
        {...(side < 0 ? drag.destination(`day:${index}`) : drag.source(`day:${index}`, `第${index + 1}天的${question.sides[side]}`, `day:${index}`))}>
        <span className="prototype-day-number">第 {index + 1} 天</span>
        <span className="prototype-day-picture" aria-hidden="true">{side === 0 ? '↝' : side === 1 ? '⚑' : '＋'}</span>
        <strong>{side < 0 ? '把行程放進來' : question.sides[side]}</strong>
        <small>{side < 0 ? '先拿起卡片，再點這一天也可以' : '拖到另一天交換，或拖回上方'}</small>
      </button>)}
    </div>
    <p className="prototype-live" aria-live="polite">自己排 {left} 天 · 跟團 {right} 天 · 還有 {6 - left - right} 天沒安排</p>
  </>;
}

function TokensControl({ draft, change }: ControlProps) {
  const question = prototypeQuestions[1];
  const drag = usePrototypeDrag((token, target) => {
    const placements = [...draft.placements];
    placements[Number(token)] = Number(target);
    change({ ...draft, placements, touched: true });
  });
  const chips = (side: number) => draft.placements.flatMap((at, index) => at !== side ? [] : [
    <button key={index} className="prototype-coin" aria-label={`第 ${index + 1} 枚時間籌碼`} {...drag.source(String(index), `第 ${index + 1} 枚時間籌碼`)}>
      <span aria-hidden="true">◷</span><strong>1 小時</strong><small>第 {index + 1} 枚</small>
    </button>,
  ]);
  return <>
    <div className="prototype-token-tray" data-prototype-drop="-1"><h3>還能安排的時間</h3><div className="prototype-coins">{chips(-1)}</div>
      <button className="prototype-return" {...drag.destination('-1')}>放回時間籌碼</button>
    </div>
    {drag.feedback}
    <div className="prototype-notebooks">
      {question.sides.map((label, side) => <section className={`prototype-notebook side-${side}`} key={label} data-prototype-drop={side}>
        <span className="prototype-notebook-binding" aria-hidden="true" /><h3>{label}</h3><p>{question.details[side]}</p>
        <div className="prototype-coins">{chips(side)}</div>
        <button className="prototype-place" {...drag.destination(String(side))}>把時間放進這本簿子</button>
        <p className="prototype-notebook-total">{draft.placements.filter(at => at === side).length} 小時</p>
      </section>)}
    </div>
    <p className="prototype-live" aria-live="polite">還有 {draft.placements.filter(at => at < 0).length} 小時沒安排。每挪一枚，另一邊就少一小時。</p>
  </>;
}

function SceneControl({ draft, change }: ControlProps) {
  const at = draft.placements[0];
  const drag = usePrototypeDrag((_, target) => change({ ...draft, placements: [Number(target)], touched: true }));
  const walk = (room: number) => { drag.clear(); change({ ...draft, placements: [room], touched: true }); };
  const person = <button className="prototype-person" aria-label="移動自己" {...drag.source('person', '自己')}>
    <svg viewBox="0 0 70 100" aria-hidden="true"><circle cx="35" cy="18" r="12" /><path d="M16 61 Q15 36 35 35 Q55 36 54 61 M35 37 V72 M35 72 L20 94 M35 72 L50 94" /></svg><span>自己</span><small>拖著走</small>
  </button>;
  return <>
    <div className="prototype-floor-plan">
      <section className={`prototype-room ${at === 0 ? 'occupied' : ''}`} data-prototype-drop="0">
        <span className="prototype-room-tag">客廳</span>
        <div className="prototype-television" aria-hidden="true"><span>{at === 0 ? '電影準備播放' : '電影暫停中'}</span></div>
        <div className="prototype-sofa" aria-hidden="true">▱</div>
        {at === 0 && person}
        <button data-prototype-drop="0" onClick={() => walk(0)}>走回沙發看電影</button>
      </section>
      <div className="prototype-hallway" data-prototype-drop="-1"><span>走廊</span>{at < 0 && person}<button onClick={() => walk(-1)}>先回走廊想想</button></div>
      <section className={`prototype-room ${at === 1 ? 'occupied' : ''}`} data-prototype-drop="1">
        <span className="prototype-room-tag">餐桌旁</span>
        <div className="prototype-phone" aria-hidden="true"><span>朋友</span><strong>{at === 1 ? '準備通話' : '想找你聊聊'}</strong><span>◉</span></div>
        {at === 1 && person}
        <button data-prototype-drop="1" onClick={() => walk(1)}>坐下來陪朋友聊</button>
      </section>
    </div>
    {drag.feedback}
    <p className="prototype-live" aria-live="polite">{at < 0 ? '你還在走廊，今晚的安排尚未決定。' : at === 0 ? '你回到沙發。今晚留給電影，朋友的談話另約一天。' : '你在餐桌旁坐下。今晚留給朋友，電影改天再看。'}</p>
  </>;
}

function MessageControl({ draft, change }: ControlProps) {
  const remaining = messageFragments.length - draft.removed.length;
  return <section className="prototype-chat" aria-label="給展覽夥伴的訊息">
    <header className="prototype-chat-person"><span className="prototype-avatar" aria-hidden="true">友</span><div><strong>展覽夥伴</strong><small>一起準備下週的攝影小展</small></div></header>
    <p className="prototype-incoming">明天能交稿嗎？我想一起確認展板的版型。</p>
    <p className="prototype-draft-label">還沒傳出去的訊息</p>
    <div className="prototype-message-bubble">
      {messageFragments.map((fragment, index) => <button key={fragment} className="prototype-fragment" aria-pressed={draft.removed.includes(index)}
        aria-label={`${draft.removed.includes(index) ? '還原' : '刪除'}：${fragment}`}
        onClick={() => change({ ...draft, touched: true, removed: draft.removed.includes(index) ? draft.removed.filter(at => at !== index) : [...draft.removed, index] })}>{fragment}</button>)}
    </div>
    <p className="prototype-message-count" aria-live="polite">{remaining ? `會傳出 ${remaining} 句` : '全部劃掉了。這次可以選擇不傳。'}</p>
    <div className="prototype-message-tools"><button className="text-button" onClick={() => change({ ...draft, removed: [], touched: true })}>全部還原</button><button className="text-button" onClick={() => change({ ...draft, removed: messageFragments.map((_, at) => at), touched: true })}>全部劃掉</button></div>
    <details className="prototype-message-preview"><summary>預覽對方會收到的內容</summary><p>{remaining ? messageOf(draft) : '沒有訊息，確認後記為「這次不傳」。'}</p></details>
  </section>;
}

function RankControl({ draft, change }: ControlProps) {
  const move = (from: number, to: number) => {
    if (from === to || to < 0 || to >= draft.placements.length) return;
    const placements = [...draft.placements];
    const [item] = placements.splice(from, 1);
    placements.splice(to, 0, item);
    change({ ...draft, placements, touched: true });
  };
  const drag = usePrototypeDrag((token, target) => move(draft.placements.indexOf(Number(token)), Number(target)));
  return <>
    {drag.feedback}
    <ol className="prototype-priority-list">
      {draft.placements.map((id, position) => <li key={id} data-prototype-drop={position} className={position < 3 ? 'this-month' : 'next-month'}>
        {(position === 0 || position === 3) && <h3>{position === 0 ? '這個月 · 三個空檔' : '下個月再安排'}</h3>}
        <div className="prototype-priority-row">
          <span className="prototype-position">{position < 3 ? position + 1 : '後'}</span>
          <button className="prototype-priority-card" {...drag.source(String(id), learningActivities[id].title, String(position))}>
            <strong><span className="prototype-grip" aria-hidden="true">⠿</span>{learningActivities[id].title}</strong><small>{learningActivities[id].detail} · 2 小時</small>
          </button>
          <div className="prototype-order-buttons"><button aria-label={`上移${learningActivities[id].title}`} disabled={position === 0} onClick={() => move(position, position - 1)}>↑</button><button aria-label={`下移${learningActivities[id].title}`} disabled={position === 5} onClick={() => move(position, position + 1)}>↓</button></div>
        </div>
      </li>)}
    </ol>
    <p className="prototype-live" aria-live="polite">這個月的 6 小時：{draft.placements.slice(0, 3).map(id => learningActivities[id].title).join('、')}。</p>
    <button className="secondary" onClick={() => change({ ...draft, touched: true })}>就照這個順序安排</button>
  </>;
}

function ClockControl({ draft, change }: ControlProps) {
  const active = useRef(false);
  const point = (hour: number, radius: number) => ({ x: 120 + radius * Math.sin((30 + hour * 30) * Math.PI / 180), y: 120 - radius * Math.cos((30 + hour * 30) * Math.PI / 180) });
  const update = (hours: number) => change({ ...draft, hours: Math.max(0, Math.min(6, hours)), touched: true });
  const fromPointer = (event: ReactPointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - box.left - box.width / 2;
    const y = event.clientY - box.top - box.height / 2;
    if (Math.hypot(x, y) < box.width * .12) return;
    const angle = (Math.atan2(x, -y) * 180 / Math.PI + 360) % 360;
    update(angle < 30 || angle > 300 ? 0 : Math.round((Math.min(angle, 210) - 30) / 30));
  };
  const start = point(0, 82);
  const end = point(draft.hours, 82);
  const hand = point(draft.hours, 71);
  const work = 6 - draft.hours;
  const total = work * 8;
  return <div className="prototype-clock-layout">
    <div className="prototype-clock-paper">
      <h3>週六・下午一點到七點</h3>
      <svg className="prototype-clock" viewBox="0 0 240 240" role="slider" tabIndex={0} aria-label="拖動時鐘分配休閒時數" aria-valuemin={0} aria-valuemax={6} aria-valuenow={draft.hours} aria-valuetext={`休閒 ${draft.hours} 小時，作品 ${work} 小時`}
        onPointerDown={event => { if (event.button !== 0) return; active.current = true; event.currentTarget.setPointerCapture(event.pointerId); fromPointer(event); }}
        onPointerMove={event => { if (active.current) fromPointer(event); }}
        onPointerUp={() => { active.current = false; }} onPointerCancel={() => { active.current = false; }}
        onKeyDown={event => {
          if (['ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'Home', 'End'].includes(event.key)) {
            event.preventDefault();
            update(event.key === 'Home' ? 0 : event.key === 'End' ? 6 : draft.hours + (event.key === 'ArrowRight' || event.key === 'ArrowUp' ? 1 : -1));
          }
        }}>
        <circle className="prototype-clock-face" cx="120" cy="120" r="111" />
        <path className="prototype-clock-window" d={`M120 120 L${start.x} ${start.y} A82 82 0 0 1 ${point(6, 82).x} ${point(6, 82).y} Z`} />
        {draft.hours > 0 && <path className="prototype-clock-rest" d={`M120 120 L${start.x} ${start.y} A82 82 0 0 1 ${end.x} ${end.y} Z`} />}
        {Array.from({ length: 12 }, (_, at) => {
          const angle = at * Math.PI / 6;
          return <text key={at} x={120 + 96 * Math.sin(angle)} y={125 - 96 * Math.cos(angle)} textAnchor="middle">{at === 0 ? 12 : at}</text>;
        })}
        <line className="prototype-clock-hand" x1="120" y1="120" x2={hand.x} y2={hand.y} />
        <circle className="prototype-clock-handle" cx={hand.x} cy={hand.y} r="12" />
        <circle className="prototype-clock-pin" cx="120" cy="120" r="6" />
      </svg>
      <p>拖動圓點，或聚焦鐘面後按方向鍵。</p>
      <label className="prototype-hour-input">也可用下方刻度調整休閒時數<input type="range" min="0" max="6" value={draft.hours} onChange={event => update(Number(event.target.value))} /></label>
    </div>
    <div className="prototype-clock-notes" aria-live="polite">
      <div className="prototype-time-strip"><span style={{ flex: draft.hours || .001 }}>休閒 {draft.hours} 小時</span><span style={{ flex: work || .001 }}>作品 {work} 小時</span></div>
      <h3>這個週六</h3><p>{draft.hours === 0 ? '下午一點到七點都投入作品。' : work === 0 ? '下午一點到七點全部留白。' : `下午一點到${draft.hours + 1}點留給休閒，接著做到七點。`}</p>
      <h3>八週後</h3><p>作品共投入 <strong>{total} 小時</strong>。</p>
      <progress max="24" value={Math.min(total, 24)} aria-label="八週後的作品進度" />
      <p>{total < 24 ? `距離原訂的 24 小時還差 ${24 - total} 小時，發表日後再補。` : total === 24 ? '剛好排進原訂的 24 小時。' : `完成原訂的 24 小時後，另有 ${total - 24} 小時可以修整作品。`}</p>
      <button className="secondary" onClick={() => change({ ...draft, touched: true })}>就保留這個安排</button>
    </div>
  </div>;
}

function QuestionControl({ question, ...props }: ControlProps & { question: Question }) {
  switch (question.kind) {
    case 'calendar': return <CalendarControl {...props} />;
    case 'tokens': return <TokensControl {...props} />;
    case 'scene': return <SceneControl {...props} />;
    case 'message': return <MessageControl {...props} />;
    case 'rank': return <RankControl {...props} />;
    case 'clock': return <ClockControl {...props} />;
  }
}

/** Six playtestable interaction prototypes on the existing development route. Memory only; never a published bank/session. */
export default function InteractionPrototype() {
  const [index, setIndex] = useState(() => Math.max(0, Math.min(5, Math.trunc(Number(new URLSearchParams(window.location.search).get('q')) || 0))));
  const [drafts, setDrafts] = useState(() => prototypeQuestions.map(question => initialDraft(question.kind)));
  const [histories, setHistories] = useState<Draft[][]>(() => prototypeQuestions.map(() => []));
  const [records, setRecords] = useState<(RecordEntry | undefined)[]>(() => prototypeQuestions.map(() => undefined));
  const [showRecords, setShowRecords] = useState(false);
  const question = prototypeQuestions[index];
  const draft = drafts[index];
  const record = records[index];
  const dirty = !record || JSON.stringify(record.draft) !== JSON.stringify(draft);
  const ready = draft.undecided || (question.kind === 'message' || ((question.kind === 'calendar' || question.kind === 'tokens' || question.kind === 'scene') ? draft.placements.every(at => at >= 0) : draft.touched));
  const change = (next: Draft) => {
    if (JSON.stringify({ ...next, undecided: false }) === JSON.stringify(draft)) return;
    setHistories(current => current.map((history, at) => at === index ? [...history, draft] : history));
    setDrafts(current => current.map((value, at) => at === index ? { ...next, undecided: false } : value));
  };
  const select = (next: number) => {
    setIndex(next);
    const url = new URL(window.location.href);
    url.searchParams.set('q', String(next));
    window.history.replaceState(null, '', url);
    window.scrollTo({ top: 0 });
  };
  const confirm = () => {
    if (!ready) return;
    setRecords(current => current.map((value, at) => at === index ? { draft, ...describe(question, draft) } : value));
  };
  const confirmed = records.filter(Boolean).length;
  return <main className="app-shell prototype-shell">
    <header className="masthead"><a href="/dev/questions?prototype=1"><StarIcon />北極星</a><span className="notebook-stamp">互動試玩・六題原型</span></header>
    <ThemeControl />
    <section className="prototype-intro"><p className="eyebrow">把選擇放進情境裡</p><h1>這次，動手安排。</h1><p>六種操作，六個生活片段。先玩一題，也可以挑你想試的那一題。</p>
      <div className="prototype-session-meta"><span>已確認 {confirmed}／6 題</span><button className="text-button" onClick={() => setShowRecords(current => !current)}>{showRecords ? '收起作答紀錄' : '查看作答紀錄'}</button><a href="/dev/questions">原版 45 題</a></div>
    </section>
    <nav className="prototype-tabs" aria-label="選擇互動原型">
      {prototypeQuestions.map((item, at) => <button key={item.kind} aria-current={at === index ? 'step' : undefined} onClick={() => select(at)}><span>{String(at + 1).padStart(2, '0')}</span>{item.label}{records[at] && <span aria-label="已確認">✓</span>}</button>)}
    </nav>
    {showRecords && <section className="prototype-records" aria-label="六題作答紀錄"><h2>這次留下的安排</h2><p>目前頁面中的已確認版本。重新整理後會清空。</p>
      {prototypeQuestions.map((item, at) => <article key={item.kind}><h3>{at + 1}. {item.title}</h3><p>{records[at]?.text ?? '尚未確認答案。'}</p>{records[at] && <small>{records[at]?.direction ? `本題優先保留：${records[at]?.direction}。` : '本題不判價值方向，保留具體決策。'}</small>}<button className="text-button" onClick={() => select(at)}>回到這題修改</button></article>)}
    </section>}
    <section className="prototype-question" aria-label={question.label}>
      <div className="paper-card prototype-story"><p className="prototype-story-meta">第 {index + 1} 題／6 · {question.domain}</p><h2>{question.title}</h2><p>{question.setup}</p></div>
      <p className="prototype-instruction">{question.instruction}</p>
      {['calendar', 'tokens', 'scene', 'rank'].includes(question.kind) && <p className="prototype-access-hint">也可以先點選物件，再點目的地。鍵盤用 Tab 移動、Enter 拿起或放下，Esc 放下物件。</p>}
      <div className={`prototype-control prototype-control-${question.kind}`} key={index}><QuestionControl question={question} draft={draft} change={change} /></div>
      <div className="prototype-edit-tools"><button className="text-button" disabled={histories[index].length === 0} onClick={() => {
        const history = histories[index];
        setDrafts(current => current.map((value, at) => at === index ? history[history.length - 1] : value));
        setHistories(current => current.map((value, at) => at === index ? value.slice(0, -1) : value));
      }}>撤回上一步</button><button className="text-button" onClick={() => change(initialDraft(question.kind))}>重設草稿</button>
        <button className="prototype-undecided" aria-pressed={draft.undecided} onClick={() => {
          setHistories(current => current.map((history, at) => at === index ? [...history, draft] : history));
          setDrafts(current => current.map((value, at) => at === index ? { ...value, undecided: !value.undecided } : value));
        }}>目前無法決定</button>
      </div>
      <div className="prototype-confirmation" aria-live="polite">
        <p>{draft.undecided ? '確認後記為「目前無法決定」。' : !ready ? '完成安排後再確認；也可以選擇目前無法決定。' : dirty ? '目前是草稿，確認後才會更新作答紀錄。' : '這份安排已確認，可以繼續下一題，或留在這裡修改。'}</p>
        <button className="primary" disabled={!ready || !dirty} onClick={confirm}>{draft.undecided ? '確認目前無法決定' : question.kind === 'message' ? draft.removed.length === messageFragments.length ? '這次不傳' : '傳送這段訊息' : '確認這個安排'}</button>
      </div>
      {record && <section className="prototype-saved" aria-label="本題已確認紀錄"><h3>已確認的版本</h3><p>{record.text}</p>{dirty && <small>你正在修改；上方草稿確認後，才會取代這份紀錄。</small>}</section>}
    </section>
    <nav className="prototype-pagination" aria-label="切換題目"><button className="secondary" disabled={index === 0} onClick={() => select(index - 1)}>← 上一題</button><span>{index + 1}／6</span>{index < 5 ? <button className="primary" onClick={() => select(index + 1)}>下一題 →</button> : <button className="primary" onClick={() => { setShowRecords(true); window.scrollTo({ top: 0 }); }}>查看六題紀錄</button>}</nav>
    {confirmed === 6 && <p className="prototype-live">六題都已確認。可以回頭修改，或從作答紀錄一起比較這六種操作。</p>}
    <footer className="prototype-footer">試玩題目仍是草稿，待你試玩確認。答案只留在這個頁面，重新整理後清空。</footer>
  </main>;
}
