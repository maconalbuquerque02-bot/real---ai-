import { Schema, model, models } from 'mongoose';

const behaviourEventSchema = new Schema(
  {
    buyerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    matchId: { type: Schema.Types.ObjectId, ref: 'Match', required: true },
    type: { type: String, enum: ['first_reply', 'message', 'view_confirmed', 'dropoff'], required: true },
    metadata: { type: Schema.Types.Mixed, default: {} }
  },
  { timestamps: true }
);

export const BehaviourEvent = models.BehaviourEvent || model('BehaviourEvent', behaviourEventSchema);
