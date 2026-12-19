import { useEffect, useRef, useState } from 'react';
import LatestNoticeCard from '../../notices/LatestNoticeCard';
import styles from './NoticeRail.module.css';

export default function NoticeRail({ notices, loaded }) {
  const track = useRef(null);
  const drag = useRef(null);
  const moved = useRef(false);
  const [edges, setEdges] = useState([true, true]);

  useEffect(() => {
    const node = track.current;
    if (!node) return;
    function sync() {
      setEdges([node.scrollLeft < 2, node.scrollLeft + node.clientWidth >= node.scrollWidth - 2]);
    }
    const observer = new ResizeObserver(sync);
    observer.observe(node);
    node.addEventListener('scroll', sync);
    sync();
    return () => { observer.disconnect(); node.removeEventListener('scroll', sync); };
  }, [notices, loaded]);

  function step(direction) {
    const node = track.current;
    const width = node.children[1].offsetLeft - node.children[0].offsetLeft;
    node.scrollBy({ left: width * direction, behavior: 'smooth' });
  }

  function start(e) {
    moved.current = false;
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    drag.current = { x: e.clientX, left: e.currentTarget.scrollLeft };
  }

  function move(e) {
    if (!drag.current || !(e.buttons & 1)) return;
    const delta = drag.current.x - e.clientX;
    if (!moved.current && Math.abs(delta) < 6) return;
    const node = e.currentTarget;
    if (!moved.current) {
      moved.current = true;
      node.setPointerCapture(e.pointerId);
      node.dataset.dragging = 'true';
    }
    node.scrollLeft = drag.current.left + delta;
  }

  function end(e) {
    drag.current = null;
    delete e.currentTarget.dataset.dragging;
  }

  return <section id="notice" className={styles.section} aria-label="최신 공지사항">
    <div className={styles.bar}>
      <h3>최신 공지사항</h3>
      <button aria-label="이전 공지" disabled={edges[0]} onClick={() => step(-1)}>‹</button>
      <button aria-label="다음 공지" disabled={edges[1]} onClick={() => step(1)}>›</button>
    </div>
    {notices.length ? <div ref={track} className={styles.track}
      onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
      onDragStart={e => e.preventDefault()}
      onClickCapture={e => { if (moved.current && e.detail) e.preventDefault(); }}>
      {notices.map(item => <LatestNoticeCard key={item.member} item={item} />)}
    </div> : <p>{loaded ? '표시할 공지사항이 없습니다.' : '최신 공지사항을 불러오는 중입니다.'}</p>}
  </section>;
}
