export const PRISON_DEPARTURE_NOTICE = {
  nickname: '시몽',
  image: 'https://stimg.sooplive.com/LOGO/xi/ximong/ximong.jpg',
  message: '졸업을 축하합니다',
  startsAt: '2027-01-01T06:24:00+09:00',
  expiresAt: '2027-01-02T06:24:00+09:00',
};

export function isDepartureNoticeActive(notice, now = Date.now()) {
  const start = Date.parse(notice.startsAt);
  const end = Date.parse(notice.expiresAt);
  return Number.isFinite(start) && Number.isFinite(end) && now >= start && now < end;
}
