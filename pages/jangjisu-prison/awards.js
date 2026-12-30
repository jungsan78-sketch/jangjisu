import Head from 'next/head';
import { useEffect, useRef, useState } from 'react';
import { getReplayMonthWindow } from '../../lib/replayMonthWindow';
import { awards, valueText } from '../../lib/monthlyAwards';
import s from '../../components/prison/Awards.module.css';

function Portrait({ member, children, delay = 0 }) {
  return <div className={s.person} style={{ animationDelay: delay + 'ms' }}>
    <img src={member.image} alt="" /><strong>{member.nickname}</strong>{children}
  </div>;
}

function Podium({ show }) {
  const { winners, key } = show;
  if (!winners.length) return <p>{key === 'gain' ? '비교 가능한 상승 기록이 없습니다.' : '시상 가능한 기록을 기다리고 있어요.'}</p>;
  return <div className={s.people}>{winners.map(m =>
    <Portrait key={m.id} member={m} delay={(winners.at(-1).place - m.place) * 420}>
      <small>{m.place}위</small><b>{key === 'gain' && '+'}{valueText(key, m[key])}</b>
      {key === 'penaltyScore' && m.penaltyBreakdown.map(p =>
        <span key={p.key}>{p.label} · {p.score.toFixed(2)}점</span>)}
    </Portrait>)}</div>;
}

function Total({ metric, amount, active }) {
  const [n, set] = useState(0);
  useEffect(() => {
    if (!active || matchMedia('(prefers-reduced-motion: reduce)').matches) return set(amount);
    const start = performance.now();
    let frame;
    function step(t) {
      const f = Math.min(1, Math.max(0, (t - start) / 1100));
      set(Math.round(amount * (1 - (1 - f) ** 3)));
      if (f < 1) frame = requestAnimationFrame(step);
    }
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [amount, active]);
  return <b>{valueText(metric, n)}</b>;
}

function Ceremony({ data, month, prior }) {
  const [index, setIndex] = useState(0);
  const [reveal, setReveal] = useState(false);
  const root = useRef(null);
  const { ready, complete, leader, shows, mvp, candidates, lowest } = awards(data.entries, prior);
  const totals = [['broadcastMinutes','총 방송시간'],['donations','별풍선'],['cumulativeViewers','누적 시청자'],['days','방송일수 합계']];
  const last = new Date(Date.UTC(month.year, month.month, 0)).getUTCDate();
  const kst = new Date(Number(data.cachedAt) + 32400000);
  const day = month.kind === 'current' ? kst.getUTCDate() : last;
  const scenes = [
    ['수용소 월말 어워즈', <>
      <img className={s.logo} src="/prison-logo.webp" alt="장지수용소" />
      <p>{month.monthLabel} 1일 — {day}일 · {month.kind === 'current' ? '중간 집계' : '지난달 기록'}</p>
      <p>스크롤 또는 ↑ ↓ 방향키로 넘겨보세요</p>
    </>],
    ['숫자로 보는 이번 달', <div className={s.stats}>{totals.map(([key,label]) =>
      <div key={key}>{label}{!complete || ready.some(m => m[key] == null) ? <b>집계 중</b> :
        <Total active={index === 1} metric={key} amount={ready.reduce((sum,m) => sum + m[key], 0)} />}</div>)}</div>],
    ...shows.map(show => [show.title, <Podium show={show} />, show.color]),
    ['수장 특별상', leader ? <Portrait member={leader}>{totals.slice(0,3).map(([key,label]) =>
      <span key={key}>{label} · {valueText(key, leader[key])}</span>)}
      <span>최고 시청자 · {valueText('peakViewers', leader.peakViewers)}</span></Portrait> : <p>집계 중</p>],
    [mvp.title, <Podium show={mvp} />],
    [reveal ? (month.kind === 'current' ? '현재 벌칙위기' : '벌칙 대상자') : '마지막까지 남은 사람은?', <>
      <div className={s.people}>{(reveal ? lowest : candidates).map(m =>
        <Portrait key={m.id} member={m}>{reveal && <b>{valueText('penaltyScore', m.penaltyScore)}</b>}</Portrait>)}</div>
      {candidates.length ? <button onClick={() => setReveal(!reveal)}>{reveal ? '다시 가리기' : '결과 공개'}</button> :
        <p>{complete ? '단독으로 구분할 벌칙 대상이 없습니다.' : '집계 중입니다.'}</p>}
    </>, '#ff9589'],
    ['이번 달도 고생하셨습니다', <><div className={s.crew}>{data.entries.map(m =>
      <img key={m.id} src={m.image} alt={m.nickname} />)}</div><button onClick={() => go(0)}>처음부터 다시 보기</button></>],
  ];
  function go(n) {
    if (n === 0) setReveal(false);
    root.current.children[n]?.scrollIntoView({ block: 'start' });
  }
  useEffect(() => {
    const el = root.current;
    const observer = new IntersectionObserver(items => {
      for (const item of items) if (item.isIntersecting) setIndex(Number(item.target.dataset.index));
    }, { root: el, rootMargin: '-' + el.clientHeight * .45 + 'px 0px' });
    Array.from(el.children).forEach(child => observer.observe(child));
    return () => observer.disconnect();
  }, []);
  return <>
    <div className={s.deck} ref={root} tabIndex={0} autoFocus onKeyDown={e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        go(index + (e.key === 'ArrowDown' ? 1 : -1));
      }
    }}>
      {scenes.map(([title, body, color], i) => <section key={i} data-index={i} data-active={index === i}
        style={{ '--accent': color || '#ffda95' }}>
        <div><small>MONTHLY SOU AWARDS　 /　 {month.monthKey}</small>
        <h1>{title}</h1>{body}</div>
      </section>)}
    </div>
    <footer>{index + 1}　/　{scenes.length}　·　{month.kind === 'current' ? '중간 집계' : '지난달'} {!complete && ' · 일부 미집계'}</footer>
  </>;
}

export default function AwardsPage() {
  const [months, setMonths] = useState([]);
  const [choice, select] = useState(0);
  const [records, save] = useState(null);
  useEffect(() => {
    const windowMonths = getReplayMonthWindow();
    setMonths(windowMonths);
    const controller = new AbortController();
    Promise.all(windowMonths.map(m => fetch('/api/prison-broadcast-data?view=awards&month=' + m.monthKey,
      { signal: controller.signal }).then(r => r.ok ? r.json() : null).catch(() => null)))
      .then(results => { if (!controller.signal.aborted) save(results); });
    return () => controller.abort();
  }, []);
  const data = records?.[choice];
  return <main className={s.stage}>
    <Head><title>수용소 월말 어워즈</title></Head>
    <nav><a href="/jangjisu-prison/broadcast-data">← 방송 데이터</a>
      {months.map((m,i) => <button key={m.monthKey} aria-pressed={choice === i}
        onClick={() => select(i)}>{i ? '지난달' : '이번 달'}</button>)}</nav>
    {data?.entries?.length ? <Ceremony key={choice} data={data} month={months[choice]}
      prior={records[choice + 1]?.entries || []} /> :
      <p>{!records ? '기록을 불러오는 중입니다.' : '아직 집계된 기록이 없습니다. 잠시 후 다시 확인해 주세요.'}</p>}
  </main>;
}
