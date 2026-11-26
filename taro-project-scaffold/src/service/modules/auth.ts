import { request } from '@/service/request'

export type RegisterInput = { password: string } & (
  { email: string; phone?: string } | { email?: string; phone: string }
)

export interface RegisterResult {
  id: string
}

export async function register(input: RegisterInput): Promise<RegisterResult> {
  const data: unknown = await request.Post('/auth/register', input, {
    headers: { 'Content-Type': 'application/json' },
    shareRequest: false
  }).send()

  if (typeof data !== 'object' || data === null || !('id' in data) || typeof data.id !== 'string' || !data.id) {
    throw new Error('无法确认注册结果，请稍后重试')
  }
  return { id: data.id }
}
