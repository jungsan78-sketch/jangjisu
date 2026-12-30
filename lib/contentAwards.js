export const WARDEN = 'iamquaddurup';

export const CONTENT_LIMIT = 10;

export function contentRanks(items, excludeLeader = false) {
  const sorted = items.filter(v => !excludeLeader || v.memberId !== WARDEN)
    .sort((a,b) => b.peak - a.peak || a.started - b.started);
  const scores = [...new Set(sorted.map(v => v.peak))].slice(0,CONTENT_LIMIT);
  const top = sorted.filter(v => scores.includes(v.peak));
  return top.map(v => ({ ...v, rank: scores.indexOf(v.peak) + 1,
    joint: top.some(other => other !== v && other.peak === v.peak) }));
}

// SOOP can split one broadcast into several replays. Only the stream ID joins the two sources.
export function candidatesFor(member, list) {
  const streams = new Map();
  for (const item of list) {
    const thumb = item.ucc?.thumb;
    const match = thumb?.match(/^https:\/\/videoimg\.sooplive\.com\/[^#]*[?&]rowKey=(\d{8})_[^_&]+_(\d+)_(\d+)_/);
    if (!match || item.userId !== member.id || !/^\d+$/.test(item.titleNo)) continue;
    const [,date,stream,part] = match;
    const day = member.days.find(d => d.dateKey.replaceAll('-', '') === date);
    const existing = streams.get(stream);
    const bound = Math.max(existing?.bound || 0, day?.peakViewers || member.monthlyPeakViewers || 0);
    if (existing && existing.part <= Number(part)) { existing.bound = bound; continue; }
    streams.set(stream, { stream, part: Number(part), bound, memberId: member.id,
      image: member.image, nickname: member.nickname, title: item.titleName, thumb,
      url: 'https://vod.sooplive.com/player/' + item.titleNo });
  }
  return [...streams.values()];
}

export function confirmedStream(html, candidate, monthKey) {
  const marker = 'streamNo:"' + candidate.stream + '",streamerId:"' + candidate.memberId + '"';
  const offset = html.lastIndexOf(marker);
  if (offset < 0) return null;
  const record = html.slice(offset, offset + 1600).split('},')[0];
  const started = Number(record.match(/startedAt:new Date\((\d+)\)/)?.[1]);
  const peak = Number(record.match(/peakViewers:"?(\d+)/)?.[1]);
  if (!started || !peak || !record.includes('isLive:false')) return null;
  const date = new Date(started + 32400000).toISOString().slice(0,10);
  return { ...candidate, started, date, peak, inMonth: date.startsWith(monthKey) };
}
