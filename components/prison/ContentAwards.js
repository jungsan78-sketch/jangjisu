import styles from './ContentAwards.module.css';

export default function ContentAwards({ data, exclude, active, Counter }) {
  const list = exclude ? data?.membersOnly : data?.all;
  if (!data) return <p>방송 기록을 확인하고 있어요.</p>;
  if (!list?.length) return <p>아직 확인된 다시보기가 없습니다.</p>;
  return <>
    <p>생방송 최고 동시 시청자 기준{data.partial && ' · 일부 기록 확인 중'}</p>
    <div className={styles.list} data-playing={active}>
      {list.map(v => {
        const delay = (list.at(-1).rank - v.rank) * 220 + 250;
        return <a href={v.url} key={v.stream} rel="noreferrer" target="_blank"
          style={{animationDelay: delay + 'ms'}} title={v.title}>
          <img className={styles.thumb} src={v.thumb} alt="" referrerPolicy="no-referrer" />
          <span>{v.joint && '공동 '}{v.rank}위</span>
          <div><img src={v.image} alt="" />{v.nickname} · {v.date.slice(5).replace('-', '.')}</div>
          <strong>{v.title}</strong>
          <Counter active={active} metric="peakViewers" amount={v.peak} delay={delay} />
        </a>;
      })}
    </div>
  </>;
}
