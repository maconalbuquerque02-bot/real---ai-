import { Router } from 'express';
import { swipeProperty } from '../controllers/swipeController';
import { requireRole } from '../middleware/auth';

export const swipeRoutes = Router();

swipeRoutes.post('/', requireRole('buyer'), swipeProperty);
