import { getCurrentUser } from "@/lib/auth";
import { Trip, getTrips } from "@/services/trips";
import { createContext, useContext, useEffect, useState } from "react";

export type UserPrefs = {
  clockFormat?: "12hr" | "24hr";
  tempUnit?: "C" | "F";
  dateFormat?: "DD/MM/YYYY" | "MM/DD/YYYY";
  mapsApp?: "apple" | "google"; // iPhone only; unset until first asked
};

type User = {
  $id: string;
  name: string;
  email: string;
  labels: string[];
  prefs: UserPrefs;
} | null;

type AuthContextType = {
  user: User;
  loading: boolean;
  setUser: (user: User) => void;
  /** Every trip belonging to the signed-in user, newest created first. */
  trips: Trip[];
  /**
   * Re-fetch trips, keeping the current one selected. Pass { reset: true } to
   * go back to the default: the trip you're on, or the soonest upcoming.
   */
  refreshTrips: (options?: { reset?: boolean }) => Promise<void>;
  currentTrip: Trip | null;
  setCurrentTrip: (trip: Trip | null) => void;
};

const toDateOnly = (iso: string) => iso.split("T")[0];

const pickCurrentTrip = (trips: Trip[]): Trip | null => {
  const today = toDateOnly(new Date().toISOString());
  const active =
    trips.find(
      (t) => toDateOnly(t.startDate) <= today && toDateOnly(t.endDate) >= today,
    ) ?? null;
  if (active) return active;
  return (
    trips
      .filter((t) => toDateOnly(t.startDate) > today)
      .sort(
        (a, b) =>
          new Date(a.startDate).getTime() - new Date(b.startDate).getTime(),
      )[0] ?? null
  );
};

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  setUser: () => {},
  trips: [],
  refreshTrips: async () => {},
  currentTrip: null,
  setCurrentTrip: () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [currentTrip, setCurrentTrip] = useState<Trip | null>(null);
  // Which user the trips above were loaded for (null = not loaded yet)
  const [tripsLoadedFor, setTripsLoadedFor] = useState<string | null>(null);

  const userId = user?.$id ?? null;

  // Worked out on every render rather than stored, so there's never a moment
  // where a user is signed in but the app thinks their trips are ready
  const loading =
    checkingSession || (userId !== null && tripsLoadedFor !== userId);

  // On launch: is someone already signed in?
  useEffect(() => {
    getCurrentUser()
      .then((u) => setUser(u as User))
      .catch((e) => {
        console.warn("Session check failed:", e);
        setUser(null);
      })
      .finally(() => setCheckingSession(false));
  }, []);

  // Whenever the signed-in user changes (launch, login, sign-up, logout):
  // clear the last user's trips, then load the new user's
  useEffect(() => {
    setTrips([]);
    setCurrentTrip(null);
    setTripsLoadedFor(null);
    if (!userId) return;

    // Ignore the response if the user changes again before it arrives
    let cancelled = false;
    getTrips(userId)
      .then((latest) => {
        if (cancelled) return;
        setTrips(latest);
        setCurrentTrip(pickCurrentTrip(latest));
      })
      .catch((e) => console.warn("Could not load trips:", e))
      .finally(() => {
        if (!cancelled) setTripsLoadedFor(userId);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const refreshTrips = async ({ reset = false } = {}) => {
    if (!userId) return;
    const latest = await getTrips(userId);
    setTrips(latest);
    // Keep the chosen trip if it still exists, otherwise use the default
    setCurrentTrip((prev) => {
      const kept = reset ? undefined : latest.find((t) => t.$id === prev?.$id);
      return kept ?? pickCurrentTrip(latest);
    });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        setUser,
        trips,
        refreshTrips,
        currentTrip,
        setCurrentTrip,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
