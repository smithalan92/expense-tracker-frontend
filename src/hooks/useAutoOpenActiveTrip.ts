import useAppStore from "@/store/appStore";
import useTripsStore from "@/store/tripsStore";
import { getActiveTrips } from "@/utils/trips";
import { useRoute, useRouter } from "vue-router";

// Once per login within an app session, so going back from the trip to the list
// doesn't bounce straight back into the trip. Keyed by auth token so logging in
// again (e.g. after the session expired) counts as opening the app.
let ranForToken: string | null = null;
let hasRunThisSession = false;

/** Test-only: lets the auto-open run again, as if the app had just started. */
export const resetAutoOpenActiveTrip = () => {
  ranForToken = null;
  hasRunThisSession = false;
};

/**
 * The first time the trips list is shown after the app starts or the user logs
 * in, opens the trip that is happening now. Does nothing if zero or several
 * trips are happening.
 *
 * `tripsLoaded` is the trips list request. On the first run after the app
 * starts, trips saved from the previous session are used without waiting on it,
 * so the trip opens straight away. After a later login the trips in memory may
 * belong to whoever was logged in before (logout clears storage, not memory),
 * so it waits for the request.
 */
export default function useAutoOpenActiveTrip() {
  const appStore = useAppStore();
  const tripsStore = useTripsStore();
  const route = useRoute();
  const router = useRouter();

  const openIfSingleActiveTrip = () => {
    const activeTrips = getActiveTrips(tripsStore.trips);
    if (activeTrips.length !== 1) return;

    // Pushed rather than replaced, so the trip's back button returns to the list
    router.push({ name: "tripData", params: { tripId: activeTrips[0]!.id } });
  };

  const run = async (tripsLoaded: Promise<unknown>) => {
    const token = appStore.authToken;
    if (!token || ranForToken === token) return;
    ranForToken = token;

    const isAppStart = !hasRunThisSession;
    hasRunThisSession = true;

    if (isAppStart && tripsStore.trips.length > 0) {
      openIfSingleActiveTrip();
      return;
    }

    try {
      await tripsLoaded;
    } catch {
      return;
    }

    // Don't navigate away if the user has moved on or been logged out meanwhile
    if (route.name === "trips" && appStore.authToken === token) openIfSingleActiveTrip();
  };

  return { run };
}
