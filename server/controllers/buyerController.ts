import { Response } from 'express';
import { BuyerProfile } from '../models/BuyerProfile';
import { Property } from '../models/Property';
import { Swipe } from '../models/Swipe';
import { AuthRequest } from '../types';
import { computeQualificationScore, deriveStrengthLabel } from '../utils/scoring';
import { buyerProfileSchema } from '../validators/schemas';

export async function upsertBuyerProfile(req: AuthRequest, res: Response) {
  const buyerId = req.user!.id;
  const parsed = buyerProfileSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({ message: 'Invalid profile payload', errors: parsed.error.flatten() });
  }

  const qualificationScore = computeQualificationScore(parsed.data);
  const behaviourScore = 50;
  const strengthLabel = deriveStrengthLabel(qualificationScore, behaviourScore);

  const profile = await BuyerProfile.findOneAndUpdate(
    { userId: buyerId },
    { ...parsed.data, qualificationScore, behaviourScore, strengthLabel },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  return res.json({
    profile: {
      budgetMin: profile.budgetMin,
      budgetMax: profile.budgetMax,
      financingType: profile.financingType,
      intent: profile.intent,
      timeline: profile.timeline,
      requiredAmenities: profile.requiredAmenities,
      incomeRange: profile.incomeRange
    }
  });
}

export async function getBuyerFeed(req: AuthRequest, res: Response) {
  const buyerId = req.user!.id;
  const profile = await BuyerProfile.findOne({ userId: buyerId });
  if (!profile) return res.status(400).json({ message: 'Complete onboarding first' });

  const swiped = await Swipe.find({ buyerId }).select('propertyId');
  const swipedIds = swiped.map((s) => s.propertyId);

  const properties = await Property.find({
    _id: { $nin: swipedIds },
    price: { $gte: profile.budgetMin, $lte: profile.budgetMax },
    financingAccepted: profile.financingType,
    intentSupported: profile.intent,
    amenities: { $all: profile.requiredAmenities }
  })
    .sort({ createdAt: -1 })
    .select('title description price financingAccepted intentSupported amenities location images bedrooms bathrooms squareFeet');

  return res.json({ properties });
}
