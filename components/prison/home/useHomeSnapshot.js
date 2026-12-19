import { useEffect, useState } from 'react';

// A tab-local first paint only. Never postpone or replace the normal network refresh.
export function useHomeSnapshot(name, value, minutes) {
  const key = 'sou:home:v1:' + name;
  const [saved, setSaved] = useState(null);
  useEffect(() => {
    try {
      if (value != null) {
        sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), value }));
        setSaved(null);
        return;
      }
      const entry = JSON.parse(sessionStorage.getItem(key));
      const age = Date.now() - entry?.at;
      if (entry && age >= 0 && age < minutes * 60000) setSaved({ key, value: entry.value });
      else sessionStorage.removeItem(key);
    } catch {
      // Storage may be disabled in private browsing.
    }
  }, [key, value, minutes]);
  return value ?? (saved?.key === key ? saved.value : null);
}
