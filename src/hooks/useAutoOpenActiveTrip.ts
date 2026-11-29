import useTripsStore from "@/store/tripsStore";
import { getActiveTrips } from "@/utils/trips";
import { useRoute, useRouter } from "vue-router";

// Once per app session, so going back from the trip to the list doesn't bounce
// straight back into the trip.
let hasRun = false;

/** Test-only: lets the auto-open run again. */
export const resetAutoOpenActiveTrip = () => {
  hasRun = false;
};

/**
 * The first time the trips list is shown after the app starts, opens the trip
 * that is happening now. Does nothing if zero or several trips are happening.
 *
 * `tripsLoaded` is the trips list request. When trips are already saved from a
 * previous session it isn't waited on, so the trip opens straight away.
 */
export default function useAutoOpenActiveTrip() {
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
    if (hasRun) return;
    hasRun = true;

    if (tripsStore.trips.length > 0) {
      openIfSingleActiveTrip();
      return;
    }

    // Nothing saved yet (e.g. first login on this device): wait for the request
    try {
      await tripsLoaded;
    } catch {
      return;
    }

    // Don't navigate away if the user has already moved on
    if (route.name === "trips") openIfSingleActiveTrip();
  };

  return { run };
}
