import Colors from "@/constants/Colors";
import { PARKS } from "@/constants/parks";
import { useQueue } from "@/context/QueueContext";
import {
  QUEUE_OVER,
  formatElapsed,
  queueStatusColor,
  useQueueTimer,
} from "@/hooks/useQueueTimer";
import { haptic } from "@/lib/haptics";
import { QueueLog, getElapsedMinutes } from "@/services/queueLogs";
import { fetchLiveWaitTimes } from "@/services/waitTimes";
import { Ionicons } from "@expo/vector-icons";
import { useColorScheme } from "nativewind";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

type Props = {
  visible: boolean;
  onClose: () => void;
};

/**
 * Looks up the ride's posted wait right now, for postedWaitAtEnd.
 * Returns null on any failure: boarding must never fail just because
 * the wait times API is slow or down.
 */
async function fetchCurrentPostedWait(
  entityId: string | undefined,
  rideId: string,
): Promise<number | null> {
  if (!entityId) return null;
  try {
    const rides = await fetchLiveWaitTimes(entityId);
    return rides.find((r) => r.id === rideId)?.waitTime ?? null;
  } catch {
    return null;
  }
}

export default function QueueSheet({ visible, onClose }: Props) {
  const { activeQueue, boardQueue, leaveQueue } = useQueue();
  const { colorScheme } = useColorScheme();
  const theme = colorScheme === "dark" ? Colors.dark : Colors.light;

  const [finished, setFinished] = useState<QueueLog | null>(null);
  const [saving, setSaving] = useState(false);

  const { elapsedMs, progress } = useQueueTimer(
    activeQueue?.startedAt ?? null,
    activeQueue?.postedWaitAtStart ?? null,
  );

  // While running we show the live timer; after Boarded, the saved result.
  const log = finished ?? activeQueue;
  const park = log ? PARKS.find((p) => p.id === log.parkId) : undefined;
  const parkColor = park?.color ?? theme.accent;
  const statusColor = queueStatusColor(progress, parkColor);

  const handleClose = () => {
    setFinished(null);
    onClose();
  };

  const handleBoarded = async () => {
    if (!activeQueue || saving) return;
    setSaving(true);
    try {
      const postedNow = await fetchCurrentPostedWait(
        park?.entityId,
        activeQueue.rideId,
      );
      const done = await boardQueue(postedNow);
      if (done) {
        haptic();
        setFinished(done);
      }
    } catch (e) {
      Alert.alert(
        "Couldn't save",
        e instanceof Error ? e.message : "Check your connection and try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleLeave = () => {
    Alert.alert("Leave queue?", "This timer will be discarded and not saved.", [
      { text: "Keep timer", style: "cancel" },
      {
        text: "Leave queue",
        style: "destructive",
        onPress: async () => {
          try {
            await leaveQueue();
            handleClose();
          } catch (e) {
            Alert.alert(
              "Couldn't leave queue",
              e instanceof Error
                ? e.message
                : "Check your connection and try again.",
            );
          }
        },
      },
    ]);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <View className="flex-1 bg-background px-6 pt-12 pb-10">
        <View className="flex-row justify-between items-center mb-8">
          <Text className="text-text font-bold text-base">Queue timer</Text>
          <TouchableOpacity onPress={handleClose}>
            <Text className="text-textSecondary">Close</Text>
          </TouchableOpacity>
        </View>

        {!log ? null : finished ? (
          // --- After Boarded: summary ---
          <>
            <View className="flex-1 items-center justify-center">
              <Ionicons name="checkmark-circle" size={56} color={parkColor} />
              <Text className="text-text text-xl font-bold mt-4">
                Enjoy the ride!
              </Text>
              <Text className="text-textSecondary text-sm mt-1 text-center">
                {finished.rideName}
              </Text>
              <View className="flex-row gap-3 mt-8">
                <Stat
                  label="You waited"
                  value={`${getElapsedMinutes(finished)} min`}
                />
                <Stat
                  label="Posted at start"
                  value={
                    finished.postedWaitAtStart !== null
                      ? `${finished.postedWaitAtStart} min`
                      : "–"
                  }
                />
                <Stat
                  label="Posted now"
                  value={
                    finished.postedWaitAtEnd !== null
                      ? `${finished.postedWaitAtEnd} min`
                      : "–"
                  }
                />
              </View>
            </View>
            <TouchableOpacity
              onPress={handleClose}
              style={{ backgroundColor: theme.surface }}
              className="rounded-xl py-4 items-center"
            >
              <Text className="text-text font-semibold text-base">Done</Text>
            </TouchableOpacity>
          </>
        ) : (
          // --- Running: live timer ---
          <>
            <View className="flex-1">
              <View className="flex-row items-center gap-2 mb-2">
                <View
                  style={{ backgroundColor: parkColor }}
                  className="w-3 h-3 rounded-full"
                />
                <Text className="text-textSecondary text-xs">
                  {park?.name ?? ""}
                </Text>
              </View>
              <Text className="text-text text-2xl font-bold mb-12">
                {log.rideName}
              </Text>

              <Text
                style={{ color: statusColor, fontVariant: ["tabular-nums"] }}
                className="text-6xl font-bold text-center mb-6"
              >
                {formatElapsed(elapsedMs)}
              </Text>
              <View
                style={{ backgroundColor: theme.border }}
                className="h-2 rounded-full overflow-hidden"
              >
                <View
                  style={{
                    width: `${Math.min(progress, 1) * 100}%`,
                    backgroundColor: statusColor,
                  }}
                  className="h-2"
                />
              </View>
              <Text className="text-textSecondary text-sm text-center mt-3">
                {log.postedWaitAtStart !== null
                  ? `Posted ${log.postedWaitAtStart} min when you joined`
                  : "No posted wait when you joined"}
              </Text>
              {progress >= 1 && (
                <Text
                  style={{ color: QUEUE_OVER }}
                  className="text-sm text-center mt-1"
                >
                  Over the posted wait
                </Text>
              )}
            </View>

            <TouchableOpacity
              disabled={saving}
              onPress={handleBoarded}
              style={{
                backgroundColor: theme.accent,
                opacity: saving ? 0.6 : 1,
              }}
              className="rounded-xl py-4 items-center mb-3"
            >
              {saving ? (
                <ActivityIndicator color={theme.background} />
              ) : (
                <Text
                  style={{ color: theme.background }}
                  className="font-bold text-base"
                >
                  Boarded
                </Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              disabled={saving}
              onPress={handleLeave}
              className="py-3 items-center"
            >
              <Text style={{ color: QUEUE_OVER }} className="text-sm">
                Left queue
              </Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </Modal>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-1 bg-surface rounded-xl px-3 py-3 items-center">
      <Text className="text-text text-lg font-bold">{value}</Text>
      <Text className="text-textSecondary text-xs mt-1 text-center">
        {label}
      </Text>
    </View>
  );
}
