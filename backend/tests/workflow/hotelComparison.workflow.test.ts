import { TestWorkflowEnvironment } from '@temporalio/testing';
import { Worker } from '@temporalio/worker';
import { Context } from '@temporalio/activity';
import { randomUUID } from 'crypto';
import { compareHotelRatesWorkflow } from '../../src/temporal/workflows';

let env: TestWorkflowEnvironment;
beforeAll(async () => { env = await TestWorkflowEnvironment.createTimeSkipping(); });
afterAll(async () => { await env?.teardown(); });

type Act = () => Promise<{ hotelId: string; name: string; price: number }[]>;
const ok = (price: number): Act => async () => [{ hotelId: 'h', name: 'H', price }];
const empty: Act = async () => [];
const fail: Act = async () => { throw new Error('boom'); };
const flaky: Act = async () => {
  if (Context.current().info.attempt < 3) throw new Error('transient');
  return ok(1)();
};
let started = 0;
let cancelled = 0;
const slow: Act = async () => {
  started++;
  const beat = setInterval(() => Context.current().heartbeat(), 200);
  try { return await Context.current().cancelled; }
  catch (e) { cancelled++; throw e; }
  finally { clearInterval(beat); }
};
beforeEach(() => { started = 0; cancelled = 0; });

async function withWorker<T>(a: Act, b: Act, fn: (start: () => ReturnType<typeof begin>) => Promise<T>) {
  const taskQueue = randomUUID();
  const worker = await Worker.create({
    connection: env.nativeConnection, taskQueue,
    workflowsPath: require.resolve('../../src/temporal/workflows'),
    activities: { fetchSupplierA: a, fetchSupplierB: b },
  });
  return worker.runUntil(fn(() => begin(taskQueue)));
}
const begin = (taskQueue: string) => env.client.workflow.start(compareHotelRatesWorkflow, {
  taskQueue, workflowId: randomUUID(), args: [{ city: 'Goa', checkIn: '2027-01-01', checkOut: '2027-01-03' }],
});
const run = (a: Act, b: Act) => withWorker(a, b, async start => (await start()).result());

test.each([
  ['1 A cheaper', ok(1), ok(2), 'Supplier A'],
  ['2 B cheaper', ok(2), ok(1), 'Supplier B'],
  ['3 tie picks A', ok(1), ok(1), 'Supplier A'],
  ['4 A fails', fail, ok(2), 'Supplier B'],
  ['6 one empty', empty, ok(2), 'Supplier B'],
  ['9 A succeeds on attempt 3', flaky, ok(2), 'Supplier A'],
])('%s', async (_n, a, b, supplier) => {
  expect(await run(a, b)).toMatchObject({ status: 'FOUND', hotel: { supplier } });
});
test('5 both fail', async () => {
  await expect(run(fail, fail)).rejects.toMatchObject({ cause: { type: 'AllSuppliersFailed' } });
});
test('7 both empty', async () => {
  expect(await run(empty, empty)).toEqual({ status: 'NOT_FOUND', message: 'No hotels found' });
});
test('8 slow supplier is cancelled', async () => {
  expect(await run(slow, ok(5))).toMatchObject({ hotel: { supplier: 'Supplier B' } });
  expect(cancelled).toBe(1);
});
test('10 user cancels mid-way', async () => {
  await withWorker(slow, slow, async start => {
    const handle = await start();
    while (started < 2) await new Promise(r => setTimeout(r, 50));
    await handle.cancel();
    await expect(handle.result()).rejects.toMatchObject({ cause: { name: 'CancelledFailure' } });
  });
  expect(cancelled).toBe(2);
});
