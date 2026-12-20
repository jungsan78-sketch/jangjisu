import { useEffect, useState } from 'react';
import menu from '../prison/SidebarMenu.module.css';
import styles from './FanSidebar.module.css';

const sections = [
  { id: 'schedule', label: '방송 일정', tone: 'sky' },
  { id: 'notice', label: '최신 공지사항', tone: 'lavender' },
  { id: 'youtube', label: 'YOUTUBE', tone: 'red' },
];

function useCurrentSection() {
  const [current, setCurrent] = useState('');
  useEffect(() => {
    let frame = 0;
    const update = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const marker = innerHeight * .32;
        let next = '';
        for (const { id } of sections) {
          const element = document.getElementById(id);
          if (element && element.getBoundingClientRect().top <= marker) next = id;
        }
        if (scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 2) next = 'youtube';
        setCurrent(next);
      });
    };
    const observer = new ResizeObserver(update);
    observer.observe(document.body);
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);
  return current;
}

export default function FanSidebar({ cafeUrl, onPrisonClick }) {
  const current = useCurrentSection();
  const items = [
    ...sections,
    { label: '팬카페', href: cafeUrl, external: true, tone: 'green' },
    { label: '장지수용소', href: '/jangjisu-prison', onClick: onPrisonClick, tone: 'gold' },
  ];
  return (
    <header className={styles.sidebar}>
      <a className={styles.logo} href="#" aria-label="SOU 아카이브 맨 위로">
        <img src="/site-icon.png" alt="SOU" width="108" height="108" />
      </a>
      <nav aria-label="장지수 팬사이트 메뉴">
        {items.map(({ id, label, tone, href, external, onClick }) => (
          <a key={label} href={href || '#' + id} onClick={onClick}
            className={menu.link} data-wide="true" data-tone={tone}
            aria-current={current === id ? 'location' : undefined}
            {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}>
            {label}
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor"
              strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d={external ? 'M4 16 16 4M5 4h11v11' : 'm7 4 6 6-6 6'} />
            </svg>
          </a>
        ))}
      </nav>
    </header>
  );
}
