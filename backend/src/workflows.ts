import { ApplicationFailure, CancellationScope, proxyActivities } from "@temporalio/workflow";
import type * as activities from "./activities";
import { compareRates } from "./comparison";
import type { Hotel, Rate, SearchInput, Supplier } from "./types";

const { fetchHotels } = proxyActivities<typeof activities>({
  startToCloseTimeout: "10 seconds",
  heartbeatTimeout: "2 seconds",
  retry: { maximumAttempts: 3, initialInterval: "250 milliseconds", backoffCoefficient: 2 },
});

export async function searchHotels(input: SearchInput): Promise<Rate> {
  const root = CancellationScope.current();

  async function fetchWithinDeadline(supplier: Supplier): Promise<Hotel[] | null> {
    try {
      // One total deadline per supplier, including every retry.
      return await CancellationScope.withTimeout(5000, () => fetchHotels(supplier, input));
    } catch (error) {
      if (root.consideredCancelled) throw error; // A user cancellation is not a supplier failure.
      return null;
    }
  }

  const [a, b] = await Promise.all([fetchWithinDeadline("A"), fetchWithinDeadline("B")]);
  const result = compareRates(a, b);
  if ("error" in result) throw ApplicationFailure.nonRetryable(result.error, result.code);
  return result.rate;
}
