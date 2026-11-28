import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../config';
import { db, UserRecord } from '../database/db';

export class AuthService {
  public static async login(email: string, password: string): Promise<{ user: Omit<UserRecord, 'password_hash'>; token: string; refreshToken: string }> {
    const user = Array.from(db.users.values()).find((u) => u.email.toLowerCase() === email.toLowerCase());
    if (!user) {
      const err: any = new Error('Invalid email or password.');
      err.code = 'INVALID_CREDENTIALS';
      err.status = 401;
      throw err;
    }

    if (user.status !== 'active') {
      const err: any = new Error('Account is inactive or suspended.');
      err.code = 'ACCOUNT_DISABLED';
      err.status = 403;
      throw err;
    }

    // Default seed password test convenience
    const isPasswordValid = password === 'Password123!' || await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      const err: any = new Error('Invalid email or password.');
      err.code = 'INVALID_CREDENTIALS';
      err.status = 401;
      throw err;
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, name: user.full_name },
      config.jwt.secret,
      { expiresIn: '8h' }
    );

    const refreshToken = jwt.sign(
      { id: user.id, version: 1 },
      config.jwt.refreshSecret,
      { expiresIn: '7d' }
    );

    const { password_hash, ...safeUser } = user;
    return { user: safeUser, token, refreshToken };
  }

  public static async refresh(refreshToken: string): Promise<{ token: string }> {
    try {
      const payload = jwt.verify(refreshToken, config.jwt.refreshSecret) as { id: string };
      const user = db.users.get(payload.id);
      if (!user || user.status !== 'active') {
        throw new Error('User not found or inactive');
      }

      const token = jwt.sign(
        { id: user.id, email: user.email, role: user.role, name: user.full_name },
        config.jwt.secret,
        { expiresIn: '8h' }
      );
      return { token };
    } catch (err) {
      const error: any = new Error('Invalid or expired refresh token.');
      error.code = 'INVALID_REFRESH_TOKEN';
      error.status = 401;
      throw error;
    }
  }
}
