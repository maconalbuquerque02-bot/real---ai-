import { Response } from 'express';
import { BuyerProfile } from '../models/BuyerProfile';
import { Interest } from '../models/Interest';
import { Match } from '../models/Match';
import { Property } from '../models/Property';
import { SellerSettings } from '../models/SellerSettings';
import { User } from '../models/User';
import { AuthRequest } from '../types';
import { sellerSettingsSchema } from '../validators/schemas';

const rank = { weak: 1, good: 2, strong: 3 } as const;

async function getOrCreateSellerSettings(sellerId: string) {
  const existing = await SellerSettings.findOne({ sellerId });
  if (existing) return existing;
  return SellerSettings.create({ sellerId });
}

export async function getSellerInterests(req: AuthRequest, res: Response) {
  const settings = await getOrCreateSellerSettings(req.user!.id);
  const properties = await Property.find({ sellerId: req.user!.id }).select('_id title');
  const propertyMap = new Map(properties.map((p) => [p._id.toString(), p.title]));
  const interestItems = await Interest.find({
    propertyId: { $in: properties.map((p) => p._id) },
    status: 'open'
  });

  const results: Array<{
    interestId: string;
    propertyTitle: string;
    buyerName: string;
    intent: 'living' | 'investment' | 'relocation';
    timeline: '0-3 months' | '3-6 months' | '6-12+ months';
    strengthLabel: 'strong' | 'good' | 'weak';
  }> = [];

  for (const interest of interestItems) {
    const [buyer, profile] = await Promise.all([
      User.findById(interest.buyerId).select('name'),
      BuyerProfile.findOne({ userId: interest.buyerId }).select('intent timeline strengthLabel')
    ]);
    if (!buyer || !profile) continue;
    if (rank[profile.strengthLabel as keyof typeof rank] < rank[settings.minStrengthLabel as keyof typeof rank]) continue;

    results.push({
      interestId: interest._id.toString(),
      propertyTitle: propertyMap.get(interest.propertyId.toString()) || 'Property',
      buyerName: buyer.name,
      intent: profile.intent,
      timeline: profile.timeline,
      strengthLabel: profile.strengthLabel
    });
  }

  return res.json({ interests: results });
}

export async function getSellerSettings(req: AuthRequest, res: Response) {
  const settings = await getOrCreateSellerSettings(req.user!.id);
  return res.json({ settings });
}

export async function saveSellerSettings(req: AuthRequest, res: Response) {
  const parsed = sellerSettingsSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: 'Invalid settings payload', errors: parsed.error.flatten() });
  }

  const settings = await SellerSettings.findOneAndUpdate(
    { sellerId: req.user!.id },
    parsed.data,
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  return res.json({ settings });
}

export async function acceptInterest(req: AuthRequest, res: Response) {
  const interest = await Interest.findById(req.params.interestId);
  if (!interest) return res.status(404).json({ message: 'Interest not found' });

  const property = await Property.findById(interest.propertyId);
  if (!property || property.sellerId.toString() !== req.user!.id) return res.status(403).json({ message: 'Forbidden' });

  const profile = await BuyerProfile.findOne({ userId: interest.buyerId });
  const settings = await getOrCreateSellerSettings(req.user!.id);

  if (!profile) return res.status(400).json({ message: 'Buyer profile missing' });
  if (rank[profile.strengthLabel as keyof typeof rank] < rank[settings.minStrengthLabel as keyof typeof rank]) {
    return res.status(400).json({ message: 'Buyer below minimum strength setting' });
  }

  interest.status = 'accepted';
  await interest.save();

  const match = await Match.findOneAndUpdate(
    { buyerId: interest.buyerId, propertyId: interest.propertyId },
    { buyerId: interest.buyerId, propertyId: interest.propertyId, sellerId: req.user!.id, status: 'open' },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  return res.json({ match });
}

export async function rejectInterest(req: AuthRequest, res: Response) {
  const interest = await Interest.findById(req.params.interestId);
  if (!interest) return res.status(404).json({ message: 'Interest not found' });

  const property = await Property.findById(interest.propertyId);
  if (!property || property.sellerId.toString() !== req.user!.id) return res.status(403).json({ message: 'Forbidden' });

  interest.status = 'rejected';
  await interest.save();

  await Match.findOneAndUpdate(
    { buyerId: interest.buyerId, propertyId: interest.propertyId },
    { status: 'rejected', sellerId: req.user!.id },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  return res.json({ ok: true });
}

export async function applyAutomaticDecision(interestId: string) {
  const interest = await Interest.findById(interestId);
  if (!interest || interest.status !== 'open') return;

  const property = await Property.findById(interest.propertyId);
  if (!property) return;

  const [profile, settings] = await Promise.all([
    BuyerProfile.findOne({ userId: interest.buyerId }),
    getOrCreateSellerSettings(property.sellerId.toString())
  ]);
  if (!profile || !settings) return;

  if (profile.strengthLabel === 'strong' && settings.autoAcceptStrong) {
    interest.status = 'accepted';
    await interest.save();
    await Match.findOneAndUpdate(
      { buyerId: interest.buyerId, propertyId: interest.propertyId },
      { buyerId: interest.buyerId, propertyId: interest.propertyId, sellerId: property.sellerId, status: 'open' },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  } else if (profile.strengthLabel === 'weak' && settings.autoRejectWeak) {
    interest.status = 'rejected';
    await interest.save();
  }
}
