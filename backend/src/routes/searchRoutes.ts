import { Router } from 'express';
import { randomUUID } from 'crypto';
import { getClient } from '../temporal/client';
import { compareHotelRatesWorkflow } from '../temporal/workflows';
export const searchRoutes = Router();
const isDate = (d: unknown) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)) && new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) === d;

searchRoutes.post('/search-hotels', async (req, res) => {
  const { city, checkIn, checkOut, scenario } = req.body ?? {};
  if (typeof city !== 'string' || !city.trim() || !isDate(checkIn) || !isDate(checkOut) || checkOut <= checkIn)
    return res.status(400).json({ status: 'ERROR', message: 'Enter a city and a check-out date after check-in.' });
  try {
    const client = await getClient();
    const handle = await client.workflow.start(compareHotelRatesWorkflow, {
      workflowId: `hotel-search-${randomUUID()}`,
      taskQueue: 'hotel-search-queue',
      workflowExecutionTimeout: '30s',
      args: [{ city: city.trim(), checkIn, checkOut, scenario }],
    });
    const cancel = () => { if (!res.writableEnded) handle.cancel().catch(() => {}); };
    res.on('close', cancel);
    if (res.destroyed) cancel();
    const result = await handle.result();
    if (!res.destroyed) res.json(result);
  } catch (err) {
    console.error(err);
    if (!res.destroyed) res.status(502).json({ status: 'ERROR', message: 'We could not get rates from the suppliers. Please try again.' });
  }
});
