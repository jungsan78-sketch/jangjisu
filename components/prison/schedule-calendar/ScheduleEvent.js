import styles from './Calendar.module.css';

export default function ScheduleEvent({ segment, index }) {
  const off = segment.title.includes('휴방');
  return (
    <div className={styles.event} data-tone={off ? 'off' : index % 5}>
      {off && (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
          <path d="M21 15A10 10 0 0 1 9 3a10 10 0 1 0 12 12Z" />
        </svg>
      )}
      {segment.time && <strong>{segment.time} </strong>}
      {segment.title}
    </div>
  );
}
