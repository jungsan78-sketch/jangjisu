export const HIRUROONG_SCHEDULE_URL = 'https://bobobo-1yh.pages.dev/p/hiruroong/schedule/?pc=1';
export const HIRUROONG_SCHEDULE_VERSION = 'public-rest-v3';
const CONFIG_URL = 'https://bobobo-1yh.pages.dev/p/hiruroong/supabase.js';
const DATA_ORIGIN = 'https://iculrzustawujleecdtp.supabase.co';
const FIELDS = 'id,date,end_date,time,title,type,time2,title2,type2,description';
const DAY = 86400000;
const DAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'];
const text = value => value == null ? '' : String(value).trim();

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function monthBounds(year, month) {
  if (!Number.isInteger(year) || year < 2000 || year > 2100 || !Number.isInteger(month) || month < 1 || month > 12) throw new Error('히루룽 일정 월이 올바르지 않습니다.');
  return { first: `${year}-${String(month).padStart(2, '0')}-01`, last: new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10) };
}

function rowParts(row) {
  const numbers = text(row.time2) || text(row.title2) ? [1, 2] : [1];
  const parts = numbers.map(number => {
    const suffix = number === 1 ? '' : '2';
    const off = text(row[`type${suffix}`] || row.type) === '휴방';
    const title = text(row[`title${suffix}`]) || (off ? '휴방' : '방송');
    const label = off && !title.includes('휴방') ? `휴방 · ${title}` : title;
    return [text(row[`time${suffix}`]), label].filter(Boolean).join(' ');
  });
  const note = text(row.description).replace(/\s+/g, ' ');
  if (note) parts[parts.length - 1] += ` (${note})`;
  return parts;
}

export function parseHiruroongScheduleRows(rows, year, month) {
  const { first, last } = monthBounds(year, month);
  if (!Array.isArray(rows) || rows.length >= 500) throw new Error('히루룽 일정 응답 형식을 확인할 수 없습니다.');
  const titles = new Map();
  const sorted = [...rows].sort((a, b) => text(a?.date).localeCompare(text(b?.date)) || text(a?.time).localeCompare(text(b?.time)) || String(a?.id).localeCompare(String(b?.id), undefined, { numeric: true }));
  for (const row of sorted) {
    if (!row || !validDate(text(row.date))) throw new Error('히루룽 일정 날짜를 확인할 수 없습니다.');
    const end = validDate(text(row.end_date)) && row.end_date >= row.date ? row.end_date : row.date;
    const start = row.date < first ? first : row.date;
    const finish = end > last ? last : end;
    if (start > finish) continue;
    const parts = rowParts(row);
    for (let stamp = Date.parse(`${start}T00:00:00Z`); stamp <= Date.parse(`${finish}T00:00:00Z`); stamp += DAY) {
      const dayNumber = new Date(stamp).getUTCDate();
      titles.set(dayNumber, [...(titles.get(dayNumber) || []), ...parts]);
    }
  }
  return Array.from({ length: Number(last.slice(8)) }, (_, index) => {
    const dayNumber = index + 1;
    const title = [...new Set(titles.get(dayNumber) || [])].join('\n');
    return { year, month, dayNumber, day: DAY_LABELS[new Date(Date.UTC(year, month - 1, dayNumber)).getUTCDay()], date: `${month}월 ${dayNumber}일`, title, empty: !title };
  });
}

async function readText(url, maxBytes, headers = {}) {
  const phase = url === CONFIG_URL ? 'CONFIG' : 'DATA';
  let response;
  // manual works with the existing Workers compatibility date; non-2xx (including redirects) fail below.
  try { response = await fetch(url, { cache: 'no-store', redirect: 'manual', signal: AbortSignal.timeout(6000), headers }); } catch {
    throw Object.assign(new Error('히루룽 일정 연결 실패'), { code: `HIRU_${phase}_FETCH` });
  }
  if (!response.ok) throw Object.assign(new Error(`히루룽 일정 조회 실패: ${response.status}`), { code: `HIRU_${phase}_HTTP_${response.status}` });
  if (Number(response.headers?.get('content-length') || 0) > maxBytes) throw new Error('히루룽 일정 응답이 허용 크기를 초과했습니다.');
  const body = await response.text();
  if (body.length > maxBytes) throw new Error('히루룽 일정 응답이 허용 크기를 초과했습니다.');
  return body;
}

function publicConnection(config) {
  const origin = config.match(/SUPABASE_URL\s*=\s*['"]([^'"]+)['"]/)?.[1];
  const key = config.match(/SUPABASE_ANON\s*=\s*['"]([^'"]+)['"]/)?.[1];
  if (origin !== DATA_ORIGIN || !key) throw Object.assign(new Error('히루룽 공개 일정 연결정보가 변경되었습니다.'), { code: 'HIRU_CONFIG_CHANGED' });
  let isPublic = key.startsWith('sb_publishable_');
  try { isPublic ||= JSON.parse(atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'anon'; } catch {}
  if (!isPublic) throw Object.assign(new Error('히루룽 공개 일정 연결정보를 확인할 수 없습니다.'), { code: 'HIRU_PUBLIC_KEY_INVALID' });
  return { origin, key };
}

export async function buildFreshHiruroongScheduleResponse(monthInfo) {
  const { year, month } = monthInfo;
  const { first, last } = monthBounds(year, month);
  // The site's browser-public read key is used only in this request, never persisted or returned.
  const { origin, key } = publicConnection(await readText(CONFIG_URL, 100000));
  const url = new URL('/rest/v1/schedule', origin);
  url.search = new URLSearchParams({ select: FIELDS, date: `lte.${last}`, or: `(end_date.gte.${first},date.gte.${first})`, order: 'date.asc,id.asc', limit: '500' }).toString();
  let rows;
  try { rows = JSON.parse(await readText(url.toString(), 256000, { apikey: key })); } catch (error) {
    if (error instanceof SyntaxError) throw new Error('히루룽 일정 응답 형식을 확인할 수 없습니다.');
    throw error;
  }
  return { ok: true, member: '히루룽', monthLabel: `${year}년 ${month}월`, sheetName: '', source: 'hiruroong_public_schedule', sourceUrl: HIRUROONG_SCHEDULE_URL, fetchedUrl: HIRUROONG_SCHEDULE_URL, items: parseHiruroongScheduleRows(rows, year, month) };
}

export function selectHiruroongSnapshot(payload) {
  const schedules = (payload.schedules || []).filter(schedule => schedule.member === '히루룽');
  return { ...payload, ok: schedules.some(schedule => schedule.ok), members: schedules.map(schedule => schedule.member), schedules, items: (payload.items || []).filter(item => item.member === '히루룽'), sourceStatus: (payload.sourceStatus || []).filter(source => source.member === '히루룽'), sourceUrl: HIRUROONG_SCHEDULE_URL };
}
