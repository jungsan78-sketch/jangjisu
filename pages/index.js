import Head from 'next/head';
import { useEffect, useState } from 'react';
import JangJisuFanSite from '../components/JangJisuFanSite';
import MainJangJisuNoticeSection from '../components/MainJangJisuNoticeSection';
import SiteFooter from '../components/SiteFooter';
import SOUCinematicHero from '../components/SOUCinematicHero';
import MobileAppDrawer from '../components/navigation/MobileAppDrawer';

export default function Home() {
  const [isLayoutReady, setIsLayoutReady] = useState(false);

  useEffect(() => {
    const removeDreamServerModeLink = () => {
      document.querySelectorAll('a[href="/jisu-dream"], .sou-jisu-dream-mode-link').forEach((link) => link.remove());
    };

    const placeMainNoticeAfterSchedule = () => {
      const noticeSections = Array.from(document.querySelectorAll('section#notice'));
      const placeholder = noticeSections.find((section) => section.textContent?.includes('SOOP 탭은 점검 중'));
      if (placeholder) placeholder.remove();

      const scheduleSection = document.getElementById('schedule');
      const mainNotice = document.querySelector('section[data-main-notice="true"]');
      if (scheduleSection && mainNotice && scheduleSection.nextElementSibling !== mainNotice) {
        scheduleSection.insertAdjacentElement('afterend', mainNotice);
      }
    };

    const handleModeDirectNavigation = (event) => {
      const link = event.target?.closest?.('a[href="/jangjisu-prison"]');
      if (!link) return;
      event.preventDefault();
      event.stopPropagation();
      if (typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation();
      window.location.href = link.getAttribute('href');
    };

    let didActivateShorts = false;
    const prioritizeYoutubeTabs = () => {
      const youtubeSection = document.getElementById('youtube');
      if (!youtubeSection) return false;

      const buttons = Array.from(youtubeSection.querySelectorAll('button'));
      const shortsButton = buttons.find((button) => button.textContent?.trim() === '쇼츠');
      const videoButton = buttons.find((button) => button.textContent?.trim() === '영상');
      const fullButton = buttons.find((button) => button.textContent?.trim() === '풀영상');

      if (!shortsButton) return false;

      shortsButton.style.order = '0';
      if (videoButton) videoButton.style.order = '1';
      if (fullButton) fullButton.style.order = '2';

      if (!didActivateShorts) {
        didActivateShorts = true;
        shortsButton.click();
      }

      return true;
    };

    const finalizeLayout = () => {
      removeDreamServerModeLink();
      placeMainNoticeAfterSchedule();
      prioritizeYoutubeTabs();
      setIsLayoutReady(true);
    };

    document.addEventListener('click', handleModeDirectNavigation, true);
    finalizeLayout();

    const dreamCleanupTimer = setTimeout(removeDreamServerModeLink, 300);
    const noticeTimer = setTimeout(placeMainNoticeAfterSchedule, 300);
    const readyTimer = setTimeout(() => {
      finalizeLayout();
    }, 520);
    const youtubeInterval = setInterval(() => {
      removeDreamServerModeLink();
      placeMainNoticeAfterSchedule();
      if (prioritizeYoutubeTabs() && didActivateShorts) {
        clearInterval(youtubeInterval);
      }
    }, 120);
    const youtubeTimeout = setTimeout(() => {
      clearInterval(youtubeInterval);
      finalizeLayout();
    }, 1800);

    return () => {
      document.removeEventListener('click', handleModeDirectNavigation, true);
      clearTimeout(dreamCleanupTimer);
      clearTimeout(noticeTimer);
      clearTimeout(readyTimer);
      clearInterval(youtubeInterval);
      clearTimeout(youtubeTimeout);
    };
  }, []);

  return (
    <>
      <Head>
        <title>장지수 팬 아카이브</title>
        <meta name="description" content="장지수 방송 상태, 공지, VOD, 팬카페를 한 곳에서 보는 팬메이드 허브" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>
      <div className={`sou-archive-ready-shell transition-opacity duration-200 ${isLayoutReady ? 'opacity-100' : 'pointer-events-none opacity-0'}`}>
        <MobileAppDrawer
          brand="SOU 아카이브"
          subtitle="JANGJISOU FAN ARCHIVE"
          logoSrc="/site-icon.png"
          logoAlt="SOU"
          homeHref="#"
          breakpoint="lg"
          items={[
            { href: '#schedule', label: '방송 일정', icon: '📅', tone: 'blue' },
            { href: '#notice', label: '최신 공지사항', icon: '!', tone: 'blue' },
            { href: '#youtube', label: 'YOUTUBE', icon: '▶', tone: 'red' },
            { href: 'https://cafe.naver.com/quaddurupfancafe', label: '팬카페', icon: 'N', tone: 'green', external: true },
            { href: '/jangjisu-prison', label: '장지수용소', icon: '🏛️', tone: 'gold' },
          ]}
        />
        <div className="jangjisu-left-nav-mode">
          <JangJisuFanSite />
        </div>
        <SOUCinematicHero />
        <MainJangJisuNoticeSection />
        <div className="lg:pl-[258px]">
          <SiteFooter />
        </div>
      </div>
      {!isLayoutReady ? <div className="fixed inset-0 z-[200] bg-[#05070c]" aria-hidden="true" /> : null}
      <style jsx global>{`
        body { background: #05070c; }
        .jangjisu-left-nav-mode footer { display: none !important; }
        @media (max-width: 1023px) {
          .jangjisu-left-nav-mode > div > header,
          .jangjisu-left-nav-mode header {
            display: none !important;
          }
          .jangjisu-left-nav-mode main {
            padding: 12px !important;
          }
          .jangjisu-left-nav-mode main > section {
            border-radius: 24px !important;
          }
          .jangjisu-left-nav-mode #schedule,
          .jangjisu-left-nav-mode #notice,
          .jangjisu-left-nav-mode #youtube {
            margin-top: 18px !important;
            padding: 14px !important;
          }
          .jangjisu-left-nav-mode #youtube [class*="grid-cols-2"] {
            gap: 12px !important;
          }
        }
        @media (min-width: 1024px) {
          .jangjisu-left-nav-mode {
            padding-left: 258px !important;
            width: 100% !important;
            max-width: none !important;
          }

          .jangjisu-left-nav-mode > div {
            width: 100% !important;
            max-width: none !important;
          }

          .jangjisu-left-nav-mode main {
            width: 100% !important;
            max-width: none !important;
            margin: 0 !important;
            padding-left: 28px !important;
            padding-right: 28px !important;
          }

          .jangjisu-left-nav-mode #sou-cinematic-hero-host,
          .jangjisu-left-nav-mode main > section {
            width: 100% !important;
            max-width: none !important;
            margin-left: 0 !important;
            margin-right: 0 !important;
          }

          .jangjisu-left-nav-mode main > section:not(:first-of-type),
          .jangjisu-left-nav-mode section#notice,
          .jangjisu-left-nav-mode #schedule {
            border-color: transparent !important;
            background: transparent !important;
            box-shadow: none !important;
          }

          .jangjisu-left-nav-mode section#notice,
          .jangjisu-left-nav-mode #schedule {
            padding-left: 0 !important;
            padding-right: 0 !important;
          }
        }
      `}</style>
    </>
  );
}
