import { Request } from 'express';

export interface AuthPayload {
  id: string;
  role: 'buyer' | 'seller';
  email: string;
  name: string;
}

export interface AuthRequest extends Request {
  user?: AuthPayload;
}
