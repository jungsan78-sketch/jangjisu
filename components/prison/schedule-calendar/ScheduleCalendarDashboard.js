import styles from './Calendar.module.css';
import { useMemo, useState } from 'react';
import ScheduleMemberBar from './ScheduleMemberRail';
import ScheduleMonthGrid from './ScheduleMonthGrid';
import useScheduleCalendarData from './useScheduleCalendarData';
import { getRecentKstMonths } from '../../../lib/prisonScheduleCalendar';

export default function ScheduleCalendarDashboard() {
  const [selectedMonth] = useState(() => getRecentKstMonths(1)[0]);
  const [selected, setSelected] = useState('jangjisu');
  const { currentMonth, entries, events, loaded, failedCount } = useScheduleCalendarData(selected, selectedMonth);
  const selectedEntry = entries.find((entry) => entry.key === selected);
  const visibleEvents = useMemo(() => events.filter((event) => event.memberKey === selected), [events, selected]);

  function showToday() {
    const today = document.querySelector('[aria-current="date"]');
    today?.scrollIntoView({ block: 'center' });
    today?.focus({ preventScroll: true });
  }

  return (
    <div className={styles.dashboard}>
      <header className={styles.toolbar}>
        <div className={styles.month}>
          <h1 aria-label={currentMonth.monthLabel + ' 일정 캘린더'}>{currentMonth.monthLabel}</h1>
          <button type="button" disabled={!loaded} onClick={showToday}>오늘</button>
        </div>
        <ScheduleMemberBar entries={entries} selected={selected} onSelect={setSelected} />
      </header>
      <div className={styles.meta}>
        <span>{failedCount ? '일부 일정 확인 중' : '1시간마다 갱신'}</span>
        {selectedEntry?.sourceUrl && <a href={selectedEntry.sourceUrl} target="_blank" rel="noreferrer">원본 일정 ↗</a>}
      </div>
      {loaded ? (
        <ScheduleMonthGrid year={currentMonth.year} month={currentMonth.month} events={visibleEvents} />
      ) : <p className={styles.message} role="status">일정을 불러오는 중입니다.</p>}
    </div>
  );
}
