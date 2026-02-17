import { Schema, model, models } from 'mongoose';

const interestSchema = new Schema(
  {
    buyerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    propertyId: { type: Schema.Types.ObjectId, ref: 'Property', required: true },
    status: { type: String, enum: ['open', 'accepted', 'rejected'], default: 'open' }
  },
  { timestamps: true }
);

interestSchema.index({ buyerId: 1, propertyId: 1 }, { unique: true });

export const Interest = models.Interest || model('Interest', interestSchema);
