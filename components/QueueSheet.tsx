import Colors from "@/constants/Colors";
import { PARKS } from "@/constants/parks";
import { useAuth } from "@/context/AuthContext";
import { useQueue } from "@/context/QueueContext";
import {
  QUEUE_OVER,
  QUEUE_WARNING,
  formatElapsed,
  queueStatusColor,
  useQueueTimer,
} from "@/hooks/useQueueTimer";
import { haptic } from "@/lib/haptics";
import { formatClockTime } from "@/lib/utils";
import { QueueLog, getElapsedMinutes } from "@/services/queueLogs";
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

export default function QueueSheet() {
  const { user } = useAuth();
  const {
    activeQueue,
    rideStatus,
    nudgeAt,
    sheetOpen,
    closeSheet,
    boardQueue,
    leaveQueue,
    snooze,
  } = useQueue();
  const { colorScheme } = useColorScheme();
  const theme = colorScheme === "dark" ? Colors.dark : Colors.light;

  const [finished, setFinished] = useState<QueueLog | null>(null);
  const [saving, setSaving] = useState(false);

  const { elapsedMs, elapsedMinutes, progress, isDue } = useQueueTimer(
    activeQueue?.startedAt ?? null,
    activeQueue?.postedWaitAtStart ?? null,
    nudgeAt,
  );

  // While running we show the live timer; after Boarded, the saved result.
  const log = finished ?? activeQueue;
  const park = log ? PARKS.find((p) => p.id === log.parkId) : undefined;
  const parkColor = park?.color ?? theme.accent;
  const posted = log?.postedWaitAtStart ?? null;

  const isDown = rideStatus !== null && rideStatus !== "OPERATING";
  const timeColor = isDown
    ? QUEUE_WARNING
    : queueStatusColor(progress, theme.accent);

  const joinedAt = (() => {
    if (!log) return "";
    const d = new Date(log.startedAt);
    return formatClockTime(
      d.getHours(),
      d.getMinutes(),
      user?.prefs?.clockFormat ?? "24hr",
    );
  })();

  const handleClose = () => {
    setFinished(null);
    closeSheet();
  };

  const handleBoarded = async () => {
    if (!activeQueue || saving) return;
    setSaving(true);
    try {
      const done = await boardQueue();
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

  const handleStillWaiting = () => {
    snooze();
    handleClose();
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

  // --- Copy for each running state. Down beats due. ---
  const heading = !log
    ? ""
    : isDown
      ? `${log.rideName} is ${rideStatus === "CLOSED" ? "closed" : "down"}`
      : isDue
        ? `Still in the queue for ${log.rideName}?`
        : log.rideName;

  const subheading = isDown
    ? `You joined ${elapsedMinutes} min ago. Your timer's still running.`
    : isDue && posted !== null
      ? `You joined ${elapsedMinutes} min ago, when the posted wait was ${posted} min.`
      : null;

  const footnote =
    posted === null
      ? `No posted wait when you joined at ${joinedAt}`
      : progress >= 1
        ? `You've passed the ${posted} min wait posted when you joined`
        : `${posted} min wait posted when you joined at ${joinedAt}`;

  return (
    <Modal
      visible={sheetOpen}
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
                  label="Posted wait when you joined"
                  value={
                    finished.postedWaitAtStart !== null
                      ? `${finished.postedWaitAtStart} min`
                      : "–"
                  }
                />
                <Stat
                  label="You waited"
                  value={`${getElapsedMinutes(finished)} min`}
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
          // --- Running: live timer (normal / still queuing? / ride down) ---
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
              <Text className="text-text text-2xl font-bold">{heading}</Text>
              {subheading && (
                <Text className="text-textSecondary text-sm mt-2">
                  {subheading}
                </Text>
              )}

              <Text
                style={{ color: timeColor, fontVariant: ["tabular-nums"] }}
                className="text-6xl font-bold text-center mt-12 mb-6"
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
                    backgroundColor: timeColor,
                  }}
                  className="h-2"
                />
              </View>
              <Text className="text-textSecondary text-sm text-center mt-3">
                {footnote}
              </Text>
            </View>

            {isDown ? (
              <>
                <PrimaryButton
                  label="Keep waiting"
                  onPress={handleClose}
                  disabled={saving}
                  theme={theme}
                />
                <SecondaryButton
                  label="Left queue"
                  onPress={handleLeave}
                  disabled={saving}
                />
              </>
            ) : (
              <>
                <PrimaryButton
                  label="Boarded"
                  onPress={handleBoarded}
                  disabled={saving}
                  loading={saving}
                  theme={theme}
                />
                {isDue && (
                  <TouchableOpacity
                    disabled={saving}
                    onPress={handleStillWaiting}
                    style={{ backgroundColor: theme.surface }}
                    className="rounded-xl py-4 items-center mb-3"
                  >
                    <Text className="text-text font-semibold text-base">
                      Still waiting
                    </Text>
                  </TouchableOpacity>
                )}
                <SecondaryButton
                  label="Left queue"
                  onPress={handleLeave}
                  disabled={saving}
                />
              </>
            )}
          </>
        )}
      </View>
    </Modal>
  );
}

function PrimaryButton({
  label,
  onPress,
  disabled,
  loading,
  theme,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  theme: typeof Colors.dark;
}) {
  return (
    <TouchableOpacity
      disabled={disabled}
      onPress={onPress}
      style={{ backgroundColor: theme.accent, opacity: disabled ? 0.6 : 1 }}
      className="rounded-xl py-4 items-center mb-3"
    >
      {loading ? (
        <ActivityIndicator color={theme.background} />
      ) : (
        <Text
          style={{ color: theme.background }}
          className="font-bold text-base"
        >
          {label}
        </Text>
      )}
    </TouchableOpacity>
  );
}

function SecondaryButton({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <TouchableOpacity
      disabled={disabled}
      onPress={onPress}
      className="py-3 items-center"
    >
      <Text style={{ color: QUEUE_OVER }} className="text-sm">
        {label}
      </Text>
    </TouchableOpacity>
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
