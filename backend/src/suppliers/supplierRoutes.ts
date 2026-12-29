import { Router } from 'express';
import { hotelsFor } from './mockData';
export const supplierRoutes = Router();
const attempts = new Map<string, number>();
for (const s of ['A', 'B'] as const) {
  supplierRoutes.get(`/supplier${s}/hotels`, (req, res) => {
    const { city = 'Goa', behavior, requestId = 'manual' } = req.query as Record<string, string>;
    const send = () => res.json(hotelsFor(city, s));
    if (behavior === 'empty') return res.json([]);
    if (behavior === 'error') return res.status(500).json({ message: 'Supplier error' });
    if (behavior === 'flaky') {
      const key = `${s}:${requestId}`;
      const n = (attempts.get(key) ?? 0) + 1;
      attempts.set(key, n);
      if (n < 3) return res.status(500).json({ message: `Transient failure ${n}` });
      attempts.delete(key);
    }
    const ms = behavior === 'timeout' ? 15000 : behavior === 'delay' ? 1800 : s === 'A' ? 600 : 900;
    const timer = setTimeout(send, ms);
    res.on('close', () => clearTimeout(timer));
  });
}
