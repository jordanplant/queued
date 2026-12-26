import Colors from "@/constants/Colors";
import { PARKS } from "@/constants/parks";
import { useAuth } from "@/context/AuthContext";
import { updatePrefs } from "@/lib/auth";
import { MapsApp, hasMapsChoice, openInMaps } from "@/lib/maps";
import { formatPrice } from "@/lib/utils";
import { Ionicons } from "@expo/vector-icons";
import { SnackPlace } from "@/services/menus";
import { useColorScheme } from "nativewind";
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

type Props = {
  visible: boolean;
  onClose: () => void;
  name: string;
  description: string | null;
  places: SnackPlace[];
  tripParkIds: string[];
  loading?: boolean; // menus still loading, so places may be incomplete
  // Bottom button: "Mark as eaten", "Add to my snacks", "✓ Saved"...
  action: { label: string; onPress: () => void; disabled?: boolean } | null;
};

type Section = { key: string; title: string; color: string | null; places: SnackPlace[] };

// "Where to get it": every place selling a snack, grouped by park with the
// trip's parks first, then other parks, then hotels and everything else.
export default function SnackSheet({
  visible,
  onClose,
  name,
  description,
  places,
  tripParkIds,
  loading,
  action,
}: Props) {
  const { colorScheme } = useColorScheme();
  const theme = colorScheme === "dark" ? Colors.dark : Colors.light;
  const { user, setUser } = useAuth();

  const sections = buildSections(places, tripParkIds);

  // Opens the place in maps. On iPhone, asks which app the first time and
  // saves the choice to the user's prefs (changeable in Settings).
  const openPlace = (place: SnackPlace) => {
    const area = PARKS.find((p) => p.id === place.parkId)?.name ?? place.location;
    const query = [place.restaurant, area].filter(Boolean).join(", ");

    const saved = user?.prefs?.mapsApp;
    if (!hasMapsChoice || saved) {
      openInMaps(query, saved ?? "google");
      return;
    }

    const choose = async (app: MapsApp) => {
      openInMaps(query, app);
      if (!user) return;
      const prefs = { ...user.prefs, mapsApp: app };
      try {
        await updatePrefs(prefs);
        setUser({ ...user, prefs });
      } catch (e) {
        console.warn("Could not save maps choice", e); // asks again next time
      }
    };
    Alert.alert("Open locations in", "You can change this later in Settings.", [
      { text: "Apple Maps", onPress: () => choose("apple") },
      { text: "Google Maps", onPress: () => choose("google") },
      { text: "Cancel", style: "cancel" },
    ]);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View className="flex-1 bg-background px-6 pt-12 pb-10">
        <View className="flex-row justify-between items-center mb-6">
          <Text className="text-text font-bold text-base">Where to get it</Text>
          <TouchableOpacity onPress={onClose}>
            <Text className="text-textSecondary">Close</Text>
          </TouchableOpacity>
        </View>

        <Text className="text-text text-xl font-bold">{name}</Text>
        {description ? (
          <Text className="text-textSecondary text-sm mt-1">{description}</Text>
        ) : null}

        <ScrollView className="flex-1 mt-6" showsVerticalScrollIndicator={false}>
          {sections.length === 0 ? (
            loading ? (
              <ActivityIndicator color={theme.accent} />
            ) : (
              <Text className="text-textMuted text-sm">
                No places found for this snack in the menus for this trip.
              </Text>
            )
          ) : (
            sections.map((section) => (
              <View key={section.key} className="mb-6">
                <View className="flex-row items-center gap-2 mb-2">
                  {section.color && (
                    <View
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: section.color }}
                    />
                  )}
                  <Text className="text-textMuted text-xs font-semibold uppercase">
                    {section.title}
                  </Text>
                </View>
                {section.places.map((place) => (
                  <View
                    key={place.menuItemId}
                    className="rounded-xl px-4 py-3 mb-2 flex-row items-center gap-3"
                    style={{ backgroundColor: theme.surface }}
                  >
                    <View className="flex-1">
                      <Text className="text-text text-sm font-medium" numberOfLines={1}>
                        {place.restaurant}
                      </Text>
                      {place.location ? (
                        <Text className="text-textSecondary text-xs" numberOfLines={1}>
                          {place.location}
                        </Text>
                      ) : null}
                      {place.allergyFriendly.length > 0 && (
                        <Text className="text-textMuted text-xs mt-0.5" numberOfLines={1}>
                          Allergy-friendly: {place.allergyFriendly.join(", ")}
                        </Text>
                      )}
                    </View>
                    {place.price != null && (
                      <Text className="text-text text-sm">
                        {formatPrice(place.price, place.currency)}
                      </Text>
                    )}
                    <TouchableOpacity hitSlop={10} onPress={() => openPlace(place)}>
                      <Ionicons name="map-outline" size={18} color={theme.accent} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            ))
          )}
          {loading && sections.length > 0 && (
            <Text className="text-textMuted text-xs mb-4">
              Still loading hotels and other places…
            </Text>
          )}
        </ScrollView>

        {action && (
          <TouchableOpacity
            disabled={action.disabled}
            onPress={action.onPress}
            style={{
              backgroundColor: theme.accent,
              opacity: action.disabled ? 0.6 : 1,
            }}
            className="rounded-xl py-4 items-center mt-4"
          >
            <Text style={{ color: theme.background }} className="font-bold text-base">
              {action.label}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </Modal>
  );
}

function buildSections(places: SnackPlace[], tripParkIds: string[]): Section[] {
  const byPark = new Map<string, SnackPlace[]>();
  const other: SnackPlace[] = [];
  for (const place of places) {
    if (place.parkId) {
      byPark.set(place.parkId, [...(byPark.get(place.parkId) ?? []), place]);
    } else {
      other.push(place);
    }
  }

  // Trip parks in trip order, then any other parks in PARKS order
  const parkOrder = [
    ...tripParkIds,
    ...PARKS.map((p) => p.id).filter((id) => !tripParkIds.includes(id)),
  ];
  const byPrice = (a: SnackPlace, b: SnackPlace) =>
    (a.price ?? Infinity) - (b.price ?? Infinity) || a.restaurant.localeCompare(b.restaurant);

  const sections: Section[] = parkOrder
    .filter((id) => byPark.has(id))
    .map((id) => {
      const park = PARKS.find((p) => p.id === id);
      return {
        key: id,
        title: park?.name ?? id,
        color: park?.color ?? null,
        places: byPark.get(id)!.sort(byPrice),
      };
    });

  if (other.length) {
    sections.push({
      key: "other",
      title: "Hotels & other",
      color: null,
      places: other.sort(byPrice),
    });
  }
  return sections;
}
