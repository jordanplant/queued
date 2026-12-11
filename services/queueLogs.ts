import { databases } from "@/lib/appwrite";
import { ID, Query } from "react-native-appwrite";

const DATABASE_ID = process.env.EXPO_PUBLIC_APPWRITE_DATABASE_ID!;
const COLLECTION_ID = "queue_logs";

export type QueueLog = {
  $id: string;
  userId: string;
  tripId: string | null;
  parkId: string;
  rideId: string;
  rideName: string;
  postedWaitAtStart: number | null;
  postedWaitAtEnd: number | null;
  startedAt: string; // ISO datetime
  endedAt: string | null; // null = timer still running
};

export type StartQueueInput = {
  userId: string;
  tripId?: string | null;
  parkId: string;
  rideId: string;
  rideName: string;
  postedWaitAtStart: number | null;
};

/**
 * Returns the user's running timer (endedAt is null), or null if none.
 * There should only ever be one — the UI prevents starting a second.
 */
export async function getActiveQueue(
  userId: string,
): Promise<QueueLog | null> {
  const res = await databases.listDocuments(DATABASE_ID, COLLECTION_ID, [
    Query.equal("userId", userId),
    Query.isNull("endedAt"),
    Query.orderDesc("startedAt"),
    Query.limit(1),
  ]);
  return (res.documents[0] as unknown as QueueLog) ?? null;
}

/** Creates a running timer. startedAt is set here, at the moment of tapping. */
export async function startQueue(input: StartQueueInput): Promise<QueueLog> {
  const res = await databases.createDocument(
    DATABASE_ID,
    COLLECTION_ID,
    ID.unique(),
    {
      userId: input.userId,
      tripId: input.tripId ?? null,
      parkId: input.parkId,
      rideId: input.rideId,
      rideName: input.rideName,
      postedWaitAtStart: input.postedWaitAtStart,
      postedWaitAtEnd: null,
      startedAt: new Date().toISOString(),
      endedAt: null,
    },
  );
  return res as unknown as QueueLog;
}

/** Stops the timer ("Boarded"). Records the posted wait at that moment too. */
export async function finishQueue(
  id: string,
  postedWaitAtEnd: number | null,
): Promise<QueueLog> {
  const res = await databases.updateDocument(DATABASE_ID, COLLECTION_ID, id, {
    endedAt: new Date().toISOString(),
    postedWaitAtEnd,
  });
  return res as unknown as QueueLog;
}

/** Abandons a timer (left the queue, started by mistake). Deletes it so it never pollutes stats. */
export async function cancelQueue(id: string): Promise<void> {
  await databases.deleteDocument(DATABASE_ID, COLLECTION_ID, id);
}

/** Completed queue logs, newest first. */
export async function getQueueLogs(userId: string): Promise<QueueLog[]> {
  const res = await databases.listDocuments(DATABASE_ID, COLLECTION_ID, [
    Query.equal("userId", userId),
    Query.isNotNull("endedAt"),
    Query.orderDesc("startedAt"),
  ]);
  return res.documents as unknown as QueueLog[];
}

/** Whole minutes between start and end (or now, if still running). */
export function getElapsedMinutes(log: QueueLog, now: Date = new Date()): number {
  const end = log.endedAt ? new Date(log.endedAt) : now;
  return Math.floor((end.getTime() - new Date(log.startedAt).getTime()) / 60000);
}
