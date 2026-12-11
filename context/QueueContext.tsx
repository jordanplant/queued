import { useAuth } from "@/context/AuthContext";
import { haptic } from "@/lib/haptics";
import { cancelQueueNudge, scheduleQueueNudge } from "@/lib/notifications";
import {
  QueueLog,
  cancelQueue,
  finishQueue,
  getActiveQueue,
  startQueue,
} from "@/services/queueLogs";
import { RideLive, fetchRideLive } from "@/services/waitTimes";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { AppState } from "react-native";

const MINUTE = 60_000;
const SNOOZE_MS = 10 * MINUTE; // "Still waiting" → ask again in 10 min
const STATUS_REFRESH_MS = 10 * MINUTE; // ride status check while app is open
const MIN_DISCARD_MS = 3 * 60 * MINUTE; // forgotten timers: at least 3 hours…

type RideStatus = RideLive["status"];

type JoinQueueInput = {
  parkId: string;
  rideId: string;
  rideName: string;
  postedWaitAtStart: number | null;
};

type QueueContextType = {
  activeQueue: QueueLog | null;
  rideStatus: RideStatus | null;
  /** When to ask "Still queuing?" (ms timestamp), or null if never. */
  nudgeAt: number | null;
  sheetOpen: boolean;
  openSheet: () => void;
  closeSheet: () => void;
  joinQueue: (input: JoinQueueInput) => Promise<void>;
  boardQueue: () => Promise<QueueLog | null>;
  leaveQueue: () => Promise<void>;
  snooze: () => void;
};

const QueueContext = createContext<QueueContextType>({
  activeQueue: null,
  rideStatus: null,
  nudgeAt: null,
  sheetOpen: false,
  openSheet: () => {},
  closeSheet: () => {},
  joinQueue: async () => {},
  boardQueue: async () => null,
  leaveQueue: async () => {},
  snooze: () => {},
});

/** First nudge: when the posted wait from joining has passed. */
const firstNudgeAt = (log: QueueLog): number | null =>
  log.postedWaitAtStart && log.postedWaitAtStart > 0
    ? new Date(log.startedAt).getTime() + log.postedWaitAtStart * MINUTE
    : null;

/** …or twice the posted wait, whichever is longer. */
const isStale = (log: QueueLog, now = Date.now()): boolean => {
  const elapsed = now - new Date(log.startedAt).getTime();
  const limit = Math.max(
    MIN_DISCARD_MS,
    (log.postedWaitAtStart ?? 0) * 2 * MINUTE,
  );
  return elapsed > limit;
};

