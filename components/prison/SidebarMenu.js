import { useRouter } from 'next/router';
import styles from './SidebarMenu.module.css';

export default function SidebarMenu({ items, logo, fallback }) {
  const { pathname } = useRouter();
  return (
    <div className={styles.shell}>
      <a className={styles.brand} href="/jangjisu-prison#top">
        <img src={logo} alt="장지수용소" onError={e => {
          if (e.currentTarget.getAttribute('src') !== fallback) e.currentTarget.src = fallback;
        }} />
      </a>
      <nav aria-label="장지수용소 메뉴" className={styles.menu}>
        {items.map(({ href, label, tone, activePaths, span, external }) => {
          const active = !external && (activePaths || [href]).includes(pathname);
          return (
            <a key={href} href={href} className={styles.link} data-tone={tone} data-wide={span === 2}
              aria-current={active ? 'page' : undefined}
              {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}>
              {label}
              {span === 2 && <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor"
                strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d={external ? 'M4 16 16 4M5 4h11v11' : 'm7 4 6 6-6 6'} />
              </svg>}
            </a>
          );
        })}
      </nav>
    </div>
  );
}
