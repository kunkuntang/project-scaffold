import { Injectable } from '@nestjs/common';

@Injectable()
export class VerificationService {
  // TODO: 接入短信/邮箱验证码服务；按需求暂不执行验证码校验。
  verifyRegistration(_phone?: string, _email?: string, _code?: string): void {}
}
