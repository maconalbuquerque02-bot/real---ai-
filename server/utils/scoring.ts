import { BuyerProfile } from '../models/BuyerProfile';
import { BehaviourEvent } from '../models/BehaviourEvent';

const incomeScoreMap: Record<string, number> = {
  '<50k': 20,
  '50k-80k': 40,
  '80k-150k': 65,
  '>150k': 85
};

const timelineScoreMap: Record<string, number> = {
  '0-3 months': 85,
  '3-6 months': 65,
  '6-12+ months': 45
};

export function computeQualificationScore(input: { incomeRange: string; timeline: string; financingType: string; budgetMax: number }) {
  const income = incomeScoreMap[input.incomeRange] ?? 35;
  const timeline = timelineScoreMap[input.timeline] ?? 50;
  const financing = input.financingType === 'cash' ? 85 : input.financingType === 'preApproved' ? 75 : 60;
  const budget = input.budgetMax >= 1000000 ? 90 : input.budgetMax >= 500000 ? 70 : 55;
  return Math.round((income * 0.35 + timeline * 0.25 + financing * 0.25 + budget * 0.15) * 10) / 10;
}

export async function computeBehaviourScore(buyerId: string) {
  const events = await BehaviourEvent.find({ buyerId }).sort({ createdAt: 1 });
  if (!events.length) return 50;

  let score = 50;
  const firstReply = events.find((e) => e.type === 'first_reply');
  if (firstReply?.metadata?.hoursToReply != null) {
    const hrs = Number(firstReply.metadata.hoursToReply);
    score += hrs <= 3 ? 20 : hrs <= 24 ? 10 : hrs <= 72 ? 0 : -12;
  }

  const messages = events.filter((e) => e.type === 'message').length;
  const views = events.filter((e) => e.type === 'view_confirmed').length;
  const dropoffs = events.filter((e) => e.type === 'dropoff').length;

  score += Math.min(messages * 3, 18);
  score += views * 10;
  score -= dropoffs * 15;

  return Math.max(0, Math.min(100, score));
}

export function deriveStrengthLabel(qualificationScore: number, behaviourScore: number): 'strong' | 'good' | 'weak' {
  const combined = qualificationScore * 0.6 + behaviourScore * 0.4;
  if (combined >= 75) return 'strong';
  if (combined >= 50) return 'good';
  return 'weak';
}

export async function refreshBuyerStrength(buyerId: string) {
  const profile = await BuyerProfile.findOne({ userId: buyerId });
  if (!profile) return;
  profile.behaviourScore = await computeBehaviourScore(buyerId);
  profile.strengthLabel = deriveStrengthLabel(profile.qualificationScore, profile.behaviourScore);
  await profile.save();
}
