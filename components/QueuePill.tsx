import Colors from "@/constants/Colors";
import { PARKS } from "@/constants/parks";
import { useQueue } from "@/context/QueueContext";
import {
  QUEUE_OVER,
  QUEUE_WARNING,
  formatElapsed,
  queueStatusColor,
  useQueueTimer,
} from "@/hooks/useQueueTimer";
import { haptic } from "@/lib/haptics";
import { Ionicons } from "@expo/vector-icons";
import { useColorScheme } from "nativewind";
import { useEffect, useRef } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

type Props = {
  onPress?: () => void;
};

export default function QueuePill({ onPress }: Props) {
  const { activeQueue, rideStatus, nudgeAt } = useQueue();
  const { colorScheme } = useColorScheme();
  const theme = colorScheme === "dark" ? Colors.dark : Colors.light;

  // Hooks must run on every render, so these sit above the early return.
  const { elapsedMs, elapsedMinutes, progress, isDue } = useQueueTimer(
    activeQueue?.startedAt ?? null,
    activeQueue?.postedWaitAtStart ?? null,
    nudgeAt,
  );

  const isDown =
    !!activeQueue && rideStatus !== null && rideStatus !== "OPERATING";
  const needsAttention = isDown || isDue;

  // Buzz once when the pill first needs attention (not on every render).
  const wasDue = useRef(false);
  useEffect(() => {
    if (isDue && !wasDue.current) haptic();
    wasDue.current = isDue;
  }, [isDue]);

  // Gentle pulse on the icon while attention is needed.
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (needsAttention) {
      pulse.value = withRepeat(withTiming(0.35, { duration: 800 }), -1, true);
    } else {
      cancelAnimation(pulse);
      pulse.value = 1;
    }
  }, [needsAttention]);
  const pulseStyle = useAnimatedStyle(() => ({ opacity: pulse.value }));

  if (!activeQueue) return null;

  const park = PARKS.find((p) => p.id === activeQueue.parkId);
  const parkColor = park?.color ?? theme.accent;
  const posted = activeQueue.postedWaitAtStart;
  const joinedAgo = `You joined ${elapsedMinutes} min ago`;

  // Label, detail line and colour for each state. Down beats due.
  const state = isDown
    ? {
        label: rideStatus === "CLOSED" ? "RIDE CLOSED" : "RIDE DOWN",
        detail: joinedAgo,
        labelColor: QUEUE_WARNING,
        timeColor: QUEUE_WARNING,
      }
    : isDue
      ? {
          label: "STILL QUEUING?",
          detail: joinedAgo,
          labelColor: QUEUE_OVER,
          timeColor: QUEUE_OVER,
        }
      : {
          label: "IN QUEUE",
          detail: posted !== null ? `${posted} min wait when you joined` : "",
          labelColor: parkColor,
          timeColor: queueStatusColor(progress, theme.accent),
        };

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      style={{
        backgroundColor: theme.surface,
        borderColor: needsAttention ? state.labelColor : theme.border,
      }}
      className="mx-4 mb-2 rounded-2xl border overflow-hidden"
    >
      <View className="flex-row items-center px-4 py-4">
        <Animated.View style={[{ marginRight: 12 }, pulseStyle]}>
          <Ionicons
            name={isDown ? "warning" : "timer"}
            size={22}
            color={needsAttention ? state.labelColor : parkColor}
          />
        </Animated.View>
        <View className="flex-1 mr-3">
          <Text className="text-xs" numberOfLines={1}>
            <Text
              style={{ color: state.labelColor, letterSpacing: 0.8 }}
              className="font-bold"
            >
              {state.label}
            </Text>
            <Text className="text-textSecondary">
              {state.detail ? `  ·  ${state.detail}` : ""}
            </Text>
          </Text>
          <Text className="text-text text-base font-semibold" numberOfLines={1}>
            {activeQueue.rideName}
          </Text>
        </View>
        <Text
          style={{ color: state.timeColor, fontVariant: ["tabular-nums"] }}
          className="text-xl font-bold"
        >
          {formatElapsed(elapsedMs)}
        </Text>
      </View>
      <View style={{ backgroundColor: theme.border }} className="h-1">
        <View
          style={{
            width: `${Math.min(progress, 1) * 100}%`,
            backgroundColor: state.timeColor,
          }}
          className="h-1"
        />
      </View>
    </TouchableOpacity>
  );
}
