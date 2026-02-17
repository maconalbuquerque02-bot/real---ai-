import { Schema, model, models } from 'mongoose';

const messageSchema = new Schema(
  {
    senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    body: { type: String, required: true }
  },
  { timestamps: true }
);

const matchSchema = new Schema(
  {
    buyerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    sellerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    propertyId: { type: Schema.Types.ObjectId, ref: 'Property', required: true },
    status: { type: String, enum: ['open', 'closed', 'rejected'], default: 'open' },
    messages: [messageSchema]
  },
  { timestamps: true }
);

matchSchema.index({ buyerId: 1, propertyId: 1 }, { unique: true });

export const Match = models.Match || model('Match', matchSchema);
