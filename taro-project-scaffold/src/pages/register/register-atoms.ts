import { atom } from 'jotai'
import { register, type RegisterInput } from '@/service/modules/auth'

type RegistrationState =
  | { status: 'idle' | 'submitting' | 'success' }
  | { status: 'error'; message: string }

export const registrationAtom = atom<RegistrationState>({ status: 'idle' })

export const submitRegistrationAtom = atom(null, async (get, set, input: RegisterInput) => {
  const { status } = get(registrationAtom)
  if (status === 'submitting' || status === 'success') return

  set(registrationAtom, { status: 'submitting' })
  try {
    await register(input)
    set(registrationAtom, { status: 'success' })
  } catch (error) {
    set(registrationAtom, {
      status: 'error',
      message: error instanceof Error ? error.message : '注册失败，请重试'
    })
  }
})
