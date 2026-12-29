import { proxyActivities, CancellationScope, ActivityCancellationType, ApplicationFailure, workflowInfo } from '@temporalio/workflow';
import type * as activities from './activities';
import { compareRates } from '../logic/rateComparator';
import type { SearchInput, ComparisonResult, HotelRate } from '../types/hotel';

const { fetchSupplierA, fetchSupplierB } = proxyActivities<typeof activities>({
  startToCloseTimeout: '10s',
  heartbeatTimeout: '2s',
  cancellationType: ActivityCancellationType.TRY_CANCEL,
  retry: { maximumAttempts: 3, initialInterval: '500ms', backoffCoefficient: 2 },
});

async function attempt(call: () => Promise<HotelRate[]>) {
  try {
    // 5s budget per supplier, retries included
    return { ok: true, hotels: await CancellationScope.withTimeout(5000, call) };
  } catch (err) {
    // the whole workflow was cancelled: propagate, do not treat as a supplier failure
    if (CancellationScope.current().consideredCancelled) throw err;
    return { ok: false, hotels: [] as HotelRate[] };
  }
}

export async function compareHotelRatesWorkflow(input: SearchInput): Promise<ComparisonResult> {
  const { workflowId } = workflowInfo();
  const [a, b] = await Promise.all([
    attempt(() => fetchSupplierA(input, workflowId)),
    attempt(() => fetchSupplierB(input, workflowId)),
  ]);
  if (!a.ok && !b.ok) throw ApplicationFailure.nonRetryable('Both suppliers failed', 'AllSuppliersFailed');
  return compareRates(a.hotels, b.hotels);
}
