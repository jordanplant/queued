import { Linking, Platform } from "react-native";

export type MapsApp = "apple" | "google";

// Only iPhone has a choice; Android always uses Google Maps.
export const hasMapsChoice = Platform.OS === "ios";

// Opens a maps search, e.g. "Liberty Square Market, Magic Kingdom".
// These are web links: iOS opens the Google Maps app if it's installed
// (Safari otherwise), and maps.apple.com always opens Apple Maps.
export const openInMaps = (query: string, app: MapsApp) => {
  const q = encodeURIComponent(query);
  const url =
    app === "apple" && hasMapsChoice
      ? `https://maps.apple.com/?q=${q}`
      : `https://www.google.com/maps/search/?api=1&query=${q}`;
  Linking.openURL(url).catch((e) => console.warn("Could not open maps", e));
};
