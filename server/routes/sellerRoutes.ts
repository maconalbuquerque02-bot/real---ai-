import { Router } from 'express';
import {
  acceptInterest,
  getSellerInterests,
  getSellerSettings,
  rejectInterest,
  saveSellerSettings
} from '../controllers/sellerController';
import { requireRole } from '../middleware/auth';

export const sellerRoutes = Router();

sellerRoutes.get('/interests', requireRole('seller'), getSellerInterests);
sellerRoutes.get('/settings', requireRole('seller'), getSellerSettings);
sellerRoutes.post('/settings', requireRole('seller'), saveSellerSettings);
sellerRoutes.post('/match/:interestId/accept', requireRole('seller'), acceptInterest);
sellerRoutes.post('/match/:interestId/reject', requireRole('seller'), rejectInterest);
