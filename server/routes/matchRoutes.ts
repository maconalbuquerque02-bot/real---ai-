import { Router } from 'express';
import { getMatches, postMessage, viewConfirmed } from '../controllers/matchController';

export const matchRoutes = Router();

matchRoutes.get('/', getMatches);
matchRoutes.post('/:id/message', postMessage);
matchRoutes.post('/:id/view-confirmed', viewConfirmed);
