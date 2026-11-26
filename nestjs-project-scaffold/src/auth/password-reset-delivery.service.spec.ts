import { PasswordResetDeliveryService } from './password-reset-delivery.service.js';

const delivery = new PasswordResetDeliveryService();
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it('requires a configured HTTPS delivery service outside development', async () => {
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('PASSWORD_RESET_DELIVERY_URL', '');
  vi.stubEnv('PASSWORD_RESET_DELIVERY_TOKEN', '');
  expect(() => delivery.assertConfigured()).toThrow('请先配置');
  vi.stubEnv('PASSWORD_RESET_DELIVERY_URL', 'http://delivery.example.com');
  vi.stubEnv('PASSWORD_RESET_DELIVERY_TOKEN', 'secret');
  expect(() => delivery.assertConfigured()).toThrow('配置无效');
});

it('delivers reset credentials to the authenticated sender without following redirects', async () => {
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('PASSWORD_RESET_DELIVERY_URL', 'https://delivery.example.com');
  vi.stubEnv('PASSWORD_RESET_DELIVERY_TOKEN', 'secret');
  const send = vi.fn().mockResolvedValue({ ok: true });
  vi.stubGlobal('fetch', send);
  await delivery.send('user@example.com', 'reset-token');
  expect(send).toHaveBeenCalledWith(
    'https://delivery.example.com',
    expect.objectContaining({
      method: 'POST',
      redirect: 'error',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer secret',
      },
      body: JSON.stringify({
        account: 'user@example.com',
        token: 'reset-token',
        expiresIn: 900,
      }),
    }),
  );
});

it('reports failed deliveries without exposing provider responses', async () => {
  vi.stubEnv('PASSWORD_RESET_DELIVERY_URL', 'https://delivery.example.com');
  vi.stubEnv('PASSWORD_RESET_DELIVERY_TOKEN', 'secret');
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
  await expect(
    delivery.send('user@example.com', 'reset-token'),
  ).rejects.toThrow('密码重置发送失败');
});
