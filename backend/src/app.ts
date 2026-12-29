import express from 'express';
import { supplierRoutes } from './suppliers/supplierRoutes';
import { searchRoutes } from './routes/searchRoutes';
export const app = express();
app.use((req, res, next) => {
  res.set({ 'Access-Control-Allow-Origin': 'http://localhost:5173', 'Access-Control-Allow-Headers': 'Content-Type' });
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});
app.use(express.json());
app.use(supplierRoutes);
app.use('/api', searchRoutes);
