import { Schema, model, models } from 'mongoose';

const propertySchema = new Schema(
  {
    sellerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true },
    description: { type: String, required: true },
    price: { type: Number, required: true },
    financingAccepted: [{ type: String, enum: ['cash', 'mortgage', 'preApproved'], required: true }],
    intentSupported: [{ type: String, enum: ['living', 'investment', 'relocation'], required: true }],
    amenities: [{ type: String }],
    location: { type: String, required: true },
    images: [{ type: String }],
    bedrooms: { type: Number, default: 2 },
    bathrooms: { type: Number, default: 2 },
    squareFeet: { type: Number, default: 900 }
  },
  { timestamps: true }
);

export const Property = models.Property || model('Property', propertySchema);
