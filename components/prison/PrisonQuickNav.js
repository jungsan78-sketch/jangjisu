import { useEffect, useState } from 'react';

const QUICK_LINKS = [
  { id: 'member-live', label: 'LIVE' },
  { id: 'notice', label: '공지사항' },
  { id: 'schedule', label: '방송 일정' },
  { id: 'recent-youtube', label: 'YOUTUBE' },
  { id: 'shorts-hall', label: '명예의 쇼츠' },
];

export default function PrisonQuickNav() {
  const [activeId, setActiveId] = useState(QUICK_LINKS[0].id);

  useEffect(() => {
    let frame = 0;
    const initialHashId = window.location.hash.replace(/^#/, '');
    const hasKnownInitialHash = QUICK_LINKS.some((item) => item.id === initialHashId);
    let initialHashHandled = !hasKnownInitialHash;
    const updateActiveSection = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!initialHashHandled) {
          const initialTarget = document.getElementById(initialHashId);
          if (initialTarget) {
            initialHashHandled = true;
            initialTarget.scrollIntoView({ block: 'start' });
          }
        }
        const sections = QUICK_LINKS
          .map((item) => document.getElementById(item.id))
          .filter(Boolean);
        if (!sections.length) return;
        const marker = window.innerHeight * 0.38;
        let current = sections[0];
        sections.forEach((section) => {
          if (section.getBoundingClientRect().top <= marker) current = section;
        });
        setActiveId(current.id);
      });
    };

    updateActiveSection();
    const delayedUpdate = window.setTimeout(updateActiveSection, 800);
    const settledUpdate = window.setTimeout(updateActiveSection, 2400);
    const layoutRoot = document.querySelector('main') || document.body;
    const layoutObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateActiveSection) : null;
    layoutObserver?.observe(layoutRoot);
    const contentObserver = typeof MutationObserver !== 'undefined' ? new MutationObserver(updateActiveSection) : null;
    contentObserver?.observe(layoutRoot, { childList: true, subtree: true });
    window.addEventListener('scroll', updateActiveSection, { passive: true });
    window.addEventListener('resize', updateActiveSection);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(delayedUpdate);
      window.clearTimeout(settledUpdate);
      layoutObserver?.disconnect();
      contentObserver?.disconnect();
      window.removeEventListener('scroll', updateActiveSection);
      window.removeEventListener('resize', updateActiveSection);
    };
  }, []);

  function moveToSection(event, id) {
    event.preventDefault();
    const target = document.getElementById(id);
    if (!target) return;
    setActiveId(id);
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.history.replaceState(null, '', `#${id}`);
  }

  return (
    <nav aria-label="수용소 섹션 바로가기" className="sou-prison-quick-nav relative hidden h-[60px] w-full xl:block">
      <div className="fixed left-[274px] right-0 top-0 z-40 flex gap-8 bg-[#080f1b]/95 px-8 shadow-lg backdrop-blur-xl">
        {QUICK_LINKS.map((item) => {
          const active = activeId === item.id;
          return (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={(event) => moveToSection(event, item.id)}
              aria-current={active ? 'location' : undefined}
              className={`flex h-16 items-center px-2 text-base font-black transition ${active ? 'text-cyan-300 shadow-[inset_0_-3px_#67e8f9]' : 'text-slate-300 hover:text-white'}`}
            >
              <span className="whitespace-nowrap">{item.label}</span>
            </a>
          );
        })}
      </div>
    </nav>
  );
}
