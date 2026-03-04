import { useRef, useState, useEffect, useCallback } from "react";
import * as Haptics from "expo-haptics";

/** Countdown timer para descanso entre séries. Vibra quando termina. */
export function useRestTimer() {
  const [remaining, setRemaining] = useState(0);
  const [isActive, setIsActive] = useState(false);
  const endTimeRef = useRef(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clear = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const start = useCallback((durationSeconds: number) => {
    clear();
    endTimeRef.current = Date.now() + durationSeconds * 1000;
    setRemaining(durationSeconds);
    setIsActive(true);

    intervalRef.current = setInterval(() => {
      const left = Math.max(0, Math.ceil((endTimeRef.current - Date.now()) / 1000));
      setRemaining(left);
      if (left <= 0) {
        clear();
        setIsActive(false);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    }, 250);
  }, [clear]);

  const cancel = useCallback(() => {
    clear();
    setIsActive(false);
    setRemaining(0);
  }, [clear]);

  useEffect(() => () => clear(), [clear]);

  return { remaining, isActive, start, cancel };
}
