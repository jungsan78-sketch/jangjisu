import { WARDEN, PRISON_MEMBERS } from '../../../data/prisonMembers';
import styles from './Organization.module.css';

function Person({ member, status, chief = false }) {
  const { nickname, station, image, youtube, cafe } = member;
  const live = status?.isLive;
  const unknown = !status || String(status.liveState).includes('unknown');
  const links = [
    ['SOOP', station, '/soop-logo.svg'],
    ['YouTube', youtube, '/youtube-logo.svg'],
    ['팬카페', cafe, '/naver-cafe-logo.svg'],
  ];
  return <article className={chief ? styles.chief : styles.person} data-live={!!live}>
    <a className={styles.main} href={live && status.liveUrl || station} target="_blank" rel="noreferrer">
      {live && status.thumbnailUrl && <img className={styles.preview} src={status.thumbnailUrl} alt="" loading="lazy" />}
      <img className={styles.avatar} alt="" src={image} loading="lazy" />
      <strong>{chief && <em>수장</em>}{nickname}</strong>
      <small>{live ? 'LIVE · ' + Number(status.viewerCount || 0).toLocaleString('ko-KR') + '명' : unknown ? '—' : 'OFF'}</small>
      {live && <span className={styles.title}>{status.title}</span>}
    </a>
    <div className={styles.links}>
      {links.map(([label, href, icon]) => href && <a key={label} href={href} aria-label={nickname + ' ' + label}
        target="_blank" rel="noreferrer"><img src={icon} alt="" /></a>)}
    </div>
  </article>;
}

export default function Organization({ snapshot }) {
  const statuses = snapshot.payload?.statuses || {};
  return <section className={styles.chart} id="member-live" data-sou-react-live-grid="true">
    <h2>장지수용소 조직도 <span>{snapshot.failed ? '최근 정보' : snapshot.payload &&
      'LIVE ' + [WARDEN, ...PRISON_MEMBERS].filter(m => statuses[m.nickname]?.isLive).length}</span></h2>
    <Person member={WARDEN} status={statuses[WARDEN.nickname]} chief />
    <div className={styles.roster}>
      {PRISON_MEMBERS.map(m => <Person key={m.nickname} member={m} status={statuses[m.nickname]} />)}
    </div>
  </section>;
}
