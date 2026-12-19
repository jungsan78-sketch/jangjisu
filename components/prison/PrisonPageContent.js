import { useEffect, useMemo, useState } from 'react';
import { startVisibleInterval } from '../../lib/visibleInterval';
import { createPortal } from 'react-dom';
import CalendarPreview from './CalendarPreview';
import PrisonQuickNav from './PrisonQuickNav';
import RecentYoutubeSection from './RecentYoutubeSection';
import Organization from './home/Organization';
import { useHomeSnapshot } from './home/useHomeSnapshot';
import { ALL_PRISON_MEMBERS } from '../../data/prisonMembers';
import MobileAppDrawer from '../navigation/MobileAppDrawer';
import { useRouter } from 'next/router';
import PrisonDepartureNotice from './PrisonDepartureNotice';
import HomeDashboard from './home/HomeDashboard';
import ShortsHallOfFame from './ShortsHallOfFame';
import PrisonNoticeSection from './PrisonNoticeSection';

const LIVE_REFRESH_INTERVAL_MS = 5 * 60 * 1000;
const LOGO_SRC = '/prison-logo.webp';
const LOGO_FALLBACK_SRC = '/prison-logo.svg';
const FAN_CAFE_URL = 'https://cafe.naver.com/quaddurupfancafe';

const NAV_TONES = {
  gold: { text: 'text-amber-100/90', dot: 'bg-amber-300 shadow-[0_0_18px_rgba(252,211,77,0.55)]', line: 'from-amber-300/0 via-amber-300/45 to-amber-300/0' },
  teal: { text: 'text-teal-100/90', dot: 'bg-teal-300 shadow-[0_0_18px_rgba(94,234,212,0.55)]', line: 'from-teal-300/0 via-teal-300/45 to-teal-300/0' },
  violet: { text: 'text-violet-100/90', dot: 'bg-violet-300 shadow-[0_0_18px_rgba(196,181,253,0.55)]', line: 'from-violet-300/0 via-violet-300/45 to-violet-300/0' },
  green: { text: 'text-[#8df0b6]', dot: 'bg-[#03C75A] shadow-[0_0_18px_rgba(3,199,90,0.58)]', line: 'from-[#03C75A]/0 via-[#03C75A]/50 to-[#03C75A]/0' },
  blue: { text: 'text-sky-100/90', dot: 'bg-sky-300 shadow-[0_0_18px_rgba(125,211,252,0.55)]', line: 'from-sky-300/0 via-sky-300/45 to-sky-300/0' },
  indigo: { text: 'text-indigo-100/90', dot: 'bg-indigo-300 shadow-[0_0_18px_rgba(165,180,252,0.55)]', line: 'from-indigo-300/0 via-indigo-300/45 to-indigo-300/0' },
  red: { text: 'text-rose-100/90', dot: 'bg-rose-400 shadow-[0_0_18px_rgba(251,113,133,0.58)]', line: 'from-rose-300/0 via-rose-300/50 to-rose-300/0' },
};

function viewerCount(status) {
  const value = Number(status?.viewerCount || 0);
  return Number.isFinite(value) ? value : 0;
}

function formatViewerCount(value) {
  const number = Number(value || 0);
  if (!Number.isFinite(number) || number <= 0) return '0';
  if (number >= 10000) {
    const man = number / 10000;
    return `${Number.isInteger(man) ? man.toFixed(0) : man.toFixed(1)}만`;
  }
  if (number >= 1000) {
    const chun = number / 1000;
    return `${Number.isInteger(chun) ? chun.toFixed(0) : chun.toFixed(1)}천`;
  }
  return String(Math.floor(number));
}

