// Use the tsc-built modules so Nest's constructor and DTO decorator metadata is retained.
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { AuthModule } from '../dist/auth/auth.module.js';
import { PrismaModule } from '../dist/prisma/prisma.module.js';
import { PrismaService } from '../dist/prisma/prisma.service.js';
import { PasswordResetDeliveryService } from '../dist/auth/password-reset-delivery.service.js';

const password = 'Password123!';
const newPassword = 'NewPassword123!';
const prefix = `e2e-${randomUUID()}`;
const email = `${prefix}@example.com`;
let app: INestApplication;
let prisma: PrismaService;
let userId: string;
let token: string;
let resetToken: string;
const createdIds: string[] = [];

beforeAll(async () => {
  if (
    process.env.NODE_ENV !== 'test' ||
    !new URL(process.env.DATABASE_URL!).pathname.endsWith('_test')
  ) {
    throw new Error(
      'E2E tests require NODE_ENV=test and a database ending in _test',
    );
  }
  const module = await Test.createTestingModule({
    imports: [PrismaModule, AuthModule],
  })
    .overrideProvider(PasswordResetDeliveryService)
    .useValue({
      assertConfigured() {},
      send: vi.fn((_account: string, value: string) => {
        resetToken = value;
      }),
    })
    .compile();
  app = module.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );
  await app.init();
  prisma = app.get(PrismaService);
});
afterAll(async () => {
  if (prisma)
    await prisma.user.deleteMany({ where: { id: { in: createdIds } } });
  if (app) await app.close();
});
const http = () => request(app.getHttpServer());
const login = (value = password) =>
  http().post('/auth/login').send({ account: email, password: value });

