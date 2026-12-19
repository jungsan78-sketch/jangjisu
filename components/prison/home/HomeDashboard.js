import { useEffect, useState } from 'react';
import { ALL_PRISON_MEMBERS } from '../../../data/prisonMembers';
import { startVisibleInterval } from '../../../lib/visibleInterval';
import { useHomeSnapshot } from './useHomeSnapshot';
import LiveSpotlight from './LiveSpotlight';
import styles from './Home.module.css';

const profiles = new Map(ALL_PRISON_MEMBERS.map(m => [m.nickname, m.image]));
const kstDay = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);

function Profile({ name }) {
  return <span className={styles.profile}><img alt="" src={profiles.get(name)} />{name}</span>;
}

export function todayGroups(schedules, day) {
  const [year, month, date] = day.split('-').map(Number);
  const groups = new Map([['장지수', []]]);
  for (const item of schedules || []) {
    if (+item.year !== year || +item.month !== month || +item.day !== date) continue;
    const events = groups.get(item.member) || [];
    events.push(...(item.segments?.length ? item.segments : [item]));
    groups.set(item.member, events);
  }
  return groups;
}

function Today({ schedules, day }) {
  const [chosen, choose] = useState('장지수');
  const [open, toggle] = useState(false);
  const groups = todayGroups(schedules, day);
  const member = groups.has(chosen) ? chosen : '장지수';
  const items = groups.get(member);
  return (
    <section className={styles.today}>
      <header><a href="/jangjisu-prison/schedule-calendar">오늘의 방송 일정 ↗</a>
        <div className={styles.picker} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) toggle(false); }}
          onKeyDown={e => { if (e.key === 'Escape') toggle(false); }}>
          <button aria-expanded={open} onClick={() => toggle(!open)}><Profile name={member} /> ▾</button>
          {open && <div>{Array.from(groups.keys(), name =>
            <button key={name} aria-pressed={name === member} onClick={() => { choose(name); toggle(false); }}>
              <Profile name={name} />
            </button>)}</div>}
        </div>
      </header>
      <div className={styles.events} aria-live="polite">
        {items.map(({ time, title }, i) => <p key={i} className={title.includes('휴방') ? styles.off : ''}>
          {time && <b>{time}</b>}{title}
        </p>)}
        {!schedules ? <div className={styles.lines} /> : !items.length && <small>등록된 일정이 없습니다.</small>}
      </div>
    </section>
  );
}

function Awards({ slots }) {
  return <section className={styles.awards}>
    <header><a href="#shorts-hall">명예의 쇼츠 ↗</a><small>최근 30일</small></header>
    {!slots ? <div className={styles.lines} /> : [slots.jangjisu, slots.memberTop1, slots.memberTop2].map((video, i) => (
      <a key={i} className={styles.row} href={video?.url} target="_blank" rel="noreferrer">
        {video?.thumbnail && <img className={styles.silhouette} src={video.thumbnail} alt="" loading="lazy" />}
        <b>{i ? `멤버 ${i}위` : '수장'}</b>
        {video ? <><Profile name={video.member} /><strong>{Number(video.views ?? video.viewsText?.replace(/[^0-9]/g, '')).toLocaleString('ko-KR')}회</strong></>
          : <small>등록된 쇼츠 없음</small>}
      </a>
    ))}
  </section>;
}

function Podium({ month }) {
  const [data, setRows] = useState(null);
  const rows = useHomeSnapshot('podium:' + month, data, 60);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch('/api/prison-broadcast-data?view=podium&month=' + month, { signal: controller.signal });
        const data = response.ok && await response.json();
        if (data.monthKey !== month || !Array.isArray(data.podium)) throw new Error('Invalid month');
        setRows(data.podium);
      } catch {
        if (!controller.signal.aborted) setRows(previous => previous || []);
      }
    }
    load();
    const stop = startVisibleInterval(load, 3600000);
    return () => { stop(); controller.abort(); };
  }, [month]);
  return <section className={styles.podium}>
    <header><a href="/jangjisu-prison/broadcast-data#penalty">이번 달 방송 순위 ↗</a><small>벌칙점수</small></header>
    <div className={styles.ranks}>
      {rows?.map(({ nickname, penaltyRank, penaltyScore }) =>
        <div className={styles.row} key={nickname}>
          <b data-rank={penaltyRank}>{penaltyRank}위</b><Profile name={nickname} />
          <strong>{penaltyScore.toFixed(2)}점</strong>
        </div>)}
      {!rows ? <div className={styles.lines} /> : !rows.length && <small>이번 달 집계 대기 중</small>}
    </div>
  </section>;
}

export default function HomeDashboard({ schedules: incoming, slots: awards, snapshot }) {
  const [day, setDay] = useState(kstDay);
  useEffect(() => {
    let timer;
    function update() {
      clearTimeout(timer);
      setDay(kstDay());
      timer = setTimeout(update, 86400000 - (Date.now() + 9 * 3600000) % 86400000);
    }
    update();
    document.addEventListener('visibilitychange', update);
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', update); };
  }, []);
  const month = day.slice(0, 7);
  const slots = useHomeSnapshot('awards', awards, 360);
  const schedules = useHomeSnapshot('schedule:' + month, incoming, 60);
  return <div className={styles.home}>
    <LiveSpotlight snapshot={snapshot} slots={slots} />
    <div className={styles.cards}>
      <Today schedules={schedules} day={day} key={day} />
      <Awards slots={slots} />
      <Podium month={month} key={month} />
    </div>
  </div>;
}
