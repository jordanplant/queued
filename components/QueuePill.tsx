import Colors from "@/constants/Colors";
import { PARKS } from "@/constants/parks";
import { useQueue } from "@/context/QueueContext";
import {
  formatElapsed,
  queueStatusColor,
  useQueueTimer,
} from "@/hooks/useQueueTimer";
import { Ionicons } from "@expo/vector-icons";
import { useColorScheme } from "nativewind";
import { Text, TouchableOpacity, View } from "react-native";

type Props = {
  onPress?: () => void;
};

export default function QueuePill({ onPress }: Props) {
  const { activeQueue } = useQueue();
  const { colorScheme } = useColorScheme();
  const theme = colorScheme === "dark" ? Colors.dark : Colors.light;

  // Hooks must run on every render, so this sits above the early return.
  const { elapsedMs, progress } = useQueueTimer(
    activeQueue?.startedAt ?? null,
    activeQueue?.postedWaitAtStart ?? null,
  );

  if (!activeQueue) return null;

  const park = PARKS.find((p) => p.id === activeQueue.parkId);
  const parkColor = park?.color ?? theme.accent;
  const posted = activeQueue.postedWaitAtStart;
  const statusColor = queueStatusColor(progress, parkColor);

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      style={{ backgroundColor: theme.surface, borderColor: theme.border }}
      className="mx-4 mb-2 rounded-2xl border overflow-hidden"
    >
      <View className="flex-row items-center px-4 py-3">
        <Ionicons
          name="timer"
          size={18}
          color={parkColor}
          style={{ marginRight: 10 }}
        />
        <View className="flex-1 mr-3">
          <Text className="text-xs" numberOfLines={1}>
            <Text
              style={{ color: parkColor, letterSpacing: 0.8 }}
              className="font-bold"
            >
              IN QUEUE
            </Text>
            <Text className="text-textSecondary">
              {posted !== null ? `  ·  Posted ${posted} min` : ""}
            </Text>
          </Text>
          <Text className="text-text text-sm font-semibold" numberOfLines={1}>
            {activeQueue.rideName}
          </Text>
        </View>
        <Text
          style={{ color: statusColor, fontVariant: ["tabular-nums"] }}
          className="text-lg font-bold"
        >
          {formatElapsed(elapsedMs)}
        </Text>
      </View>
      <View style={{ backgroundColor: theme.border }} className="h-1">
        <View
          style={{
            width: `${Math.min(progress, 1) * 100}%`,
            backgroundColor: statusColor,
          }}
          className="h-1"
        />
      </View>
    </TouchableOpacity>
  );
}
