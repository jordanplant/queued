import { useAuth } from "@/context/AuthContext";
import {
    QueueLog,
    cancelQueue,
    finishQueue,
    getActiveQueue,
    startQueue,
} from "@/services/queueLogs";
import { createContext, useContext, useEffect, useState } from "react";

type JoinQueueInput = {
  parkId: string;
  rideId: string;
  rideName: string;
  postedWaitAtStart: number | null;
};

type QueueContextType = {
  activeQueue: QueueLog | null;
  joinQueue: (input: JoinQueueInput) => Promise<void>;
  boardQueue: (postedWaitAtEnd: number | null) => Promise<QueueLog | null>;
  leaveQueue: () => Promise<void>;
};

const QueueContext = createContext<QueueContextType>({
  activeQueue: null,
  joinQueue: async () => {},
  boardQueue: async () => null,
  leaveQueue: async () => {},
});

export function QueueProvider({ children }: { children: React.ReactNode }) {
  const { user, currentTrip } = useAuth();
  const [activeQueue, setActiveQueue] = useState<QueueLog | null>(null);

  useEffect(() => {
    if (!user) {
      setActiveQueue(null);
      return;
    }
    getActiveQueue(user.$id)
      .then(setActiveQueue)
      .catch((e) => console.warn("Could not load active queue", e));
  }, [user?.$id]);

  const joinQueue = async (input: JoinQueueInput) => {
    if (!user || activeQueue) return;
    const log = await startQueue({
      ...input,
      userId: user.$id,
      tripId: currentTrip?.$id ?? null,
    });
    setActiveQueue(log);
  };

  const boardQueue = async (postedWaitAtEnd: number | null) => {
    if (!activeQueue) return null;
    const finished = await finishQueue(activeQueue.$id, postedWaitAtEnd);
    setActiveQueue(null);
    return finished;
  };

  const leaveQueue = async () => {
    if (!activeQueue) return;
    await cancelQueue(activeQueue.$id);
    setActiveQueue(null);
  };

  return (
    <QueueContext.Provider
      value={{ activeQueue, joinQueue, boardQueue, leaveQueue }}
    >
      {children}
    </QueueContext.Provider>
  );
}

export const useQueue = () => useContext(QueueContext);
