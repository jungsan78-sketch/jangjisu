import styles from './Metrics.module.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const mobileScreen = () => window.matchMedia('(max-width: 767px)').matches;

function formatDuration(seconds) {
  const totalMinutes = Math.max(0, Math.floor(Number(seconds || 0) / 60));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours && minutes) return `${hours}시간 ${minutes}분`;
  if (hours) return `${hours}시간`;
  return `${minutes}분`;
}

export default function ReplayDayPopover({ replays = [], active, previewKey, setPreview }) {
  const anchorRef = useRef(null);
  const dialogRef = useRef(null);
  const closeTimerRef = useRef(null);
  const [position, setPosition] = useState(null);
  const sortedReplays = useMemo(
    () => [...replays].sort((a, b) => String(a.startedAt || '').localeCompare(String(b.startedAt || ''))),
    [replays],
  );

  const clearCloseTimer = () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = null;
  };

  const openPreview = () => {
    clearCloseTimer();
    setPreview(previewKey);
  };

  const scheduleClose = () => {
    clearCloseTimer();
    closeTimerRef.current = setTimeout(closePreview, 180);
  };

  const closePreview = () => {
    clearCloseTimer();
    setPreview(current => current === previewKey ? null : current);
  };

  useEffect(() => {
    if (!active || typeof window === 'undefined') return undefined;
    const updatePosition = () => {
      const anchor = anchorRef.current;
      if (!anchor) return;
      if (mobileScreen()) { setPosition({ sheet: true }); return; }
      const rect = anchor.getBoundingClientRect();
      const viewportPadding = 12;
      const width = Math.min(560, window.innerWidth - viewportPadding * 2);
      const estimatedHeight = Math.min(window.innerHeight - viewportPadding * 2, 122 + sortedReplays.length * 162);
      const left = Math.min(
        window.innerWidth - width - viewportPadding,
        Math.max(viewportPadding, rect.left + rect.width / 2 - width / 2),
      );
      const above = rect.top - viewportPadding - 6;
      const below = window.innerHeight - rect.bottom - viewportPadding - 6;
      const placeAbove = below < estimatedHeight && above > below;
      setPosition({
        left, width,
        ...(placeAbove ? { bottom: window.innerHeight - rect.top + 6 } : { top: rect.bottom + 6 }),
        maxHeight: placeAbove ? above : below,
      });
    };

    const outside = ({ target }) => {
      if (!anchorRef.current?.contains(target) && !dialogRef.current?.contains(target)) closePreview();
    };
    const onScroll = ({ target }) => {
      if (!dialogRef.current?.contains(target)) closePreview();
    };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('focusin', outside, true);
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', onScroll, true);
    const onKeyDown = (event) => { if (event.key === 'Escape') closePreview(); };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('focusin', outside, true);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [active, sortedReplays.length, previewKey, setPreview]);

  useEffect(() => () => clearCloseTimer(), []);

  const sheet = Boolean(position?.sheet);
  const Panel = sheet ? 'dialog' : 'div';
  useEffect(() => {
    if (!active || !sheet) return;
    const panel = dialogRef.current;
    if (!panel) return;
    panel.showModal();
    return () => panel.close();
  }, [active, sheet]);

  if (!sortedReplays.length) return null;
  const firstReplay = sortedReplays[0];

  return (
    <>
      <button
        data-replay=""
        ref={anchorRef}
        type="button"
        aria-expanded={active}
        aria-label={`${firstReplay.title}${sortedReplays.length > 1 ? ` 외 ${sortedReplays.length - 1}개` : ''} 다시보기 목록 열기`}
        onPointerEnter={e => { if (e.pointerType === 'mouse' && !mobileScreen()) openPreview(); }}
        onPointerLeave={e => { if (e.pointerType === 'mouse' && !mobileScreen()) scheduleClose(); }}
        onClick={e => {
          if (active && e.nativeEvent.pointerType === 'touch') closePreview();
          else openPreview();
          if (!e.detail) requestAnimationFrame(() => dialogRef.current?.querySelector('button')?.focus());
        }}
      >
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
          <path d="M5 3.5a.75.75 0 0 1 1.14-.64l7 4.5a.76.76 0 0 1 0 1.28l-7 4.5A.75.75 0 0 1 5 12.5Z" />
        </svg>
      </button>

      {active && position && typeof document !== 'undefined' ? createPortal(
        <Panel
          ref={dialogRef}
          onClick={sheet ? e => {
            if (e.target === e.currentTarget && e.clientY < e.currentTarget.getBoundingClientRect().top) closePreview();
          } : undefined}
          role="dialog"
          aria-label="해당 날짜 다시보기 목록"
          onPointerEnter={clearCloseTimer}
          onFocus={clearCloseTimer}
          onPointerLeave={e => { if (e.pointerType === 'mouse' && !mobileScreen()) scheduleClose(); }}
          className={`${sheet ? styles.sheet : ''} fixed z-[400] flex flex-col overflow-hidden rounded-[20px] border border-teal-200/20 bg-[#07131f]/98 shadow-[0_26px_80px_rgba(0,0,0,0.65),0_0_34px_rgba(45,212,191,0.10)] backdrop-blur-xl`}
          style={sheet ? undefined : position}
        >
          <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
            <div>
              <div className="text-sm font-black text-white">다시보기 {sortedReplays.length}개</div>
              <div className="mt-0.5 text-[10px] font-bold text-white/35">선택하면 SOOP 다시보기로 이동합니다.</div>
            </div>
            <button type="button" onClick={closePreview} className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.06] text-sm font-black text-white/55 hover:bg-white/[0.12] hover:text-white" aria-label="다시보기 목록 닫기">×</button>
          </div>
          <div className="max-h-[calc(100vh-96px)] space-y-2.5 overflow-y-auto p-3">
            {sortedReplays.map((replay) => (
              <a
                key={replay.id || replay.url}
                href={replay.url}
                target="_blank"
                rel="noreferrer"
                className="group flex flex-col overflow-hidden rounded-[20px] border border-white/[0.07] bg-white/[0.035] transition hover:border-teal-200/25 hover:bg-teal-300/[0.07] hover:shadow-[0_18px_50px_rgba(0,0,0,0.28)] sm:flex-row"
              >
                <div className="aspect-video w-full shrink-0 overflow-hidden bg-black/35 sm:h-[135px] sm:w-[240px] sm:aspect-auto">
                  {replay.thumbnailUrl ? <img src={replay.thumbnailUrl} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.025]" /> : null}
                </div>
                <div className="flex min-w-0 flex-1 flex-col justify-center px-4 py-3.5">
                  <div className="line-clamp-3 text-[15px] font-black leading-[1.45] text-white sm:text-[16px]">{replay.title}</div>
                  <div className="mt-2 text-xs font-black text-teal-100/60 sm:text-[13px]">
                    {replay.durationText || formatDuration(replay.durationSeconds)}
                  </div>
                </div>
              </a>
            ))}
          </div>
        </Panel>,
        document.body,
      ) : null}
    </>
  );
}
