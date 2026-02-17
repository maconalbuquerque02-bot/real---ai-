import { Router } from 'express';
import { createProperty, getMine } from '../controllers/propertyController';
import { requireRole } from '../middleware/auth';

export const propertyRoutes = Router();

propertyRoutes.post('/', requireRole('seller'), createProperty);
propertyRoutes.get('/mine', requireRole('seller'), getMine);