function RoleMiniBadge({ nickname }) {
  const type = nickname === '장지수' ? 'warden' : '';
  if (!type) return null;
  const label = type === 'warden' ? '수장' : '반장';
  const className = type === 'warden'
    ? 'border-amber-200/35 bg-[linear-gradient(135deg,rgba(251,191,36,0.36),rgba(120,53,15,0.34))] text-amber-50 shadow-[0_0_16px_rgba(251,191,36,0.30),inset_0_1px_0_rgba(255,255,255,0.24)]'
    : 'border-cyan-200/35 bg-[linear-gradient(135deg,rgba(34,211,238,0.34),rgba(30,64,175,0.32))] text-cyan-50 shadow-[0_0_16px_rgba(34,211,238,0.28),inset_0_1px_0_rgba(255,255,255,0.22)]';
  return <span className={`rounded-full border px-2 py-0.5 text-[10px] font-black ${className}`}>{label}</span>;
}

function SidebarLogo({ compact = false }) {
  return (
    <img
      src={LOGO_SRC}
      onError={(event) => { event.currentTarget.src = LOGO_FALLBACK_SRC; }}
      alt="장지수용소"
      className={`${compact ? 'h-12 w-[168px]' : 'h-[210px] w-[330px] scale-[1.18]'} max-w-none object-contain drop-shadow-[0_0_32px_rgba(103,232,249,0.28)]`}
    />
  );
}

function SidebarNavItem({ href, label, tone = 'slate', external = false, compact = false, activePaths }) {
  const router = useRouter();
  const isActive = !external && (activePaths || [href]).includes(router.pathname);
  const navTone = NAV_TONES[tone] || NAV_TONES.blue;

  return (
    <a href={href} {...(external ? { target: '_blank', rel: 'noreferrer' } : {})} className={`group relative flex min-h-[48px] items-center justify-start overflow-hidden py-2.5 text-left font-black tracking-[-0.02em] transition duration-300 hover:translate-x-1 hover:text-white ${compact ? 'px-4 text-[14px]' : 'px-5 text-[15px]'} ${navTone.text} ${isActive ? 'translate-x-1 text-white' : ''}`}>
      <span aria-hidden="true" className={`absolute left-1 top-1/2 -translate-y-1/2 rounded-full transition-all duration-300 ${isActive ? 'h-6 w-1' : 'h-1.5 w-1.5 group-hover:h-6 group-hover:w-1'} ${navTone.dot}`} />
      <span className="whitespace-nowrap leading-5">{label}</span>
      <span aria-hidden="true" className={`absolute bottom-1 left-5 right-2 h-px origin-left bg-gradient-to-r transition duration-300 ${navTone.line} ${isActive ? 'scale-x-100 opacity-100' : 'scale-x-[0.18] opacity-0 group-hover:scale-x-100 group-hover:opacity-100'}`} />
    </a>
  );
}

