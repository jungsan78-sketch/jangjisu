import AwardsStage, { Heading, Tower } from '../../components/prison/AwardsStage';
import Head from 'next/head';
import { useEffect, useRef, useState } from 'react';
import { getReplayMonthWindow } from '../../lib/replayMonthWindow';
import { awards, valueText } from '../../lib/monthlyAwards';
import s from '../../components/prison/Awards.module.css';

import ContentAwards from '../../components/prison/ContentAwards';
import AwardsPlayer from '../../components/prison/AwardsPlayer';

function Portrait({ member, children, delay = 0 }) {
  return <div className={s.person} data-place={member.place} style={{ animationDelay: delay + 'ms' }}>
    <img src={member.image} alt="" /><strong>{member.nickname}</strong>{children}
  </div>;
}

function groupLayout(count) {
  return {
    className: s.people,
    'data-size': count > 5 ? 'large' : count > 3 ? 'medium' : 'small',
    style: { '--columns': count > 5 ? Math.ceil(count / 2) : count },
  };
}

function Podium({ show, active }) {
  const { winners, key } = show;
  if (!winners.length) return <p>{key === 'gain' ? '비교 가능한 상승 기록이 없습니다.' : '시상 가능한 기록을 기다리고 있어요.'}</p>;
  return <div {...groupLayout(winners.length)}>{winners.map(m =>
    <Portrait key={m.id} member={m} delay={[0,2000,1200,500][m.place]}>
      <small>{m.joint && '공동 '}{m.place}위</small>
      <Total active={active} delay={[0,2000,1200,500][m.place]} metric={key} amount={m[key]} />
      {key === 'penaltyScore' && m.penaltyBreakdown.map(p =>
        <span key={p.key}>{p.label} · {p.score.toFixed(2)}점</span>)}
    </Portrait>)}</div>;
}

