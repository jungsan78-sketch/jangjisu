import { useEffect, useState } from 'react';
import { isDepartureNoticeActive, PRISON_DEPARTURE_NOTICE } from '../../data/prisonDepartureNotice';

export default function PrisonDepartureNotice() {
  const [visible, setVisible] = useState(false);
  const notice = PRISON_DEPARTURE_NOTICE;

  useEffect(() => {
    let timer;
    const sync = () => {
      clearTimeout(timer);
      const now = Date.now();
      setVisible(isDepartureNoticeActive(notice, now));
      const next = now < Date.parse(notice.startsAt) ? Date.parse(notice.startsAt) : Date.parse(notice.expiresAt);
      if (next > now) timer = setTimeout(sync, Math.min(next - now, 2147483647));
    };
    sync();
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('focus', sync);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('focus', sync);
    };
  }, [notice]);

  if (!visible) return null;
  return (
    <section data-sou-prison-prepaint-visible="true" aria-label={notice.nickname} className="relative mb-6 overflow-hidden rounded-[28px] bg-[radial-gradient(ellipse_at_50%_0%,rgba(255,199,101,0.16),transparent_65%),linear-gradient(145deg,#302316,#15171e_55%,#111522)] px-5 py-10 text-center shadow-[inset_0_1px_0_rgba(255,199,101,0.12),0_18px_56px_rgba(0,0,0,0.22)] sm:mb-8 sm:rounded-[34px] sm:py-14">
      <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-0 h-px w-2/3 -translate-x-1/2 bg-gradient-to-r from-transparent via-amber-200/30 to-transparent" />
      <div className="mx-auto w-fit rounded-full bg-amber-200/[0.08] p-2 shadow-[0_0_45px_rgba(255,199,101,0.12)] sm:p-2.5">
        <img src={notice.image} alt={`${notice.nickname} 프로필`} className="h-28 w-28 rounded-full object-cover sm:h-36 sm:w-36" />
      </div>
      <h2 className="mt-5 text-2xl font-bold text-amber-200 sm:text-3xl">{notice.nickname}</h2>
      <p className="mt-2 text-[clamp(1.65rem,4.2vw,3.5rem)] font-black leading-tight tracking-[-0.045em] text-amber-50">{notice.message}</p>
    </section>
  );
}