function LivePreviewCard({ preview }) {
  if (!preview?.member || !preview?.status) return null;
  const { member, status, top } = preview;
  const safeTop = Math.min(Math.max(Number(top || 260), 190), typeof window !== 'undefined' ? window.innerHeight - 190 : 720);

  return createPortal(
    <div className="pointer-events-none fixed left-[288px] z-[2147483647] w-[300px] overflow-hidden rounded-[24px] bg-[#080d16]/98 text-white shadow-[0_28px_80px_rgba(0,0,0,0.76),0_0_52px_rgba(56,189,248,0.20),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-xl" style={{ top: safeTop, transform: 'translateY(-50%)' }}>
      <div className="relative h-[166px] bg-black">
        {status.thumbnailUrl ? (
          <img src={status.thumbnailUrl} alt={`${member.nickname} 방송 썸네일`} className="h-full w-full object-cover" loading="lazy" />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_top,rgba(56,189,248,0.18),transparent_58%),linear-gradient(180deg,#101827,#030712)]">
            <img src={member.image} alt={`${member.nickname} 프로필`} className="h-20 w-20 rounded-full object-cover opacity-90 shadow-[0_0_24px_rgba(103,232,249,0.14)]" loading="lazy" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/78 via-black/10 to-transparent" />
        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <img src={member.image} alt="" className="h-8 w-8 rounded-full object-cover shadow-[0_0_14px_rgba(255,255,255,0.12)]" loading="lazy" />
            <span
              className="sou-prison-member-name truncate text-[15px] font-[750] tracking-[-0.01em] text-white"
            >
              {member.nickname}
            </span>
            <RoleMiniBadge nickname={member.nickname} />
          </div>
          <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-rose-950/70 px-2.5 py-1 text-xs font-black text-rose-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#ff3347] shadow-[0_0_10px_rgba(255,51,71,0.85)]" />
            {formatViewerCount(status.viewerCount)}
          </span>
        </div>
      </div>
      <div className="p-4">
        <div className="line-clamp-2 text-[15px] font-black leading-6 text-white">{status.title || '방송 중'}</div>
      </div>
    </div>,
    document.body
  );
}

function useLiveSnapshot(enabled) {
  const [payload, setPayload] = useState(null);
  const [failed, setFailed] = useState(false);


  useEffect(() => {
    if (!enabled) return undefined;
    let mounted = true;
    async function loadLive() {
      try {
        const res = await fetch('/api/live-status?members=20260729');
        const json = res.ok ? await res.json() : null;
        if (!mounted) return;
        if (json?.statuses) setPayload(json);
        setFailed(!json);
      } catch {
        if (!mounted) return;
        setFailed(true);
      }
    }

    loadLive();
    const stopPolling = startVisibleInterval(loadLive, LIVE_REFRESH_INTERVAL_MS);
    return () => {
      mounted = false;
      stopPolling();
    };
  }, [enabled]);
  return { payload, failed };
}

function LiveMemberList({ snapshot }) {
  const fallback = useLiveSnapshot(!snapshot);
  const { payload, failed } = snapshot || fallback;
  const [preview, setPreview] = useState(null);

  const liveMembers = useMemo(() => {
    const statuses = payload?.statuses || {};
    return ALL_PRISON_MEMBERS
      .map((member) => ({ member, status: statuses[member.nickname] }))
      .filter((item) => item.status?.isLive)
      .sort((a, b) => viewerCount(b.status) - viewerCount(a.status))
      .slice(0, 5);
  }, [payload]);

  return (
    <section className="mt-7 border-t border-white/8 pt-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-black tracking-[-0.02em] text-white">방송중 멤버</h2>
        <span className="rounded-full bg-white/[0.045] px-2.5 py-1 text-[10px] font-black text-white/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">TOP 5</span>
      </div>

      {liveMembers.length > 0 ? (
        <div className="space-y-3">
          {liveMembers.map(({ member, status }) => (
            <a
              key={member.nickname}
              href={status.liveUrl || member.station}
              target="_blank"
              rel="noreferrer"
              onMouseEnter={(event) => {
                const rect = event.currentTarget.getBoundingClientRect();
                setPreview({ member, status, top: rect.top + rect.height / 2 });
              }}
              onMouseMove={(event) => {
                const rect = event.currentTarget.getBoundingClientRect();
                setPreview({ member, status, top: rect.top + rect.height / 2 });
              }}
              onMouseLeave={() => setPreview(null)}
              className="flex items-center gap-3 rounded-2xl px-1.5 py-2 transition hover:bg-white/[0.045] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]"
            >
              <img src={member.image} alt={`${member.nickname} 프로필`} className="h-10 w-10 shrink-0 rounded-full bg-slate-900 object-cover shadow-[0_0_18px_rgba(56,189,248,0.14)]" loading="lazy" />
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span
                    className="sou-prison-member-name truncate text-[16px] font-[750] leading-5 tracking-[-0.01em] text-white"
                  >
                    {member.nickname}
                  </span>
                  <RoleMiniBadge nickname={member.nickname} />
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5 text-[12px] font-black text-white/85">
                <span className="h-1.5 w-1.5 rounded-full bg-[#ff3347] shadow-[0_0_10px_rgba(255,51,71,0.85)]" />
                <span>{formatViewerCount(status.viewerCount)}</span>
              </div>
            </a>
          ))}
          <LivePreviewCard preview={preview} />
        </div>
      ) : (
        <div className="rounded-2xl bg-white/[0.035] px-4 py-4 text-sm font-bold leading-6 text-white/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
          {failed ? '방송 상태 확인중입니다.' : '현재 방송중인 멤버가 없습니다.'}
        </div>
      )}
    </section>
  );
}

export function PrisonSidebar({ snapshot } = {}) {
  return (
    <aside className="fixed left-0 top-0 z-50 hidden h-screen overflow-y-auto overflow-x-hidden w-[274px] border-r border-white/10 bg-[#05070c]/92 px-5 py-5 shadow-[18px_0_70px_rgba(0,0,0,0.28)] backdrop-blur-xl xl:block">
      <a href="/jangjisu-prison#top" className="mb-5 flex h-[210px] items-center justify-center overflow-visible p-0">
        <SidebarLogo />
      </a>

      <nav className="space-y-2.5">
        <div className="grid grid-cols-2 gap-2.5">
          <SidebarNavItem href="/jangjisu-prison" label="수용소 메인" tone="gold" activePaths={['/jangjisu-prison', '/jangjisu-prison-v2']} compact />
          <SidebarNavItem href="/" label="SOU 아카이브" tone="gold" compact />
        </div>
        <SidebarNavItem href="/jangjisu-prison/schedule-calendar" label="일정 캘린더" tone="red" />
        <SidebarNavItem href="/jangjisu-prison/broadcast-data" label="방송 데이터 분석" tone="red" />
        <SidebarNavItem href={FAN_CAFE_URL} label="팬카페" tone="green" external />
        <SidebarNavItem href="/utility" label="유틸리티" tone="teal" activePaths={['/utility', '/utility/overwatch-random', '/utility/lol-random']} />
        <div className="grid grid-cols-2 gap-2.5">
          <SidebarNavItem href="/jangjisu-prison/multiview" label="멀티뷰" tone="indigo" compact />
          <SidebarNavItem href="/jangjisu-prison/crews" label="숲 크루 목록" tone="indigo" compact />
        </div>
      </nav>

      <LiveMemberList snapshot={snapshot} />
    </aside>
  );
}

export function MobilePrisonNav() {
  return (
    <MobileAppDrawer
      brand="장지수용소"
      subtitle="SOU PRISON"
      logoSrc={LOGO_SRC}
      logoFallbackSrc={LOGO_FALLBACK_SRC}
      logoAlt="장지수용소"
      logoWide
      homeHref="/jangjisu-prison"
      breakpoint="xl"
      menuLayout="grid"
      items={[
        { href: '/jangjisu-prison', label: '수용소 메인', tone: 'gold', emphasis: true, activePaths: ['/jangjisu-prison', '/jangjisu-prison-v2'] },
        { href: '/', label: 'SOU 아카이브', tone: 'gold', emphasis: true },
        { href: '/jangjisu-prison/schedule-calendar', label: '일정 캘린더', tone: 'red', span: 2 },
        { href: '/jangjisu-prison/broadcast-data', label: '방송 데이터 분석', tone: 'red', span: 2 },
        { href: FAN_CAFE_URL, label: '팬카페', tone: 'green', external: true, span: 2 },
        { href: '/utility', label: '유틸리티', tone: 'teal', span: 2, activePaths: ['/utility', '/utility/overwatch-random', '/utility/lol-random'] },
        { href: '/jangjisu-prison/multiview', label: '멀티뷰', tone: 'indigo', emphasis: true },
        { href: '/jangjisu-prison/crews', label: '숲 크루 목록', tone: 'indigo', emphasis: true },
      ]}
    />
  );
}

export function PrisonPageChrome({ children, wide = false, snapshot }) {
  return (
    <>
      <style jsx global>{`
        html { scroll-behavior: smooth; }
        html, body { overflow-x: hidden; }
        @media (min-width: 1280px) {
          .sou-prison-content {
            margin-left: 274px !important;
            width: calc(100vw - 274px) !important;
            max-width: calc(100vw - 274px) !important;
          }
          .sou-prison-main {
            width: 100% !important;
            max-width: none !important;
            margin-left: 0 !important;
            margin-right: 0 !important;
            padding-left: 28px !important;
            padding-right: 28px !important;
          }
          .sou-prison-main.sou-prison-main-wide {
            width: 100% !important;
            max-width: none !important;
            margin-left: 0 !important;
            margin-right: 0 !important;
            padding-left: 28px !important;
            padding-right: 28px !important;
            overflow-x: visible !important;
          }
          .sou-prison-main > *,
          .sou-prison-main #members,
          .sou-prison-main #schedule,
          .sou-prison-main #recent-youtube,
          .sou-prison-main .sou-member-live-section {
            width: 100% !important;
            max-width: none !important;
          }
          .sou-prison-main > .sou-prison-quick-nav {
            width: 100% !important;
            max-width: none !important;
          }
          .sou-prison-main.sou-prison-main-wide > * {
            width: 100% !important;
            max-width: none !important;
            margin-left: 0 !important;
            margin-right: 0 !important;
            transform: none !important;
            left: auto !important;
          }
        }
        @keyframes youtubeTabIn {
          0% { opacity: 0; transform: translateY(10px) scale(0.985); filter: blur(3px); }
          100% { opacity: 1; transform: translateY(0) scale(1); filter: blur(0); }
        }
      `}</style>

      <div id="top" className="sou-prison-page min-h-screen w-full overflow-x-hidden bg-[#05070c] text-white">
        <div className="pointer-events-none fixed inset-0 overflow-hidden">
          <div className="absolute -top-20 left-[-50px] h-56 w-56 rounded-full bg-slate-500/10 blur-3xl sm:h-72 sm:w-72" />
          <div className="absolute top-20 right-[-70px] h-64 w-64 rounded-full bg-amber-500/8 blur-3xl sm:h-80 sm:w-80" />
          <div className="absolute bottom-0 left-1/2 h-56 w-[18rem] -translate-x-1/2 rounded-full bg-blue-500/8 blur-3xl sm:h-72 sm:w-[30rem]" />
        </div>

        <div className="sou-prison-shell relative min-h-screen w-full max-w-none overflow-x-hidden">
          <PrisonSidebar snapshot={snapshot} />
          <div className="sou-prison-content min-w-0 max-w-none">
            <MobilePrisonNav />
            <main className={`sou-prison-main relative w-full max-w-none px-3 py-3 sm:px-5 sm:py-6 lg:px-6 lg:py-8 xl:px-7 ${wide ? 'sou-prison-main-wide overflow-x-visible' : 'overflow-x-hidden'}`}>
              {children}
            </main>
          </div>
        </div>
      </div>
    </>
  );
}

export default function PrisonPageContent() {
  const live = useLiveSnapshot(true);
  const payload = useHomeSnapshot('live', live.payload, 5);
  const snapshot = { ...live, payload };
  const [schedules, setSchedules] = useState(null);
  const [slots, setSlots] = useState(null);
  return (
    <PrisonPageChrome snapshot={snapshot}>
      <PrisonDepartureNotice />
      <PrisonQuickNav />
      <HomeDashboard snapshot={snapshot} schedules={schedules} slots={slots} />
      <div id="members" className="sou-member-live-section scroll-mt-24 w-full max-w-none">
        <Organization snapshot={snapshot} />
        <PrisonNoticeSection />
      </div>
      <CalendarPreview onSnapshot={setSchedules} />
      <RecentYoutubeSection />
      <div className="mt-10"><ShortsHallOfFame onSnapshot={setSlots} /></div>
    </PrisonPageChrome>
  );
}
