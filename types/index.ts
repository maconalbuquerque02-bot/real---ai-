export type UserRole = 'buyer' | 'seller';

export type StrengthLabel = 'strong' | 'good' | 'weak';

export interface AuthUser {
  id: string;
  role: UserRole;
  name: string;
  email: string;
}

export interface PropertyCard {
  _id: string;
  title: string;
  description: string;
  price: number;
  location: string;
  amenities: string[];
  images: string[];
}
