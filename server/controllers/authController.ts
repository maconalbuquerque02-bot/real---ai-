import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { User } from '../models/User';

const registerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
  role: z.enum(['buyer', 'seller'])
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6)
});

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is not configured');
  return secret;
}

function signToken(payload: { id: string; role: 'buyer' | 'seller'; name: string; email: string }) {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: '7d' });
}

export async function register(req: Request, res: Response) {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: 'Invalid input', errors: parsed.error.flatten() });
  }

  const exists = await User.findOne({ email: parsed.data.email.toLowerCase() });
  if (exists) return res.status(409).json({ message: 'Email already in use' });

  const passwordHash = await bcrypt.hash(parsed.data.password, 10);
  const user = await User.create({ ...parsed.data, email: parsed.data.email.toLowerCase(), passwordHash });

  const token = signToken({ id: user._id.toString(), role: user.role, name: user.name, email: user.email });
  return res.status(201).json({ token, user: { id: user._id, name: user.name, email: user.email, role: user.role } });
}

export async function login(req: Request, res: Response) {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: 'Invalid input', errors: parsed.error.flatten() });
  }

  const user = await User.findOne({ email: parsed.data.email.toLowerCase() });
  if (!user) return res.status(401).json({ message: 'Invalid credentials' });

  const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
  if (!valid) return res.status(401).json({ message: 'Invalid credentials' });

  const token = signToken({ id: user._id.toString(), role: user.role, name: user.name, email: user.email });
  return res.json({ token, user: { id: user._id, name: user.name, email: user.email, role: user.role } });
}
