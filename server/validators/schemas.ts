import { z } from 'zod';

export const buyerProfileSchema = z.object({
  budgetMin: z.number().int().nonnegative(),
  budgetMax: z.number().int().positive(),
  financingType: z.enum(['cash', 'mortgage', 'preApproved']),
  intent: z.enum(['living', 'investment', 'relocation']),
  timeline: z.enum(['0-3 months', '3-6 months', '6-12+ months']),
  requiredAmenities: z.array(z.string().min(1)).default([]),
  incomeRange: z.enum(['<50k', '50k-80k', '80k-150k', '>150k'])
}).refine((data) => data.budgetMax >= data.budgetMin, {
  path: ['budgetMax'],
  message: 'budgetMax must be greater than or equal to budgetMin'
});

export const propertySchema = z.object({
  title: z.string().min(3),
  description: z.string().min(10),
  price: z.number().positive(),
  financingAccepted: z.array(z.enum(['cash', 'mortgage', 'preApproved'])).min(1),
  intentSupported: z.array(z.enum(['living', 'investment', 'relocation'])).min(1),
  amenities: z.array(z.string().min(1)).default([]),
  location: z.string().min(2),
  images: z.array(z.string().url()).default([]),
  bedrooms: z.number().int().positive().optional(),
  bathrooms: z.number().positive().optional(),
  squareFeet: z.number().int().positive().optional()
});

export const swipeSchema = z.object({
  propertyId: z.string().min(1),
  direction: z.enum(['left', 'right'])
});

export const sellerSettingsSchema = z.object({
  minStrengthLabel: z.enum(['strong', 'good', 'weak']),
  autoAcceptStrong: z.boolean(),
  autoRejectWeak: z.boolean()
});

export const matchMessageSchema = z.object({
  body: z.string().min(1).max(1000)
});
