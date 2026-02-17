import { Response } from 'express';
import { Property } from '../models/Property';
import { AuthRequest } from '../types';
import { propertySchema } from '../validators/schemas';

export async function createProperty(req: AuthRequest, res: Response) {
  const parsed = propertySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: 'Invalid property payload', errors: parsed.error.flatten() });
  }

  const property = await Property.create({ ...parsed.data, sellerId: req.user!.id });
  return res.status(201).json({ property });
}

export async function getMine(req: AuthRequest, res: Response) {
  const properties = await Property.find({ sellerId: req.user!.id })
    .sort({ createdAt: -1 })
    .select('title description price financingAccepted intentSupported amenities location images bedrooms bathrooms squareFeet');

  return res.json({ properties });
}
