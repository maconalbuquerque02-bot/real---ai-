import { Response } from 'express';
import { BehaviourEvent } from '../models/BehaviourEvent';
import { Match } from '../models/Match';
import { Property } from '../models/Property';
import { AuthRequest } from '../types';
import { refreshBuyerStrength } from '../utils/scoring';
import { matchMessageSchema } from '../validators/schemas';

export async function getMatches(req: AuthRequest, res: Response) {
  const query = req.user!.role === 'buyer' ? { buyerId: req.user!.id } : { sellerId: req.user!.id };
  const matches = await Match.find(query).sort({ updatedAt: -1 });

  const enriched = await Promise.all(
    matches.map(async (match) => {
      const property = await Property.findById(match.propertyId).select('title');
      return {
        _id: match._id,
        propertyTitle: property?.title || 'Property',
        status: match.status,
        messages: match.messages
      };
    })
  );

  return res.json({ matches: enriched });
}

export async function postMessage(req: AuthRequest, res: Response) {
  const parsed = matchMessageSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: 'Invalid message payload', errors: parsed.error.flatten() });
  }

  const match = await Match.findById(req.params.id);
  if (!match) return res.status(404).json({ message: 'Match not found' });

  const isAllowed = [match.buyerId.toString(), match.sellerId.toString()].includes(req.user!.id);
  if (!isAllowed) return res.status(403).json({ message: 'Forbidden' });

  const existingMessages = match.messages.length;
  match.messages.push({ senderId: req.user!.id, body: parsed.data.body });
  await match.save();

  const buyerId = match.buyerId.toString();
  if (req.user!.id === buyerId) {
    const now = Date.now();
    const firstAt = new Date(match.createdAt).getTime();
    if (existingMessages === 0) {
      await BehaviourEvent.create({
        buyerId,
        matchId: match._id,
        type: 'first_reply',
        metadata: { hoursToReply: (now - firstAt) / 36e5 }
      });
    }

    await BehaviourEvent.create({
      buyerId,
      matchId: match._id,
      type: 'message',
      metadata: { length: parsed.data.body.length }
    });

    await refreshBuyerStrength(buyerId);
  }

  return res.json({ match });
}

export async function viewConfirmed(req: AuthRequest, res: Response) {
  const match = await Match.findById(req.params.id);
  if (!match) return res.status(404).json({ message: 'Match not found' });

  const buyerId = match.buyerId.toString();
  if (req.user!.id !== buyerId) return res.status(403).json({ message: 'Only buyer can confirm viewing' });

  await BehaviourEvent.create({ buyerId, matchId: match._id, type: 'view_confirmed', metadata: {} });
  await refreshBuyerStrength(buyerId);

  return res.json({ ok: true });
}

export async function runDropoffScan() {
  const matches = await Match.find({ status: 'open' });
  const cutoff = Date.now() - 72 * 60 * 60 * 1000;

  for (const match of matches) {
    const lastBuyerMessage = [...match.messages]
      .reverse()
      .find((m) => m.senderId.toString() === match.buyerId.toString());

    const lastAt = lastBuyerMessage ? new Date(lastBuyerMessage.createdAt).getTime() : new Date(match.createdAt).getTime();

    if (lastAt < cutoff) {
      const exists = await BehaviourEvent.findOne({
        buyerId: match.buyerId,
        matchId: match._id,
        type: 'dropoff'
      });

      if (!exists) {
        await BehaviourEvent.create({
          buyerId: match.buyerId,
          matchId: match._id,
          type: 'dropoff',
          metadata: { hoursSilent: (Date.now() - lastAt) / 36e5 }
        });

        await refreshBuyerStrength(match.buyerId.toString());
      }
    }
  }
}
