import styles from './Calendar.module.css';
import { useMemo } from 'react';
import { buildMonthCells } from '../../../lib/prisonScheduleCalendar';
import ScheduleEvent from './ScheduleEvent';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

export default function ScheduleMonthGrid({ year, month, events }) {
  const cells = useMemo(() => buildMonthCells(year, month), [year, month]);
  const grouped = useMemo(() => {
    const map = new Map();
    events.forEach((event) => {
      const list = map.get(event.day) || [];
      if (event.segments?.length) list.push(...event.segments);
      else list.push({ title: event.title });
      map.set(event.day, list);
    });
    return map;
  }, [events]);
  const kst = new Date(Date.now() + 9 * 3600000);
  const today = kst.getUTCFullYear() === year && kst.getUTCMonth() + 1 === month ? kst.getUTCDate() : null;

  return (
    <>
      {!grouped.size && <p className={styles.message} role="status">선택한 멤버의 이번 달 일정이 없습니다.</p>}
      <div className={styles.grid}>
        {WEEKDAYS.map((label, index) => (
          <div key={label} className={styles.weekday} data-week={index}>{label}</div>
        ))}
        {cells.map((day, index) => {
          if (!day) return <div key={'blank-' + index} className={styles.blank} />;
          const segments = grouped.get(day) || [];
          const weekday = index % 7;
          const active = day === today;
          return (
            <section key={day} className={styles.day} data-week={weekday} data-empty={!segments.length}
              aria-current={active ? 'date' : undefined} tabIndex={active ? -1 : undefined}>
              <h2>
                <span>{day}</span>
                <small>일 {WEEKDAYS[weekday]}요일</small>
                {active && <b>오늘</b>}
              </h2>
              {segments.map((segment, i) => <ScheduleEvent key={i} segment={segment} index={i} />)}
              {active && !segments.length && <p className={styles.noEvent}>등록된 일정이 없습니다.</p>}
            </section>
          );
        })}
      </div>
    </>
  );
}