export function QueueProvider({ children }: { children: React.ReactNode }) {
  const { user, currentTrip } = useAuth();
  const [activeQueue, setActiveQueue] = useState<QueueLog | null>(null);
  const [rideStatus, setRideStatus] = useState<RideStatus | null>(null);
  const [nudgeAt, setNudgeAt] = useState<number | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  // Refs mirror state for code that runs later (intervals, AppState
  // listeners, async callbacks) so it always reads the latest value,
  // not the value from when it was set up.
  const busyRef = useRef(false);
  const activeQueueRef = useRef<QueueLog | null>(null);
  const nudgeAtRef = useRef<number | null>(null);
  const rideStatusRef = useRef<RideStatus | null>(null);
  activeQueueRef.current = activeQueue;
  nudgeAtRef.current = nudgeAt;
  rideStatusRef.current = rideStatus;

  /** Set or clear the running timer, resetting nudge + status with it. */
  const applyQueue = (log: QueueLog | null) => {
    setActiveQueue(log);
    setNudgeAt(log ? firstNudgeAt(log) : null);
    setRideStatus(null);
    if (!log) setSheetOpen(false);
  };

  /** Fetch the ride's status. Buzz if it has just gone down. */
  const refreshStatus = async () => {
    const log = activeQueueRef.current;
    if (!log) return;
    try {
      const live = await fetchRideLive(log.rideId);
      if (!live || activeQueueRef.current?.$id !== log.$id) return;
      const wasOperating =
        rideStatusRef.current === null ||
        rideStatusRef.current === "OPERATING";
      if (wasOperating && live.status !== "OPERATING") haptic();
      setRideStatus(live.status);
    } catch (e) {
      console.warn("Could not refresh ride status", e);
    }
  };

  /** Discard a forgotten timer. Returns true if it did. */
  const discardIfStale = async (log: QueueLog): Promise<boolean> => {
    if (!isStale(log)) return false;
    try {
      await cancelQueue(log.$id);
    } catch (e) {
      console.warn("Could not discard stale queue", e);
    }
    applyQueue(null);
    return true;
  };

  /** Runs on launch and whenever the app comes back to the foreground. */
  const onAppReturn = async () => {
    const log = activeQueueRef.current;
    if (!log) return;
    if (await discardIfStale(log)) return;
    refreshStatus();
    const due = nudgeAtRef.current;
    if (due !== null && Date.now() >= due) setSheetOpen(true);
  };

  // Load the running timer when the user changes (login / app launch).
  useEffect(() => {
    if (!user) {
      applyQueue(null);
      return;
    }
    getActiveQueue(user.$id)
      .then(async (log) => {
        if (!log || (await discardIfStale(log))) {
          applyQueue(null);
          return;
        }
        applyQueue(log);
        activeQueueRef.current = log;
        nudgeAtRef.current = firstNudgeAt(log);
        onAppReturn();
      })
      .catch((e) => console.warn("Could not load active queue", e));
  }, [user?.$id]);

  // While a timer runs: check ride status every 10 min, and on app return.
  useEffect(() => {
    if (!activeQueue) return;
    const interval = setInterval(refreshStatus, STATUS_REFRESH_MS);
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") onAppReturn();
    });
    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, [activeQueue?.$id]);

  // Keep the lock-screen notification in step with nudgeAt. Whenever the
  // nudge time changes (join, Still waiting) it's rebooked; when the timer
  // ends (Boarded, Left queue, discarded) it's cancelled.
  useEffect(() => {
    if (activeQueue && nudgeAt !== null) {
      scheduleQueueNudge(nudgeAt, activeQueue.rideName, activeQueue.startedAt)
        .catch((e) => console.warn("Could not schedule queue nudge", e));
    } else {
      cancelQueueNudge();
    }
  }, [activeQueue?.$id, nudgeAt]);

  const joinQueue = async (input: JoinQueueInput) => {
    if (!user || activeQueue || busyRef.current) return;
    busyRef.current = true;
    try {
      // Server check: catches a timer started on another device
      const existing = await getActiveQueue(user.$id);
      if (existing) {
        applyQueue(existing);
        throw new Error(`You're already queuing for ${existing.rideName}.`);
      }
      const log = await startQueue({
        ...input,
        userId: user.$id,
        tripId: currentTrip?.$id ?? null,
      });
      applyQueue(log);
      activeQueueRef.current = log;
      refreshStatus();
    } finally {
      busyRef.current = false;
    }
  };

  const boardQueue = async () => {
    const log = activeQueue;
    if (!log || busyRef.current) return null;
    busyRef.current = true;
    try {
      // Saved for future stats; boarding never fails if this lookup does.
      let postedNow: number | null = null;
      try {
        postedNow = (await fetchRideLive(log.rideId))?.waitTime ?? null;
      } catch {}
      const finished = await finishQueue(log.$id, postedNow);
      setActiveQueue(null);
      setNudgeAt(null);
      setRideStatus(null);
      return finished;
    } finally {
      busyRef.current = false;
    }
  };

  const leaveQueue = async () => {
    if (!activeQueue || busyRef.current) return;
    busyRef.current = true;
    try {
      await cancelQueue(activeQueue.$id);
      applyQueue(null);
    } finally {
      busyRef.current = false;
    }
  };

  const snooze = () => {
    if (!activeQueue) return;
    setNudgeAt(Date.now() + SNOOZE_MS);
  };

  const openSheet = () => {
    setSheetOpen(true);
    refreshStatus();
  };

  return (
    <QueueContext.Provider
      value={{
        activeQueue,
        rideStatus,
        nudgeAt,
        sheetOpen,
        openSheet,
        closeSheet: () => setSheetOpen(false),
        joinQueue,
        boardQueue,
        leaveQueue,
        snooze,
      }}
    >
      {children}
    </QueueContext.Provider>
  );
}

export const useQueue = () => useContext(QueueContext);
