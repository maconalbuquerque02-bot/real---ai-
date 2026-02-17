import { Router } from 'express';
import { getBuyerFeed, upsertBuyerProfile } from '../controllers/buyerController';
import { requireRole } from '../middleware/auth';

export const buyerRoutes = Router();

buyerRoutes.post('/profile', requireRole('buyer'), upsertBuyerProfile);
buyerRoutes.get('/feed', requireRole('buyer'), getBuyerFeed);
