import { useEffect, useState } from 'react';
import { ALL_PRISON_MEMBERS } from '../../../data/prisonMembers';
import styles from './Home.module.css';

const viewers = status => Number(status.viewerCount || 0).toLocaleString('ko-KR');

export default function LiveSpotlight({ snapshot, slots }) {
  const [selected, select] = useState('');
  const [paused, pause] = useState(false);
  const [hover, setHover] = useState(false);
  const live = ALL_PRISON_MEMBERS.map(member => ({
    member, status: snapshot.payload?.statuses?.[member.nickname],
  })).filter(row => row.status?.isLive).sort((a, b) => b.status.viewerCount - a.status.viewerCount);
  const index = Math.max(0, live.findIndex(row => row.member.nickname === selected));
  const next = live[(index + 1) % live.length]?.member.nickname;
  useEffect(() => {
    if (paused || hover || live.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const timer = setInterval(() => { if (!document.hidden) select(next); }, 8000);
    return () => clearInterval(timer);
  }, [next, live.length, paused, hover]);

  const { member, status } = live[index] || {};
  const short = !member && (slots?.jangjisu || slots?.memberTop1);
  const name = member?.nickname || short?.member || '장지수용소';
  const cover = status?.thumbnailUrl || short?.thumbnail;
  const avatar = member?.image || ALL_PRISON_MEMBERS.find(m => m.nickname === name)?.image;
  const href = status?.liveUrl || member?.station || short?.url;
  const waiting = !snapshot.payload || snapshot.failed;
  if ((!snapshot.payload && !snapshot.failed) || (!member && !slots)) {
    return <section className={styles.hero} aria-busy="true" aria-label="추천 방송">
      <div className={styles.feature}><div className={styles.placeholder} /></div>
      <div className={styles.rail}><div className={styles.placeholder} /></div>
    </section>;
  }
  return (
    <section className={styles.hero} aria-label="추천 방송" onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)} onFocus={e => { if (e.target.matches(':focus-visible')) pause(true); }}>
      <div className={styles.feature}>
        {cover && <img key={cover} className={styles.cover} src={cover} alt="" onError={e => { e.currentTarget.hidden = true; }} />}
        <div className={styles.copy}>
          <div>{member ? <><b className={styles.live}>LIVE</b> {viewers(status)}명 {snapshot.failed && '· 이전 정보'}</>
            : short ? '명예의 쇼츠' : waiting ? '방송 정보 일시 중단' : '현재 방송 중인 멤버가 없습니다'}</div>
          <div className={styles.name}><img src={avatar || '/prison-logo.webp'} alt="" />{name}</div>
          <h1>{status?.title || short?.title || (member ? '방송 중' : '장지수용소 방송 일정')}</h1>
          <a href={href || '#schedule'} {...(href ? { target: '_blank', rel: 'noreferrer' } : {})}>
            ▶　{member ? '방송 보러가기' : short ? '쇼츠 보러가기' : '일정 보기'}
          </a>
        </div>
        {live.length > 1 && <button className={styles.pause} onClick={() => pause(!paused)}
          aria-label={paused ? '자동 전환 시작' : '자동 전환 정지'}>{paused ? '▶' : 'Ⅱ'}</button>}
      </div>
      {member && <div className={styles.rail}>
        {live.map(({ member: m, status: s }, i) => (
          <button key={m.nickname} aria-pressed={i === index} onClick={() => { select(m.nickname); pause(true); }}>
            <img src={s.thumbnailUrl || m.image} alt="" loading="lazy" />
            <span>{m.nickname}<small>🔴 {viewers(s)}명</small></span>
          </button>
        ))}
      </div>}
    </section>
  );
}