describe('User and authentication HTTP API (MySQL)', () => {
  it('rejects missing contacts, invalid fields, nulls and privilege escalation', async () => {
    for (const body of [
      { password },
      { email: 'invalid', password },
      { email, password, phone: 'bad' },
      { email, password, role: 'ADMIN' },
      { email, password, gender: null },
      { email, password: 'short' },
      { email, password, age: 151 },
    ])
      await http().post('/auth/register').send(body).expect(400);
  });
  it('registers a normalized unique email and returns no password or lock fields', async () => {
    const response = await http()
      .post('/auth/register')
      .send({
        email: email.toUpperCase(),
        password,
        name: '测试用户',
        gender: 'MALE',
        age: 25,
      })
      .expect(201);
    userId = response.body.id;
    createdIds.push(userId);
    expect(response.body).toMatchObject({
      email,
      status: 'ACTIVE',
      role: 'USER',
      name: '测试用户',
    });
    expect(response.body).not.toHaveProperty('passwordHash');
    expect(response.body).not.toHaveProperty('failedLoginAttempts');
    await http().post('/auth/register').send({ email, password }).expect(409);
    expect(
      (await prisma.user.findUniqueOrThrow({ where: { id: userId } }))
        .passwordHash,
    ).not.toContain(password);
  });
  it('logs in and requires authentication/administrator authorization', async () => {
    const response = await login().expect(200);
    token = response.body.accessToken;
    await http().get('/users/me').expect(401);
    await http().get('/users/me').auth(token, { type: 'bearer' }).expect(200);
    await http().get('/users').auth(token, { type: 'bearer' }).expect(403);
    await http()
      .post('/auth/login')
      .send({ account: 'absent@example.com', password })
      .expect(401);
  });
  it('resets failed attempts on successful login', async () => {
    await login('wrong').expect(401);
    await login().expect(200);
    expect(
      (await prisma.user.findUniqueOrThrow({ where: { id: userId } }))
        .failedLoginAttempts,
    ).toBe(0);
  });
  it('persists concurrent failures and locks only on the sixth failure', async () => {
    const responses = await Promise.all(
      Array.from({ length: 5 }, () => login('wrong')),
    );
    expect(responses.map((r) => r.status)).toEqual([401, 401, 401, 401, 401]);
    const sixth = await login('wrong').expect(429);
    const remaining = new Date(sixth.body.lockedUntil).getTime() - Date.now();
    expect(remaining).toBeGreaterThan(3 * 3600000 - 10000);
    await login().expect(429);
    await login('wrong').expect(429);
    expect(
      (await prisma.user.findUniqueOrThrow({ where: { id: userId } }))
        .failedLoginAttempts,
    ).toBe(6);
  });
  it('expires a lock and restarts the failure counter', async () => {
    await prisma.user.update({
      where: { id: userId },
      data: { lockedUntil: new Date(Date.now() - 1000) },
    });
    await login('wrong').expect(401);
    expect(
      (await prisma.user.findUniqueOrThrow({ where: { id: userId } }))
        .failedLoginAttempts,
    ).toBe(1);
    token = (await login().expect(200)).body.accessToken;
  });
  it('recovers passwords with hashed, expiring, single-use tokens and revokes old sessions', async () => {
    const response = await http()
      .post('/auth/forgot-password')
      .send({ account: email })
      .expect(200);
    expect(response.body).not.toHaveProperty('token');
    expect(resetToken).toMatch(/^[a-f0-9]{64}$/);
    const stored = await prisma.passwordResetToken.findFirstOrThrow({
      where: { userId },
    });
    expect(stored.tokenHash).not.toBe(resetToken);
    await http()
      .post('/auth/reset-password')
      .send({ token: '0'.repeat(64), password: newPassword })
      .expect(400);
    const concurrent = await Promise.all(
      [0, 1].map(() =>
        http()
          .post('/auth/reset-password')
          .send({ token: resetToken, password: newPassword }),
      ),
    );
    expect(
      concurrent.map((response) => response.status).sort((a, b) => a - b),
    ).toEqual([200, 400]);
    await http()
      .post('/auth/reset-password')
      .send({ token: resetToken, password: newPassword })
      .expect(400);
    await http().get('/users/me').auth(token, { type: 'bearer' }).expect(401);
    await login().expect(401);
    token = (await login(newPassword).expect(200)).body.accessToken;
  });
  it('rejects expired tokens and keeps an active login lock after password recovery', async () => {
    await http()
      .post('/auth/forgot-password')
      .send({ account: email })
      .expect(200);
    await prisma.passwordResetToken.updateMany({
      where: { userId },
      data: { expiresAt: new Date(Date.now() - 1) },
    });
    await http()
      .post('/auth/reset-password')
      .send({ token: resetToken, password })
      .expect(400);
    await prisma.passwordResetToken.deleteMany({ where: { userId } });
    await prisma.user.update({
      where: { id: userId },
      data: {
        failedLoginAttempts: 6,
        lockedUntil: new Date(Date.now() + 3600000),
      },
    });
    await http()
      .post('/auth/forgot-password')
      .send({ account: email })
      .expect(200);
    await http()
      .post('/auth/reset-password')
      .send({ token: resetToken, password: newPassword })
      .expect(200);
    await login(newPassword).expect(429);
    await prisma.user.update({
      where: { id: userId },
      data: { lockedUntil: null, failedLoginAttempts: 0, role: 'ADMIN' },
    });
    token = (await login(newPassword).expect(200)).body.accessToken;
  });
  it('provides administrator CRUD, phone login, status enforcement and pagination', async () => {
    const phone = `139${String(Date.now()).slice(-8)}`;
    const response = await http()
      .post('/users')
      .auth(token, { type: 'bearer' })
      .send({ phone, password, name: '手机号用户' })
      .expect(201);
    const id = response.body.id;
    createdIds.push(id);
    await http().post('/auth/register').send({ phone, password }).expect(409);
    const phoneToken = (
      await http()
        .post('/auth/login')
        .send({ account: phone, password })
        .expect(200)
    ).body.accessToken;
    await http()
      .get('/users?page=1&pageSize=10')
      .auth(token, { type: 'bearer' })
      .expect(200);
    await http()
      .get('/users?pageSize=101')
      .auth(token, { type: 'bearer' })
      .expect(400);
    await http()
      .get(`/users/${id}`)
      .auth(token, { type: 'bearer' })
      .expect(200);
    await http()
      .patch(`/users/${id}`)
      .auth(token, { type: 'bearer' })
      .send({ age: 30, status: 'DISABLED' })
      .expect(200);
    await http()
      .post('/auth/login')
      .send({ account: phone, password })
      .expect(403);
    await http()
      .get('/users/me')
      .auth(phoneToken, { type: 'bearer' })
      .expect(401);
    await http()
      .delete(`/users/${id}`)
      .auth(token, { type: 'bearer' })
      .expect(200);
    await http()
      .get(`/users/${id}`)
      .auth(token, { type: 'bearer' })
      .expect(404);
  });
});
