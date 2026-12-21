import '../styles/globals.css';
import '../styles/sidebar-logo.css';
import '../styles/theme-soft-background.css';
import { useRouter } from 'next/router';
import Head from 'next/head';
import { Analytics } from '@vercel/analytics/next';
import PrisonLiveStatusHydrator from '../components/PrisonLiveStatusHydrator';
import CalendarYoutubeUiHydrator from '../components/CalendarYoutubeUiHydrator';
import PrisonMemberLiveGrid from '../components/PrisonMemberLiveGrid';

function PrisonWideLayoutOverride() {
  return (
    <style jsx global>{`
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
          overflow-x: visible !important;
        }

        .sou-prison-main > *,
        .sou-prison-main #members,
        .sou-prison-main #schedule,
        .sou-prison-main #recent-youtube,
        .sou-prison-main .sou-member-live-section,
        .sou-prison-main .sou-member-live-section > section,
        .sou-prison-main .sou-member-live-section > div {
          width: 100% !important;
          max-width: none !important;
          margin-left: 0 !important;
          margin-right: 0 !important;
        }

        .sou-prison-main .sou-member-live-grid {
          grid-template-columns: repeat(4, minmax(0, 1fr)) !important;
          column-gap: 24px !important;
          row-gap: 52px !important;
        }
      }

      @media (min-width: 2300px) {
        .sou-prison-main .sou-member-live-grid {
          grid-template-columns: repeat(5, minmax(0, 1fr)) !important;
          column-gap: 24px !important;
        }
      }
    `}</style>
  );
}

export default function App({ Component, pageProps }) {
  const { pathname } = useRouter();
  const hasYoutube = ['/', '/jangjisu-prison', '/jangjisu-prison-v2'].includes(pathname);
  return (
    <>
      <Head>
        <title>JANGJISOU FAN ARCHIVE</title>
        <link rel="icon" type="image/png" href="/site-icon.png" />
        <link rel="apple-touch-icon" href="/site-icon.png" />
      </Head>
      <Component {...pageProps} />
      <PrisonWideLayoutOverride />
      <PrisonLiveStatusHydrator />
      {hasYoutube && <CalendarYoutubeUiHydrator />}
      <PrisonMemberLiveGrid />
      <Analytics />
    </>
  );
}
