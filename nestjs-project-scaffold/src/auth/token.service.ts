import { Injectable } from '@nestjs/common';
import { SignJWT, jwtVerify } from 'jose';
import { requiredEnv } from '../config/environment.js';

@Injectable()
export class TokenService {
  private readonly secret: Uint8Array;
  constructor() {
    const secret = requiredEnv('JWT_SECRET');
    if (secret.length < 32)
      throw new Error('JWT_SECRET must have at least 32 characters');
    this.secret = new TextEncoder().encode(secret);
  }
  sign(id: string, version: number) {
    return new SignJWT({ version })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(id)
      .setIssuer('project-scaffold')
      .setAudience('project-scaffold-api')
      .setIssuedAt()
      .setExpirationTime('2h')
      .sign(this.secret);
  }
  async verify(token: string) {
    const { payload } = await jwtVerify(token, this.secret, {
      algorithms: ['HS256'],
      issuer: 'project-scaffold',
      audience: 'project-scaffold-api',
    });
    return payload;
  }
}
