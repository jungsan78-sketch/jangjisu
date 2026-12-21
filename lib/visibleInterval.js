export function startVisibleInterval(callback, delay) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return () => {};

  // Callers load once before registering. A short tab switch must not reset the deadline.
  let due = Date.now() + delay;
  let timer;
  let stopped = false;
  let running = false;

  function schedule() {
    window.clearTimeout(timer);
    if (stopped || document.hidden || running) return;
    timer = window.setTimeout(run, Math.max(0, due - Date.now()));
  }

  async function run() {
    if (stopped || document.hidden || running) return;
    running = true;
    try {
      await callback();
    } catch {
      // Retry on the next normal interval.
    } finally {
      running = false;
      due = Date.now() + delay;
      schedule();
    }
  }

  schedule();
  document.addEventListener('visibilitychange', schedule);
  return () => {
    stopped = true;
    window.clearTimeout(timer);
    document.removeEventListener('visibilitychange', schedule);
  };
}
