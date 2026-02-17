import { Schema, model, models } from 'mongoose';

const sellerSettingsSchema = new Schema(
  {
    sellerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    minStrengthLabel: { type: String, enum: ['strong', 'good', 'weak'], default: 'good' },
    autoAcceptStrong: { type: Boolean, default: true },
    autoRejectWeak: { type: Boolean, default: false }
  },
  { timestamps: true }
);

export const SellerSettings = models.SellerSettings || model('SellerSettings', sellerSettingsSchema);
