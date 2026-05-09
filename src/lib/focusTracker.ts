
import { useEffect, useState } from 'react';

const STORAGE_KEY = 'zguide_total_focus_seconds';

export const getStoredFocusSeconds = (userId: string): number => {
  const stored = localStorage.getItem(`${STORAGE_KEY}_${userId}`);
  return stored ? parseInt(stored, 10) : 0;
};

export const saveFocusSeconds = (userId: string, seconds: number) => {
  localStorage.setItem(`${STORAGE_KEY}_${userId}`, seconds.toString());
};

export const useFocusTracker = (userId: string | undefined) => {
  const [totalSeconds, setTotalSeconds] = useState(0);
  const [sessionSeconds, setSessionSeconds] = useState(0);

  useEffect(() => {
    if (!userId) return;

    const initialSeconds = getStoredFocusSeconds(userId);
    setTotalSeconds(initialSeconds);

    const interval = setInterval(() => {
      setSessionSeconds(prev => {
        const next = prev + 1;
        // Save every 10 seconds to reduce writes
        if (next % 10 === 0) {
          saveFocusSeconds(userId, initialSeconds + next);
          setTotalSeconds(initialSeconds + next);
        }
        return next;
      });
    }, 1000);

    return () => {
      clearInterval(interval);
      // Final save on unmount
      const currentInitial = getStoredFocusSeconds(userId);
      setSessionSeconds(prev => {
        saveFocusSeconds(userId, currentInitial + prev);
        return prev;
      });
    };
  }, [userId]);

  const totalHours = (totalSeconds + sessionSeconds) / 3600;

  return {
    totalSeconds: totalSeconds + sessionSeconds,
    sessionSeconds,
    totalHours: totalHours.toFixed(2),
    formattedTotal: formatTime(totalSeconds + sessionSeconds),
    formattedSession: formatTime(sessionSeconds)
  };
};

function formatTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${h}h ${m}m ${s}s`;
}
