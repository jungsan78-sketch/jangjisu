import { readBroadcastDataCache, writeBroadcastDataCache } from '../../lib/prisonBroadcastDataCache';
import { resolveReplayMonth, getReplayMonthStorageTtl } from '../../lib/replayMonthWindow';
import { mapWithConcurrency } from '../../lib/prisonBroadcastDataSources';
import { isActivePrisonMember } from '../../lib/activePrisonMembers';
import { candidatesFor, confirmedStream, contentRanks, CONTENT_LIMIT, WARDEN } from '../../lib/contentAwards';

const pending = new Map();
async function get(url, headers = {}) {
  const r = await fetch(url, { headers, signal: AbortSignal.timeout(4500), cache: 'no-store' });
  if (!r.ok) throw Error('source unavailable');
  return r;
}

async function collect(month, previous) {
  const { monthKey, year, month: number } = month;
  const { record } = await readBroadcastDataCache('prison:broadcast-data:' + monthKey + ':v5');
  const members = record?.payload?.members?.filter(isActivePrisonMember);
  if (!members?.length) throw Error('missing month');
  const endDate = new Date(Date.UTC(year, number, 3)).toISOString().slice(0,10);
  let partial = false;
  let budget = 36;
  const lists = await mapWithConcurrency(members, 4, async member => {
    const rows = [];
    for (let page = 1; page <= 3; page++) {
      if (budget <= 13) { partial = true; break; }
      budget--;
      const query = new URLSearchParams({ startDate: monthKey + '-01', endDate, keyword: '',
        orderBy:'reg_date', perPage:'60', page:String(page), field:'title,contents,user_nick,user_id' });
      const r = await get('https://api-channel.sooplive.com/v1.1/channel/' + encodeURIComponent(member.id) +
        '/vod/review?' + query, { origin:'https://www.sooplive.com', referer:'https://www.sooplive.com/' });
      const json = await r.json();
      rows.push(...json.contents);
      if (page >= json.meta.totalPages) break;
      if (page === 3) partial = true;
    }
    return candidatesFor(member, rows);
  });
  if (lists.some(l => !l)) partial = true;
  const candidates = lists.filter(Boolean).flat().sort((a,b) => b.bound - a.bound);
  const known = { ...previous?.known };
  const results = () => candidates.map(c => known[c.stream]).filter(v => v?.inMonth);
  const queue = candidates.filter(c => !known[c.stream]);
  // Day peaks prioritize lookups only. Never display them as a VOD peak.
  while (queue.length) {
    const hits = results();
    const floors = [false,true].map(exclude => contentRanks(hits,exclude).find(v => v.rank === CONTENT_LIMIT)?.peak || 0);
    const batch = [];
    while (queue.length && batch.length < 4) {
      const c = queue.shift();
      if (c.bound && c.bound < floors[c.memberId === WARDEN ? 0 : 1]) continue;
      batch.push(c);
    }
    if (!batch.length) break;
    if (budget < batch.length) {
      partial = true;
      if (!budget) break;
      batch.length = budget;
    }
    budget -= batch.length;
    const checked = await mapWithConcurrency(batch, 4, async c => {
      const r = await get('https://poonggo.com/station/' + encodeURIComponent(c.memberId) + '/history/' + c.stream);
      return confirmedStream(await r.text(), c, monthKey);
    });
    for (const item of checked) {
      if (item) known[item.stream] = item;
      else partial = true;
    }
  }
  const hits = results();
  const all = contentRanks(hits);
  const membersOnly = contentRanks(hits,true);
  return { limit: CONTENT_LIMIT, known, partial, all, membersOnly };
}

async function read(month) {
  const key = 'prison:content-awards:v1:' + month.monthKey;
  const cache = await readBroadcastDataCache(key);
  const cached = cache.record?.payload;
  const active = item => isActivePrisonMember(item?.memberId);
  const old = cached && {
    ...cached,
    known: Object.fromEntries(Object.entries(cached.known || {}).filter(([, item]) => active(item))),
    all: contentRanks((cached.all || []).filter(active)),
    membersOnly: contentRanks((cached.membersOnly || []).filter(active), true),
  };
  const age = Date.now() - Number(cache.record?.cachedAt || 0);
  if (old?.limit === CONTENT_LIMIT && age < (old.partial ? 900000 : 3600000)) return old;
  if (!cache.kv && cache.storage === 'unknown') return old;
  try {
    const payload = await collect(month, old);
    if (old && payload.partial) {
      for (const field of ['all','membersOnly']) {
        const merged = [...old[field], ...payload[field]];
        payload[field] = contentRanks([...new Map(merged.map(v => [v.stream,v])).values()],field === 'membersOnly');
      }
    }
    await writeBroadcastDataCache(cache,key,{payload,cachedAt:Date.now()},getReplayMonthStorageTtl(month));
    return payload;
  } catch { return old && { ...old, partial:true }; }
}

export default async function handler(req,res) {
  const month = resolveReplayMonth(req.query.month);
  if (!month) return res.status(400).json({ ok:false });
  const key = month.monthKey;
  if (!pending.has(key)) pending.set(key,read(month).finally(() => pending.delete(key)));
  const result = await pending.get(key);
  res.setHeader('Cache-Control','public, max-age=60, s-maxage=300, stale-while-revalidate=600');
  return res.json({ all:result?.all || [], membersOnly:result?.membersOnly || [], partial:result?.partial ?? true });
}
