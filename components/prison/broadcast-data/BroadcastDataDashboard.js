import categoryStyles from './Category.module.css';
import styles from './Broadcast.module.css';
import metrics from './Metrics.module.css';
import { useEffect, useMemo, useState } from 'react';
import BroadcastCategoryDistribution from './BroadcastCategoryDistribution';
import BroadcastDataCalendar from './BroadcastDataCalendar';
import BroadcastDataRanking from './BroadcastDataRanking';

function initialMonthKey() {
  const kst = new Date(Date.now() + 9 * 60 * 60 * 1000);
  return `${kst.getUTCFullYear()}-${String(kst.getUTCMonth() + 1).padStart(2, '0')}`;
}

async function readApiJson(response) {
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('방송 데이터 준비가 지연되고 있습니다. 잠시 후 다시 확인해주세요.');
  }
  try {
    return await response.json();
  } catch {
    throw new Error('방송 데이터를 읽지 못했습니다. 잠시 후 다시 확인해주세요.');
  }
}

export default function BroadcastDataDashboard() {
  const [monthKey, setMonthKey] = useState(initialMonthKey);
  const [payload, setPayload] = useState(null);
  const [replayPayload, setReplayPayload] = useState(null);
  const [replayLoading, setReplayLoading] = useState(true);
  const [categoryPayload, setCategoryPayload] = useState(null);
  const [categoryLoading, setCategoryLoading] = useState(true);
  const [selectedMemberId, setSelectedMemberId] = useState('iamquaddurup');
  const [rankingMode, setRankingMode] = useState('peakViewers');
  useEffect(() => {
    if (window.location.hash === '#penalty') setRankingMode('penalty');
  }, []);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setVerifying(true);
    setPayload(null);
    setError('');
    fetch(`/api/prison-broadcast-data?month=${encodeURIComponent(monthKey)}&member=${encodeURIComponent(selectedMemberId)}&verify=1`)
      .then((response) => readApiJson(response).then((json) => ({ response, json })))
      .then(({ response, json }) => {
        if (!response.ok || !json.ok) throw new Error(json.message || '방송 데이터를 불러오지 못했습니다.');
        if (!cancelled) setPayload(json);
      })
      .catch((fetchError) => { if (!cancelled) { setError(fetchError.message); setVerifying(false); } })
      .finally(() => { if (!cancelled) { setLoading(false); setVerifying(false); } });
    return () => { cancelled = true; };
  }, [monthKey, selectedMemberId]);

  useEffect(() => {
    if (!selectedMemberId) return undefined;
    let cancelled = false;
    setCategoryLoading(true);
    setCategoryPayload(null);
    fetch(`/api/prison-category-distribution?month=${encodeURIComponent(monthKey)}&member=${encodeURIComponent(selectedMemberId)}`)
      .then((response) => readApiJson(response).then((json) => ({ response, json })))
      .then(({ response, json }) => {
        if (!response.ok || !json.ok) throw new Error(json.message || '카테고리 분포를 불러오지 못했습니다.');
        if (!cancelled) setCategoryPayload(json);
      })
      .catch(() => { if (!cancelled) setCategoryPayload({ items: [], unavailable: true }); })
      .finally(() => { if (!cancelled) setCategoryLoading(false); });
    return () => { cancelled = true; };
  }, [monthKey, selectedMemberId]);

  useEffect(() => {
    if (!selectedMemberId) return undefined;
    let cancelled = false;
    setReplayLoading(true);
    setReplayPayload(null);
    fetch(`/api/prison-broadcast-summary?month=${encodeURIComponent(monthKey)}&member=${encodeURIComponent(selectedMemberId)}`)
      .then((response) => readApiJson(response).then((json) => ({ response, json })))
      .then(({ response, json }) => {
        if (!response.ok || !json.ok) throw new Error(json.message || '다시보기를 불러오지 못했습니다.');
        if (!cancelled) setReplayPayload(json);
      })
      .catch(() => { if (!cancelled) setReplayPayload({ items: [] }); })
      .finally(() => { if (!cancelled) setReplayLoading(false); });
    return () => { cancelled = true; };
  }, [monthKey, selectedMemberId]);

  const selectedMember = useMemo(
    () => payload?.members?.find((member) => member.id === selectedMemberId) || payload?.members?.[0] || null,
    [payload, selectedMemberId],
  );

  const selectMember = (id) => {
    if (id === selectedMemberId) return;
    setSelectedMemberId(id);
  };

  return (
    <div id="broadcast-data" className={styles.dashboard}>
      <header className={styles.header}>
        <div>
          <h1>방송 데이터 분석</h1>
          <p>데이터는 불확실할 수 있습니다.</p>
        </div>
        <div role="group" aria-label="조회 월">
          {(payload?.availableMonths || []).map((month) => (
            <button type="button" key={month.monthKey} aria-pressed={monthKey === month.monthKey}
              onClick={() => setMonthKey(month.monthKey)}>
              {month.buttonLabel.replace('저번 달', '지난 달')}
            </button>
          ))}
        </div>
      </header>

      {loading ? (
        <div className="mt-5 flex min-h-[420px] items-center justify-center rounded-[26px] border border-white/[0.06] bg-[#07111f]">
          <div className="text-center"><div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-cyan-200/20 border-t-cyan-200" /><p className="mt-4 text-sm font-black text-white/50">방송 데이터를 정리하고 있습니다.</p></div>
        </div>
      ) : error ? (
        <div className="mt-5 rounded-[26px] border border-rose-300/15 bg-rose-300/[0.06] px-5 py-12 text-center text-sm font-black text-rose-100">{error}</div>
      ) : (
        <>
          <div className={styles.ranking}>
            <BroadcastDataRanking previous={monthKey !== payload?.availableMonths?.[0]?.monthKey} rankings={payload?.rankings} mode={rankingMode} onModeChange={setRankingMode} selectedMemberId={selectedMemberId} onSelectMember={selectMember} />
          </div>
          <div className={categoryStyles.panel}><BroadcastCategoryDistribution key={`${monthKey}:${selectedMemberId}`} member={selectedMember} payload={categoryPayload} loading={categoryLoading} /></div>
          <div className={metrics.calendar}>
            <BroadcastDataCalendar
              monthKey={monthKey}
              member={selectedMember}
              verifying={verifying}
              replayPayload={replayPayload}
              replayLoading={replayLoading}
            />
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 px-2 text-[11px] font-bold text-white/30">
            <span>방송 데이터는 주기적으로 자동 갱신됩니다.</span>
            <span>{payload?.stale ? '이전 캐시 표시 중' : `마지막 갱신 ${payload?.cachedAt ? new Date(payload.cachedAt).toLocaleString('ko-KR') : '-'}`}</span>
          </div>
        </>
      )}
    </div>
  );
}
