import { useEffect, useMemo, useState } from 'react';
import { PRISON_MEMBERS, WARDEN } from '../../data/prisonMembers';
import NoticeRail from './home/NoticeRail';
import { startVisibleInterval } from '../../lib/visibleInterval';

const NOTICE_REFRESH_MS = 30 * 60 * 1000;
const MEMBER_ORDER = PRISON_MEMBERS.map((member) => member.nickname);

function noticeTime(notice) {
  const time = new Date(notice?.createdAt || notice?.rawCreatedAt || '').getTime();
  return Number.isFinite(time) ? time : 0;
}

export default function PrisonNoticeSection() {
  const [notices, setNotices] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let mounted = true;
    const loadNotices = async () => {
      try {
        const res = await fetch('/api/prison-notices?v=6');
        const json = await res.json();
        if (mounted && res.ok && Array.isArray(json.notices)) setNotices(json.notices);
      } catch {
        // Keep the last successful list during an outage.
      } finally {
        if (mounted) setLoaded(true);
      }
    };

    loadNotices();
    const stopPolling = startVisibleInterval(loadNotices, NOTICE_REFRESH_MS);
    return () => {
      mounted = false;
      stopPolling();
    };
  }, []);

  const latestByMember = useMemo(() => {
    const active = new Set([WARDEN.nickname, ...MEMBER_ORDER]);
    const seen = new Set();
    return [...notices].sort((a, b) => noticeTime(b) - noticeTime(a)).filter(item => {
      if (!active.has(item.member) || seen.has(item.member)) return false;
      seen.add(item.member);
      return true;
    });
  }, [notices]);

  return <NoticeRail notices={latestByMember} loaded={loaded} />;
}
