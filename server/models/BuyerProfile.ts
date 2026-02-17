import { Schema, model, models } from 'mongoose';

const buyerProfileSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    budgetMin: { type: Number, required: true },
    budgetMax: { type: Number, required: true },
    financingType: { type: String, enum: ['cash', 'mortgage', 'preApproved'], required: true },
    intent: { type: String, enum: ['living', 'investment', 'relocation'], required: true },
    timeline: { type: String, enum: ['0-3 months', '3-6 months', '6-12+ months'], required: true },
    requiredAmenities: [{ type: String }],
    incomeRange: { type: String, required: true },
    strengthLabel: { type: String, enum: ['strong', 'good', 'weak'], default: 'weak' },
    qualificationScore: { type: Number, default: 0 },
    behaviourScore: { type: Number, default: 50 }
  },
  { timestamps: true }
);

export const BuyerProfile = models.BuyerProfile || model('BuyerProfile', buyerProfileSchema);
