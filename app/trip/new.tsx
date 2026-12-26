import Colors from "@/constants/Colors";
import { PARKS } from "@/constants/parks";
import { useAuth } from "@/context/AuthContext";
import { createTrip } from "@/services/trips";
import DateTimePicker from "@react-native-community/datetimepicker";
import { router, useLocalSearchParams } from "expo-router";
import { useColorScheme } from "nativewind";
import { useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

const NIGHTS_PRESETS = [7, 10, 14];

const addNights = (date: Date, nights: number) => {
  const result = new Date(date);
  result.setDate(result.getDate() + nights);
  return result;
};

export default function NewTrip() {
  const { user, refreshTrips } = useAuth();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);
  const [selectedParks, setSelectedParks] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const { colorScheme } = useColorScheme();
  const theme = colorScheme === "dark" ? Colors.dark : Colors.light;

  const formatDate = (date: Date) => {
    return date.toISOString().split("T")[0];
  };

  const goBack = () => {
    if (from === "profile") {
      router.replace("/(tabs)/profile");
    } else {
      router.replace("/");
    }
  };

  const togglePark = (parkId: string) => {
    setSelectedParks((prev) =>
      prev.includes(parkId)
        ? prev.filter((p) => p !== parkId)
        : [...prev, parkId],
    );
  };

  const handleCreate = async () => {
    if (!name || !startDate || !endDate) {
      setError("Please fill in all fields");
      return;
    }
    if (!user) return;

    setLoading(true);
    setError("");

    try {
      await createTrip({
        name,
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        parks: selectedParks,
        status: "upcoming",
        userId: user.$id,
      });
      // Reload the shared trip list and go back to the default trip, which is
      // the new one only if it's the soonest. This has its own catch because
      // the trip is already saved: showing an error here would invite a second
      // tap and a duplicate trip
      await refreshTrips({ reset: true }).catch((e) =>
        console.warn("Trip saved, but could not refresh trips:", e),
      );
      goBack();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const resorts = PARKS.reduce(
    (acc, park) => {
      if (!acc[park.resort]) acc[park.resort] = [];
      acc[park.resort].push(park);
      return acc;
    },
    {} as Record<string, (typeof PARKS)[number][]>,
  );

  return (
    <ScrollView className="flex-1 bg-background">
      <View className="px-6 pt-16 pb-8">
        <TouchableOpacity
          hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
          onPress={goBack}
          className="mb-6"
        >
          <Text className="text-accent text-sm">← Back</Text>
        </TouchableOpacity>

        <Text className="text-text text-2xl font-bold mb-2">New Trip</Text>
        <Text className="text-textSecondary text-sm mb-8">
          Plan your next adventure
        </Text>

        {error ? (
          <Text className="text-red-400 text-sm mb-4">{error}</Text>
        ) : null}

        <Text className="text-textSecondary text-xs mb-2 uppercase tracking-wider">
          Trip Name
        </Text>
        <TextInput
          className="bg-surface text-text rounded-xl px-4 py-4 mb-6"
          placeholder="e.g. Florida 2026"
          placeholderTextColor={theme.textSecondary}
          value={name}
          onChangeText={setName}
        />

        <Text className="text-textSecondary text-xs mb-2 uppercase tracking-wider">
          Start Date
        </Text>
        <TouchableOpacity
          className="bg-surface rounded-xl px-4 py-4 mb-2"
          onPress={() => setShowStartPicker(true)}
        >
          <Text className={startDate ? "text-text" : "text-textSecondary"}>
            {startDate ? formatDate(startDate) : "YYYY-MM-DD"}
          </Text>
        </TouchableOpacity>
        {showStartPicker && (
          <View className="bg-surface rounded-xl mb-6">
            <TouchableOpacity
              className="items-end px-4 pt-3"
              onPress={() => setShowStartPicker(false)}
            >
              <Text className="text-accent font-semibold">Done</Text>
            </TouchableOpacity>
            <DateTimePicker
              value={startDate ?? new Date()}
              mode="date"
              display="spinner"
              minimumDate={new Date()}
              onValueChange={(event, date) => {
                if (date) {
                  setStartDate(date);
                  if (endDate && endDate <= date) {
                    setEndDate(null);
                  }
                }
              }}
            />
          </View>
        )}

        <Text className="text-textSecondary text-xs mb-2 uppercase tracking-wider">
          End Date
        </Text>

        <View className="flex-row gap-2 mb-3">
          {NIGHTS_PRESETS.map((n) => (
            <TouchableOpacity
              key={n}
              disabled={!startDate}
              onPress={() => setEndDate(addNights(startDate!, n))}
              className="flex-1 rounded-xl py-3 items-center"
              style={{
                backgroundColor: theme.surface,
                borderWidth: 1,
                borderColor: theme.accent,
                opacity: startDate ? 1 : 0.4,
              }}
            >
              <Text className="text-text text-sm font-semibold">
                +{n} nights
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity
          className="bg-surface rounded-xl px-4 py-4 mb-2"
          onPress={() => setShowEndPicker(true)}
        >
          <Text className={endDate ? "text-text" : "text-textSecondary"}>
            {endDate ? formatDate(endDate) : "YYYY-MM-DD"}
          </Text>
        </TouchableOpacity>
        {showEndPicker && (
          <View className="bg-surface rounded-xl mb-6">
            <TouchableOpacity
              className="items-end px-4 pt-3"
              onPress={() => setShowEndPicker(false)}
            >
              <Text className="text-accent font-semibold">Done</Text>
            </TouchableOpacity>
            <DateTimePicker
              value={endDate ?? startDate ?? new Date()}
              mode="date"
              display="spinner"
              minimumDate={startDate ?? new Date()}
              onValueChange={(event, date) => {
                if (date) setEndDate(date);
              }}
            />
          </View>
        )}

        <Text className="text-textSecondary text-xs mb-4 uppercase tracking-wider">
          Parks
        </Text>

        {Object.entries(resorts).map(([resort, parks]) => (
          <View key={resort} className="mb-6">
            <Text className="text-textSecondary text-xs mb-3">{resort}</Text>
            {parks.map((park) => (
              <TouchableOpacity
                key={park.id}
                style={{
                  backgroundColor: selectedParks.includes(park.id)
                    ? theme.elevated
                    : theme.surface,
                }}
                className="flex-row items-center justify-between rounded-xl px-4 py-3 mb-2"
                onPress={() => togglePark(park.id)}
              >
                <View className="flex-row items-center gap-3">
                  <View
                    style={{ backgroundColor: park.color }}
                    className="w-3 h-3 rounded-full"
                  />
                  <Text className="text-text text-sm">{park.name}</Text>
                </View>
                {selectedParks.includes(park.id) && (
                  <Text
                    style={{ color: park.color }}
                    className="text-sm font-bold"
                  >
                    ✓
                  </Text>
                )}
              </TouchableOpacity>
            ))}
          </View>
        ))}

        <TouchableOpacity
          className="bg-accent rounded-xl py-4 items-center mt-4"
          onPress={handleCreate}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color={theme.background} />
          ) : (
            <Text className="text-background font-bold text-base">
              Create Trip
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}
