import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
<<<<<<< HEAD
import { NextRequest } from 'next/server';

const JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'your-access-secret-key';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'your-refresh-secret-key';
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

export interface JWTPayload {
  userId: string;
  email: string;
  role: 'POLICE' | 'VICTIM' | 'COURT';
}

=======

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

>>>>>>> origin/development
export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

export async function comparePasswords(password: string, hashedPassword: string): Promise<boolean> {
  return bcrypt.compare(password, hashedPassword);
}

<<<<<<< HEAD
export function generateAccessToken(payload: any): string {
  return jwt.sign(payload, JWT_ACCESS_SECRET, { expiresIn: '15m' });
}

export function generateRefreshToken(payload: any): string {
  return jwt.sign(payload, JWT_REFRESH_SECRET, { expiresIn: '7d' });
}

export function verifyAccessToken(token: string): any {
  try {
    return jwt.verify(token, JWT_ACCESS_SECRET);
  } catch (error) {
    return null;
  }
}

export function verifyRefreshToken(token: string): any {
  try {
    return jwt.verify(token, JWT_REFRESH_SECRET);
  } catch (error) {
    return null;
  }
}

=======
>>>>>>> origin/development
export function generateToken(userId: string, role: string): string {
  return jwt.sign({ userId, role }, JWT_SECRET, {
    expiresIn: '7d',
  });
}

export function verifyToken(token: string): any {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (error) {
    return null;
  }
}

export function decodeToken(token: string): any {
  try {
    return jwt.decode(token);
  } catch (error) {
    return null;
  }
}
<<<<<<< HEAD

export function getAuthUser(request: NextRequest): any {
  try {
    const authHeader = request.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return null;
    }

    const token = authHeader.substring(7);
    return verifyAccessToken(token);
  } catch {
    return null;
  }
}

export function generateId(prefix: string): string {
  const timestamp = Date.now();
  const random = Math.floor(Math.random() * 1000)
    .toString()
    .padStart(3, '0');
  return `${prefix}-${new Date().getFullYear()}-${random}${timestamp.toString().slice(-3)}`;
}

export function calculateOverdueDays(issuedAt: Date): number {
  const daysSinceIssue = Math.floor((Date.now() - issuedAt.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(0, daysSinceIssue - 28);
}

export function calculateOverdueAmount(overdueDays: number): number {
  return overdueDays > 0 ? overdueDays * 300 : 0;
}
=======
>>>>>>> origin/development
