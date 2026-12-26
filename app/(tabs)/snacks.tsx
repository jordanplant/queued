import SwipeableRow from "@/components/SwipeableRow";
import Colors from "@/constants/Colors";
import { useAuth } from "@/context/AuthContext";
import { useMenus } from "@/hooks/useMenus";
import { useSnacks } from "@/hooks/useSnacks";
import { formatPrice } from "@/lib/utils";
import { SnackOption, itemKey } from "@/services/menus";
import { Snack } from "@/services/snacks";

import { Ionicons } from "@expo/vector-icons";
import { useColorScheme } from "nativewind";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

// Most results to show at once; more than this isn't useful on a phone
const MAX_RESULTS = 50;

export default function Snacks() {
  const { user, currentTrip } = useAuth();
  const { colorScheme } = useColorScheme();
  const theme = colorScheme === "dark" ? Colors.dark : Colors.light;
  const {
    snacks,
    loading,
    addSnack,
    markEaten,
    unmarkEaten,
    removeSnack,
    rateSnack,
    updateSnackDetails,
  } = useSnacks();

  // Menu data for the current trip's resorts (trip parks load first)
  const tripParkIds = currentTrip?.parks ?? [];
  const {
    snacks: menuSnacks,
    loading: menuLoading,
    loadingMore: menuLoadingMore,
    unavailableResorts,
    error: menuError,
  } = useMenus(tripParkIds);

  // Search
  const [searchTerm, setSearchTerm] = useState("");
  const [searchResults, setSearchResults] = useState<SnackOption[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const searchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Filter
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [selectedParks, setSelectedParks] = useState<string[]>([]);
  const [availableParks, setAvailableParks] = useState<string[]>([]);
  const [tripParkNames, setTripParkNames] = useState<string[]>([]);

  // Add / Edit modal
  const [snackModalVisible, setSnackModalVisible] = useState(false);
  const [editingSnack, setEditingSnack] = useState<Snack | null>(null);
  const [modalTitle, setModalTitle] = useState("");
  const [modalPrice, setModalPrice] = useState("");
  const [modalRestaurant, setModalRestaurant] = useState("");
  const [modalLocation, setModalLocation] = useState("");

  // Rating
  const [ratingSnackId, setRatingSnackId] = useState<string | null>(null);
  const [pendingRating, setPendingRating] = useState(0);

  // Load trip parks for filter suggestions
  useEffect(() => {
    if (!currentTrip?.parks?.length) return;
    setTripParkNames(currentTrip.parks);
  }, [currentTrip]);
  // Build available parks from snack list
  useEffect(() => {
    const parks = [
      ...new Set(
        snacks.map((s) => s.location).filter((p): p is string => !!p),
      ),
    ].sort();
    setAvailableParks(parks);
  }, [snacks]);

  // Search logic
  useEffect(() => {
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    if (searchTerm.length < 3) {
      setSearchResults([]);
      setDropdownOpen(false);
      return;
    }
    setSearchLoading(true);
    searchTimeout.current = setTimeout(() => {
      // Normalise the search the same way as item names, then match each word
      // separately: "mickey pretzel" finds "Mickey-shaped Pretzel"
      const words = itemKey(searchTerm).split(" ").filter(Boolean);
      const inTrip = (s: SnackOption) =>
        s.parkIds.some((id) => tripParkIds.includes(id));
      const matches = menuSnacks
        .filter((s) => words.every((w) => s.key.includes(w)))
        // Sold in the trip's parks first, then most widely sold
        .sort(
          (a, b) =>
            Number(inTrip(b)) - Number(inTrip(a)) ||
            b.places.length - a.places.length ||
            a.name.localeCompare(b.name),
        )
        .slice(0, MAX_RESULTS);
      setSearchResults(matches);
      setDropdownOpen(true);
      setSearchLoading(false);
    }, 200);
  }, [searchTerm, menuSnacks]);

  // ── Modal helpers ──────────────────────────────────────────
  const openAddModal = (prefillTitle = "") => {
    setEditingSnack(null);
    setModalTitle(prefillTitle);
    setModalPrice("");
    setModalRestaurant("");
    setModalLocation("");
    setSnackModalVisible(true);
  };

  const openEditModal = (snack: Snack) => {
    setEditingSnack(snack);
    setModalTitle(snack.item);
    setModalPrice(snack.price?.toString() ?? "");
    setModalRestaurant(snack.restaurant ?? "");
    setModalLocation(snack.location ?? "");
    setSnackModalVisible(true);
  };

  const closeSnackModal = () => {
    setSnackModalVisible(false);
    setEditingSnack(null);
  };

  const onModalSubmit = async () => {
    if (!modalTitle.trim()) return;
    if (editingSnack) {
      await updateSnackDetails(editingSnack.$id, {
        item: modalTitle.trim(),
        price: modalPrice ? parseFloat(modalPrice) : null,
        restaurant: modalRestaurant.trim() || null,
        location: modalLocation.trim() || null,
      });
    } else {
      await addSnack({
        menuItemId: null,
        item: modalTitle.trim(),
        restaurant: modalRestaurant.trim() || null,
        location: modalLocation.trim() || null,
        parkId: null,
        resortId: null,
        description: null,
        price: modalPrice ? parseFloat(modalPrice) : null,
        currency: null,
      });
    }
    closeSnackModal();
  };

  // ── Search actions ─────────────────────────────────────────
  const onSelectItem = (option: SnackOption) => {
    // A saved snack is the item wherever it's sold, so restaurant details are
    // only saved when there's just one place selling it
    const only = option.places.length === 1 ? option.places[0] : null;
    addSnack({
      menuItemId: only?.menuItemId ?? null,
      item: option.name,
      restaurant: only?.restaurant ?? null,
      location: only?.location ?? null,
      // Prefer a park from this trip, otherwise any park that sells it
      parkId:
        option.parkIds.find((id) => tripParkIds.includes(id)) ??
        option.parkIds[0] ??
        null,
      resortId: option.resortIds[0] ?? null,
      description: option.description,
      price: option.minPrice,
      currency: option.currency,
    });
    setSearchTerm("");
    setDropdownOpen(false);
  };

  // ── Rating ─────────────────────────────────────────────────
  const onMarkEaten = (id: string) => {
    setRatingSnackId(id);
    setPendingRating(0);
  };

  const onSubmitRating = () => {
    if (!ratingSnackId) return;
    markEaten(ratingSnackId, pendingRating > 0 ? pendingRating : null);
    setRatingSnackId(null);
    setPendingRating(0);
  };

  const onSkipRating = () => {
    if (!ratingSnackId) return;
    markEaten(ratingSnackId, null);
    setRatingSnackId(null);
    setPendingRating(0);
  };

  const onCancelRating = () => {
    setRatingSnackId(null);
    setPendingRating(0);
  };

  // ── Derived data ───────────────────────────────────────────
  const filteredSnacks =
    selectedParks.length > 0
      ? snacks.filter(
          (s) =>
            s.location &&
            selectedParks.includes(s.location),
        )
      : snacks;

  const sortedSnacks = [
    ...filteredSnacks.filter((s) => !s.completed),
    ...filteredSnacks.filter((s) => s.completed),
  ];

  // ── Render helpers ─────────────────────────────────────────
  // "$7.49", or "$6.99–7.49" when places charge different prices
  const priceLabel = (option: SnackOption) => {
    if (option.minPrice == null) return null;
    const min = formatPrice(option.minPrice, option.currency);
    if (option.maxPrice == null || option.maxPrice === option.minPrice) return min;
    return `${min}–${formatPrice(option.maxPrice, option.currency)}`;
  };

  const StarRating = () => (
    <View
      className="rounded-xl px-4 py-3 mb-2 flex-row items-center justify-between"
      style={{ backgroundColor: theme.elevated }}
    >
      <View className="flex-row items-center gap-3">
        <Ionicons name="checkmark-circle" size={22} color={theme.accent} />
        <View>
          <Text className="text-text text-xs font-medium mb-1">
            Rate this snack:
          </Text>
          <View className="flex-row gap-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <TouchableOpacity
                key={star}
                onPress={() => setPendingRating(star)}
              >
                <Ionicons
                  name={star <= pendingRating ? "star" : "star-outline"}
                  size={22}
                  color={star <= pendingRating ? "#FFD700" : theme.textMuted}
                />
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>
      <View className="items-center gap-1">
        <TouchableOpacity
          onPress={onSubmitRating}
          className="px-3 py-1 rounded-full border"
          style={{ borderColor: theme.accent }}
        >
          <Text
            style={{ color: theme.accent }}
            className="text-xs font-semibold"
          >
            Submit
          </Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={onSkipRating}>
          <Text className="text-textMuted text-xs">Skip</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={onCancelRating}>
          <Text className="text-textMuted text-xs">Cancel</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderSnack = ({ item }: { item: Snack }) => {
    if (ratingSnackId === item.$id) return <StarRating />;

    return (
      <SwipeableRow
        marginBottom={8}
        actions={[
          {
            icon: "create-outline",
            color: `${theme.accent}20`,
            textColor: theme.accent,
            onPress: () => openEditModal(item),
          },
          {
            icon: "trash-outline",
            color: "#FF4D4D20",
            textColor: "#FF4D4D",
            onPress: () => removeSnack(item.$id),
          },
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() =>
            item.completed ? unmarkEaten(item.$id) : onMarkEaten(item.$id)
          }
          className="rounded-xl px-4 py-3 mb-2 flex-row items-center gap-3"
          style={{ backgroundColor: theme.surface }}
        >
          <Ionicons
            name={item.completed ? "checkmark-circle" : "ellipse-outline"}
            size={22}
            color={item.completed ? theme.accent : theme.textMuted}
          />

          <View className="flex-1">
            <Text
              className="text-text text-sm font-medium"
              style={{ opacity: item.completed ? 0.5 : 1 }}
              numberOfLines={1}
            >
              {item.item}
            </Text>
            <Text
              className="text-textSecondary text-xs"
              style={{ opacity: item.completed ? 0.5 : 1 }}
              numberOfLines={1}
            >
              {[
                item.price != null
                  ? formatPrice(item.price, item.currency)
                  : null,
                item.restaurant,
                item.location,
              ]
                .filter(Boolean)
                .join(" · ")}
            </Text>
          </View>

          {item.completed && item.rating ? (
            <View className="flex-row gap-0.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <Ionicons
                  key={star}
                  name={star <= item.rating! ? "star" : "star-outline"}
                  size={12}
                  color={star <= item.rating! ? "#FFD700" : theme.textMuted}
                />
              ))}
            </View>
          ) : item.completed && !item.rating ? (
            <TouchableOpacity
              onPress={() => {
                setRatingSnackId(item.$id);
                setPendingRating(0);
              }}
            >
              <Text style={{ color: theme.accent }} className="text-xs">
                Rate
              </Text>
            </TouchableOpacity>
          ) : null}
        </TouchableOpacity>
      </SwipeableRow>
    );
  };

  return (
    <View className="flex-1 bg-background">
      {/* ── Header ── */}
      <View className="px-6 pt-16 pb-4">
        <View className="flex-row items-center justify-between mb-4">
          <Text className="text-text text-2xl font-bold">Snacks</Text>
          <TouchableOpacity
            onPress={() => openAddModal()}
            className="bg-surface rounded-full w-9 h-9 items-center justify-center"
          >
            <Ionicons name="add" size={20} color={theme.accent} />
          </TouchableOpacity>
        </View>

        {/* Search bar */}
        <View className="flex-row items-center bg-surface rounded-xl px-4 py-3 gap-2 mb-2">
          <Ionicons name="search" size={16} color={theme.textMuted} />
          <TextInput
            className="flex-1 text-text text-sm"
            placeholder={
              currentTrip ? "Search snacks..." : "Start a trip to search snacks"
            }
            placeholderTextColor={theme.textMuted}
            editable={!!currentTrip}
            value={searchTerm}
            onChangeText={setSearchTerm}
          />
          <View className="flex-row items-center gap-2">
            {searchTerm.length > 0 && (
              <TouchableOpacity
                onPress={() => {
                  setSearchTerm("");
                  setDropdownOpen(false);
                }}
              >
                <Ionicons
                  name="close-circle"
                  size={16}
                  color={theme.textMuted}
                />
              </TouchableOpacity>
            )}
            <TouchableOpacity onPress={() => setFilterModalVisible(true)}>
              <Ionicons
                name="options-outline"
                size={18}
                color={
                  selectedParks.length > 0 ? theme.accent : theme.textMuted
                }
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* Search dropdown */}
        {dropdownOpen && (
          <View
            className="rounded-xl overflow-hidden mb-2"
            style={{ backgroundColor: theme.elevated, maxHeight: 280 }}
          >
            {searchLoading || (menuLoading && searchResults.length === 0) ? (
              <View className="p-4 items-center">
                <ActivityIndicator size="small" color={theme.accent} />
              </View>
            ) : (
              <ScrollView keyboardShouldPersistTaps="handled">
                {menuError && (
                  <Text className="text-textMuted text-xs px-4 pt-3">
                    {menuError}
                  </Text>
                )}
                {menuLoadingMore && (
                  <Text className="text-textMuted text-xs px-4 pt-3">
                    Still loading hotels and other places…
                  </Text>
                )}
                {unavailableResorts.length > 0 && (
                  <Text className="text-textMuted text-xs px-4 pt-3">
                    Menus aren't available for some parks on this trip yet.
                  </Text>
                )}
                {searchResults.length > 0 ? (
                  searchResults.map((option) => (
                    <TouchableOpacity
                      key={option.key}
                      onPress={() => onSelectItem(option)}
                      className="px-4 py-3 border-b border-border"
                    >
                      <Text className="text-text text-sm" numberOfLines={1}>
                        {option.name}
                      </Text>
                      <Text className="text-textSecondary text-xs">
                        {[
                          option.places.length === 1
                            ? option.places[0].restaurant
                            : `${option.places.length} places`,
                          priceLabel(option),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </Text>
                    </TouchableOpacity>
                  ))
                ) : (
                  <TouchableOpacity
                    onPress={() => {
                      setDropdownOpen(false);
                      openAddModal(searchTerm);
                      setSearchTerm("");
                    }}
                    className="px-4 py-3 flex-row items-center gap-2"
                  >
                    <Ionicons
                      name="add-circle-outline"
                      size={16}
                      color={theme.accent}
                    />
                    <Text style={{ color: theme.accent }} className="text-sm">
                      Add "{searchTerm}" manually
                    </Text>
                  </TouchableOpacity>
                )}
              </ScrollView>
            )}
          </View>
        )}

        {/* Active filter pill */}
        {selectedParks.length > 0 && (
          <TouchableOpacity
            onPress={() => setSelectedParks([])}
            className="flex-row items-center gap-1 self-start bg-surface rounded-full px-3 py-1 mt-2"
          >
            <Text style={{ color: theme.accent }} className="text-xs">
              {selectedParks.length === 1
                ? selectedParks[0]
                : `${selectedParks.length} parks`}
            </Text>
            <Ionicons name="close" size={12} color={theme.accent} />
          </TouchableOpacity>
        )}
      </View>

      {/* ── List ── */}
      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={theme.accent} />
        </View>
      ) : (
        <FlatList
          data={sortedSnacks}
          keyExtractor={(item) => item.$id}
          renderItem={renderSnack}
          contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 32 }}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            sortedSnacks.length > 0 ? (
              <Text className="text-textMuted text-xs mb-3">
                {filteredSnacks.filter((s) => !s.completed).length} to try ·{" "}
                {filteredSnacks.filter((s) => s.completed).length} eaten
                {selectedParks.length > 0
                  ? ` · ${selectedParks.length === 1 ? selectedParks[0] : `${selectedParks.length} parks`}`
                  : ""}
              </Text>
            ) : null
          }
          ListEmptyComponent={
            <View className="items-center justify-center pt-16">
              <Ionicons
                name="fast-food-outline"
                size={40}
                color={theme.textMuted}
              />
              <Text className="text-textMuted text-sm mt-4 text-center">
                {selectedParks.length > 0
                  ? `No snacks saved for ${selectedParks.join(", ")}`
                  : "Search above to start building your snack list"}
              </Text>
            </View>
          }
        />
      )}

      {/* ── Add / Edit Modal ── */}
      <Modal
        visible={snackModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={closeSnackModal}
      >
        <View className="flex-1 bg-background px-6 pt-12 pb-8">
          <View className="flex-row justify-between items-center mb-8">
            <Text className="text-text font-bold text-base">
              {editingSnack ? "Edit Snack" : "Add Snack"}
            </Text>
            <TouchableOpacity onPress={closeSnackModal}>
              <Text className="text-textSecondary">Cancel</Text>
            </TouchableOpacity>
          </View>

          <Text className="text-textSecondary text-xs mb-2 uppercase tracking-wider">
            Name
          </Text>
          <TextInput
            className="bg-surface text-text rounded-xl px-4 py-4 mb-6"
            placeholder="e.g. Dole Whip"
            placeholderTextColor={theme.textMuted}
            value={modalTitle}
            onChangeText={setModalTitle}
          />

          <Text className="text-textSecondary text-xs mb-2 uppercase tracking-wider">
            Price
          </Text>
          <TextInput
            className="bg-surface text-text rounded-xl px-4 py-4 mb-6"
            placeholder="e.g. 5.99"
            placeholderTextColor={theme.textMuted}
            value={modalPrice}
            onChangeText={setModalPrice}
            keyboardType="decimal-pad"
          />

          <Text className="text-textSecondary text-xs mb-2 uppercase tracking-wider">
            Restaurant
          </Text>
          <TextInput
            className="bg-surface text-text rounded-xl px-4 py-4 mb-6"
            placeholder="e.g. Aloha Isle"
            placeholderTextColor={theme.textMuted}
            value={modalRestaurant}
            onChangeText={setModalRestaurant}
          />

          <Text className="text-textSecondary text-xs mb-2 uppercase tracking-wider">
            Park
          </Text>
          <TextInput
            className="bg-surface text-text rounded-xl px-4 py-4 mb-8"
            placeholder="e.g. Magic Kingdom"
            placeholderTextColor={theme.textMuted}
            value={modalLocation}
            onChangeText={setModalLocation}
          />

          <TouchableOpacity
            onPress={onModalSubmit}
            className="rounded-xl py-4 items-center"
            style={{ backgroundColor: theme.accent }}
          >
            <Text
              style={{ color: theme.background }}
              className="font-bold text-base"
            >
              {editingSnack ? "Update" : "Add Snack"}
            </Text>
          </TouchableOpacity>
        </View>
      </Modal>

      {/* ── Filter Modal ── */}
      <Modal
        visible={filterModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setFilterModalVisible(false)}
      >
        <ScrollView className="flex-1 bg-background">
          <View className="px-6 pt-12 pb-8">
            <View className="flex-row justify-between items-center mb-8">
              <Text className="text-text font-bold text-base">
                Filter by Park
              </Text>
              <TouchableOpacity onPress={() => setFilterModalVisible(false)}>
                <Text className="text-textSecondary">Close</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              onPress={() => setSelectedParks([])}
              className="flex-row items-center justify-between rounded-xl px-4 py-3 mb-2"
              style={{
                backgroundColor:
                  selectedParks.length === 0 ? theme.elevated : theme.surface,
              }}
            >
              <Text className="text-text text-sm">All Parks</Text>
              {selectedParks.length === 0 && (
                <Ionicons name="checkmark" size={16} color={theme.accent} />
              )}
            </TouchableOpacity>

            {tripParkNames.length > 0 && (
              <>
                <Text className="text-textMuted text-xs mt-4 mb-2">
                  Your Next Trip
                </Text>
                {tripParkNames.map((park) => (
                  <TouchableOpacity
                    key={park}
                    onPress={() =>
                      setSelectedParks((prev) =>
                        prev.includes(park)
                          ? prev.filter((p) => p !== park)
                          : [...prev, park],
                      )
                    }
                    className="flex-row items-center justify-between rounded-xl px-4 py-3 mb-2"
                    style={{
                      backgroundColor: selectedParks.includes(park)
                        ? theme.elevated
                        : theme.surface,
                    }}
                  >
                    <Text className="text-text text-sm">{park}</Text>
                    {selectedParks.includes(park) && (
                      <Ionicons
                        name="checkmark"
                        size={16}
                        color={theme.accent}
                      />
                    )}
                  </TouchableOpacity>
                ))}
              </>
            )}

            {availableParks.length > 0 && (
              <>
                <Text className="text-textMuted text-xs mt-4 mb-2">
                  In Your List
                </Text>
                {availableParks.map((park) => (
                  <TouchableOpacity
                    key={park}
                    onPress={() =>
                      setSelectedParks((prev) =>
                        prev.includes(park)
                          ? prev.filter((p) => p !== park)
                          : [...prev, park],
                      )
                    }
                    className="flex-row items-center justify-between rounded-xl px-4 py-3 mb-2"
                    style={{
                      backgroundColor: selectedParks.includes(park)
                        ? theme.elevated
                        : theme.surface,
                    }}
                  >
                    <Text className="text-text text-sm">{park}</Text>
                    {selectedParks.includes(park) && (
                      <Ionicons
                        name="checkmark"
                        size={16}
                        color={theme.accent}
                      />
                    )}
                  </TouchableOpacity>
                ))}
              </>
            )}
          </View>
        </ScrollView>
      </Modal>
    </View>
  );
}
