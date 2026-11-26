import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { mkdir, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

@Injectable()
export class PasswordResetDeliveryService {
  assertConfigured() {
    const url = process.env.PASSWORD_RESET_DELIVERY_URL;
    const secret = process.env.PASSWORD_RESET_DELIVERY_TOKEN;
    if (url && secret) {
      try {
        if (new URL(url).protocol === 'https:' && !secret.includes('CHANGE_ME'))
          return;
      } catch {
        /* Invalid configuration must fail closed. */
      }
      throw new ServiceUnavailableException(
        '密码重置发送服务配置无效，要求 HTTPS URL 和服务密钥',
      );
    }
    if (
      (process.env.NODE_ENV ?? 'development') !== 'development' ||
      url ||
      secret
    ) {
      throw new ServiceUnavailableException(
        '请先配置邮件或短信密码重置发送服务',
      );
    }
  }
  async send(account: string, token: string) {
    this.assertConfigured();
    const url = process.env.PASSWORD_RESET_DELIVERY_URL;
    if (url) {
      // 配置可信的内部发送服务，由它根据账号类型调用邮件/短信供应商。
      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${process.env.PASSWORD_RESET_DELIVERY_TOKEN}`,
          },
          body: JSON.stringify({ account, token, expiresIn: 900 }),
          signal: AbortSignal.timeout(5000),
          redirect: 'error',
        });
        if (!response.ok) throw new Error('Delivery rejected');
        return;
      } catch {
        throw new ServiceUnavailableException('密码重置发送失败，请稍后重试');
      }
    }
    // 本地开发 outbox；禁止在 HTTP 响应中返回令牌。
    await mkdir('.temp/password-reset-outbox', {
      recursive: true,
      mode: 0o700,
    });
    await writeFile(
      `.temp/password-reset-outbox/${randomUUID()}.json`,
      JSON.stringify({ account, token }),
      { mode: 0o600 },
    );
  }
}
