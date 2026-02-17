import { Response } from 'express';
import { Interest } from '../models/Interest';
import { Property } from '../models/Property';
import { Swipe } from '../models/Swipe';
import { AuthRequest } from '../types';
import { applyAutomaticDecision } from './sellerController';
import { swipeSchema } from '../validators/schemas';

export async function swipeProperty(req: AuthRequest, res: Response) {
  const parsed = swipeSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: 'Invalid swipe payload', errors: parsed.error.flatten() });
  }

  const { propertyId, direction } = parsed.data;
  const property = await Property.findById(propertyId).select('_id');
  if (!property) return res.status(404).json({ message: 'Property not found' });

  const swipe = await Swipe.findOneAndUpdate(
    { buyerId: req.user!.id, propertyId },
    { direction },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  if (direction === 'right') {
    const interest = await Interest.findOneAndUpdate(
      { buyerId: req.user!.id, propertyId },
      { status: 'open' },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    await applyAutomaticDecision(interest._id.toString());
  }

  return res.json({ swipe });
}
