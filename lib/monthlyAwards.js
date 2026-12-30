import { buildPenaltyRankings } from './prisonPenaltyScore';

export function valueText(key, n) {
  if (key === 'broadcastMinutes') return Math.floor(n / 60) + '시간 ' + n % 60 + '분';
  if (key === 'penaltyScore' || key === 'gain') return n.toFixed(2) + '점';
  return n.toLocaleString('ko-KR') + (key === 'days' ? '일' : key === 'donations' ? '개' : '명');
}

export function awards(entries, previous) {
  const ranking = buildPenaltyRankings(entries);
  const ready = ranking.filter(m => m.penaltyReady);
  const complete = ready.length === entries.length && ready.length > 0;
  const prior = buildPenaltyRankings(previous);
  const improved = !prior.some(m => !m.penaltyReady) ? ready.flatMap(m => {
    const last = prior.find(p => p.id === m.id);
    const gain = last && m.penaltyScore - last.penaltyScore;
    return gain > 0.00001 ? [{ ...m, gain }] : [];
  }) : [];
  function podium(key, title, color, pool = ready) {
    const sorted = pool.filter(m => m[key] > 0).sort((a,b) => b[key] - a[key]);
    const scores = [...new Set(sorted.map(m => m[key]))];
    const winners = sorted.map(m => ({ ...m, place: scores.indexOf(m[key]) + 1,
      joint: sorted.some(other => other !== m && other[key] === m[key]) }))
      .filter(m => m.place <= 3);
    return { key, title, color, winners: complete && !pool.some(m => m[key] == null) ? winners : [] };
  }
  const shows = [
    podium('broadcastMinutes', '성실왕', '#ffda93'),
    podium('cumulativeViewers', '누적 시청자왕', '#85caff'),
    podium('peakViewers', '최고 시청자왕', '#ff9894'),
    podium('donations', '별풍선왕', '#77edeb'),
    podium('gain', '이달의 성장왕', '#c7acff', improved),
  ];
  const lowest = complete ? ready.filter(m => m.penaltyIsLowest) : [];
  const cutoff = ready.at(-2)?.penaltyScore;
  const candidates = lowest.length ? ready.filter(m => m.penaltyScore <= cutoff)
    .sort((a,b) => a.nickname.localeCompare(b.nickname, 'ko')) : [];
  return { ready, complete, shows, lowest, candidates,
    mvp: podium('penaltyScore', '이달의 MVP', '#ffe19a', ready) };
}
