import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import next from 'next';
import { connectDb } from './utils/db';
import { authRoutes } from './routes/authRoutes';
import { buyerRoutes } from './routes/buyerRoutes';
import { propertyRoutes } from './routes/propertyRoutes';
import { swipeRoutes } from './routes/swipeRoutes';
import { sellerRoutes } from './routes/sellerRoutes';
import { matchRoutes } from './routes/matchRoutes';
import { requireAuth } from './middleware/auth';
import { runDropoffScan } from './controllers/matchController';
import { errorHandler, notFoundHandler } from './middleware/error';

dotenv.config();

const dev = process.env.NODE_ENV !== 'production';
const port = Number(process.env.PORT || 3000);
const app = next({ dev });
const handle = app.getRequestHandler();

function validateRuntimeEnv() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI must be configured');
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET must be configured');
}

async function bootstrap() {
  validateRuntimeEnv();
  await connectDb();
  await app.prepare();

  const server = express();
  server.use(cors());
  server.use(express.json());

  server.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  server.use('/api/auth', authRoutes);
  server.use('/api', requireAuth);
  server.use('/api/buyer', buyerRoutes);
  server.use('/api/properties', propertyRoutes);
  server.use('/api/swipe', swipeRoutes);
  server.use('/api/seller', sellerRoutes);
  server.use('/api/matches', matchRoutes);
  server.use('/api/match', matchRoutes);

  server.use('/api/*', notFoundHandler);

  setInterval(() => {
    runDropoffScan().catch((error) => {
      console.error('Dropoff scan failed:', error);
    });
  }, 60 * 60 * 1000);

  server.all('*', (req, res) => handle(req, res));
  server.use(errorHandler);

  server.listen(port, () => {
    console.log(`Real.ai listening on http://localhost:${port}`);
  });
}

bootstrap().catch((error) => {
  console.error(error);
  process.exit(1);
});
