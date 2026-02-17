import { Schema, model, models } from 'mongoose';

const swipeSchema = new Schema(
  {
    buyerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    propertyId: { type: Schema.Types.ObjectId, ref: 'Property', required: true },
    direction: { type: String, enum: ['left', 'right'], required: true }
  },
  { timestamps: true }
);

swipeSchema.index({ buyerId: 1, propertyId: 1 }, { unique: true });

export const Swipe = models.Swipe || model('Swipe', swipeSchema);
