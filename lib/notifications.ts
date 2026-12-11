import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

// One fixed ID for the queue nudge. Scheduling with the same ID replaces
// the previous one, so there's never more than one queued up.
const QUEUE_NUDGE_ID = "queue-nudge";

// Notifications are for when the app is in the background or locked.
// If the app is open when one fires, the pill already handles it,
// so don't also show a banner on top.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: false,
    shouldShowList: false,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

const isSupported = Platform.OS !== "web";

/** Ask for permission if we haven't yet. Returns whether we're allowed. */
async function ensurePermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

/** Book the "Still queuing?" notification for a moment in the future. */
export async function scheduleQueueNudge(
  at: number,
  rideName: string,
  startedAt: string,
): Promise<void> {
  if (!isSupported) return;
  await cancelQueueNudge();
  if (at <= Date.now()) return;
  if (!(await ensurePermission())) return;

  const joinedMinutesAgo = Math.round(
    (at - new Date(startedAt).getTime()) / 60_000,
  );

  await Notifications.scheduleNotificationAsync({
    identifier: QUEUE_NUDGE_ID,
    content: {
      title: `Still queuing for ${rideName}?`,
      body: `You joined ${joinedMinutesAgo} min ago.`,
      sound: true,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: new Date(at),
    },
  });
}

/** Remove any booked queue notification (boarded, left, discarded). */
export async function cancelQueueNudge(): Promise<void> {
  if (!isSupported) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(QUEUE_NUDGE_ID);
  } catch {
    // Nothing was scheduled: fine.
  }
}