function Total({ metric, amount, active, delay = 0 }) {
  const [n, set] = useState(0);
  useEffect(() => {
    if (!active || matchMedia('(prefers-reduced-motion: reduce)').matches) return set(amount);
    const start = performance.now() + delay;
    let frame;
    function step(t) {
      const f = Math.min(1, Math.max(0, (t - start) / 1100));
      set(f === 1 ? amount : Math.floor(amount * (1 - (1 - f) ** 3)));
      if (f < 1) frame = requestAnimationFrame(step);
    }
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [amount, active, delay]);
  return <b>{metric === 'gain' && '+'}{valueText(metric, n)}</b>;
}

function daysSinceFounding(month) {
  const dayMs = 86400000;
  const todayKst = Math.floor((Date.now() + 9 * 3600000) / dayMs);
  const monthEnd = Date.UTC(month.year, month.month, 0) / dayMs;
  const foundingDay = Date.UTC(2026, 3, 20) / dayMs;
  return Math.max(0, Math.min(todayKst, monthEnd) - foundingDay + 1);
}

function Ceremony({ data, month, prior }) {
  const [index, setIndex] = useState(0);
  const [reveal, setReveal] = useState(false);
  const [count, setCount] = useState(0);
  const [content, setContent] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/prison-content-awards?month=' + month.monthKey, { signal:controller.signal })
      .then(r => r.json()).then(setContent).catch(() => { if (!controller.signal.aborted) setContent({partial:true}); });
    return () => controller.abort();
  }, [month.monthKey]);
  useEffect(() => {
    if (!count) return;
    const timer = setTimeout(() => {
      if (count === 1) setReveal(true);
      setCount(count - 1);
    }, 1000);
    return () => clearTimeout(timer);
  }, [count]);
  const root = useRef(null);
  const { ready, complete, shows, mvp, candidates, lowest } = awards(data.entries, prior);
  const totals = [['broadcastMinutes','총 방송시간'],['donations','별풍선'],['cumulativeViewers','누적 시청자']];
  const last = new Date(Date.UTC(month.year, month.month, 0)).getUTCDate();
  const kst = new Date(Number(data.cachedAt) + 32400000);
  const day = month.kind === 'current' ? kst.getUTCDate() : last;
  const anniversary = daysSinceFounding(month);
  const scenes = [
    ['장지수용소 월말결산', <>
      <strong className={s.brand}>장지수용소</strong>
      <p>{month.monthLabel} 1일 — {day}일 · {month.kind === 'current' ? '중간 집계' : '지난달 기록'}</p>
      <p>스크롤 또는 ↑ ↓ 방향키로 넘겨보세요</p>
    </>],
    ['숫자로 보는 장지수용소의 이번 달', <div className={s.stats}>{totals.map(([key,label]) =>
      <div key={key}>{label}{!complete || ready.some(m => m[key] == null) ? <b>집계 중</b> :
        <Total active={index === 1} metric={key} amount={ready.reduce((sum,m) => sum + m[key], 0)} />}</div>)}
      <div>장지수용소 창립<b>{anniversary}일째</b></div>
    </div>],
    ...shows.map((show,i) => [show.title, <Podium show={show} active={index === i+2} />, show.color]),
    ...['최고의 콘텐츠 상','최고의 콘텐츠 상 (수장 제외)'].map((title,i) =>
      [title, <ContentAwards data={content} exclude={i === 1} active={index === shows.length+2+i} Counter={Total} />, '#89e2df']),
    [mvp.title, <Podium show={mvp} active={index === shows.length+4} />],
    [reveal ? (month.kind === 'current' ? '현재 벌칙위기' : '벌칙 대상자') : '과연 현재 벌칙위기 멤버는..?', <>
      <div {...groupLayout(reveal ? lowest.length : candidates.length)}>{(reveal ? lowest : candidates).map(m =>
        <Portrait key={m.id} member={m}>{reveal && <b>{valueText('penaltyScore', m.penaltyScore)}</b>}</Portrait>)}</div>
      {count ? <b key={count} className={s.count} aria-live="polite">{count}</b> : candidates.length ? <button onClick={() => reveal ? setReveal(false) : setCount(3)}>{reveal ? '다시 가리기' : '결과 공개'}</button> :
        <p>{complete ? '단독으로 구분할 벌칙 대상이 없습니다.' : '집계 중입니다.'}</p>}
    </>, '#ff9589'],
    ['이번 달도 모두 고생하셨습니다.', <><div className={s.crew}>{data.entries.map((m,i) =>
      <img key={m.id} style={{animationDelay:i*85+'ms'}} src={m.image} alt={m.nickname} />)}</div>
      <img className={s.endLogo} src="/prison-logo.webp" alt="장지수용소" />
      <p>함께해 주신 시청자 여러분께 감사드립니다.</p><button onClick={() => go(0)}>처음부터 다시 보기</button></>],
  ];
  function go(n) {
    if (n === 0) { setReveal(false); setCount(0); }
    root.current.children[n]?.scrollIntoView({ block: 'start' });
  }
  useEffect(() => {
    const el = root.current;
    const observer = new IntersectionObserver(items => {
      for (const item of items) if (item.isIntersecting) setIndex(Number(item.target.dataset.index));
    }, { root: el, threshold: 0.55 });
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
      {scenes.map(([title, body, color], i) => <section key={i} data-index={i} data-reveal={reveal && i === scenes.length-2} data-mvp={title === mvp.title} data-active={index === i}
        style={{ '--accent': color || '#ffda95' }}>
        <div><small>{month.monthLabel}</small>
        {i === 0 && <Tower/>}<Heading title={title}/>{body}</div>
      </section>)}
    </div>
    <footer>{index + 1}　/　{scenes.length}　·　{month.kind === 'current' ? '중간 집계' : '지난달'} {!complete && ' · 일부 미집계'}</footer>
  </>;
}

export default function AwardsPage() {
  const [months, setMonths] = useState([]);
  const [choice, select] = useState(0);
  const [records, save] = useState(null);
  const [font, setFont] = useState(null);
  useEffect(() => {
    let done = false;
    function finish(status) {
      if (done) return;
      done = true;
      clearTimeout(timeout);
      setFont(status);
    }
    const timeout = setTimeout(() => finish('fallback'), 1800);
    if (document.fonts?.load) {
      document.fonts.load('700 1em "Awards Title"', '장지수용소 월말결산')
        .then(faces => finish(faces.length ? 'ready' : 'fallback'), () => finish('fallback'));
    } else finish('fallback');
    return () => { done = true; clearTimeout(timeout); };
  }, []);
  useEffect(() => {
    const windowMonths = getReplayMonthWindow();
    setMonths(windowMonths);
    const controller = new AbortController();
    Promise.all(windowMonths.map(m => fetch('/api/prison-broadcast-data?view=awards&month=' + m.monthKey,
      { signal: controller.signal }).then(r => r.ok ? r.json() : null).catch(() => null)))
      .then(results => { if (!controller.signal.aborted) save(results); });
    return () => controller.abort();
  }, []);
  const data = font && records?.[choice];
  return <main className={s.stage} data-font={font}>
    <AwardsStage/>
    <AwardsPlayer/>
    <Head>
      <title>장지수용소 월말결산</title>
      <link rel="preload" href="/AwardsTitleBold.woff2?v=3" as="font" type="font/woff2" crossOrigin="anonymous" />
    </Head>
    <nav><a href="/jangjisu-prison/broadcast-data">← 방송 데이터</a>
      {months.map((m,i) => <button key={m.monthKey} aria-pressed={choice === i}
        onClick={() => select(i)}>{i ? '지난달' : '이번 달'}</button>)}</nav>
    {data?.entries?.length ? <Ceremony key={choice} data={data} month={months[choice]}
      prior={records[choice + 1]?.entries || []} /> :
      <p>{!records || !font ? '기록을 불러오는 중입니다.' : '아직 집계된 기록이 없습니다. 잠시 후 다시 확인해 주세요.'}</p>}
  </main>;
}
