import AdapterTaro from '@alova/adapter-taro'
import { createAlova } from 'alova'

const baseURL = process.env.TARO_ENV === 'h5' && process.env.NODE_ENV === 'development'
  ? '/api'
  : BASE_URL

function getErrorMessage(data: unknown) {
  if (typeof data !== 'object' || data === null || !('message' in data)) return ''

  const message = data.message
  if (typeof message === 'string') return message
  if (Array.isArray(message)) {
    return message.filter((item): item is string => typeof item === 'string').join('；')
  }
  return ''
}

export const request = createAlova({
  ...AdapterTaro(),
  baseURL,
  timeout: 10000,
  responded: {
    onSuccess(response): unknown {
      const data: unknown = 'data' in response ? response.data : undefined
      if (response.statusCode >= 200 && response.statusCode < 300) return data

      const message = response.statusCode < 500 ? getErrorMessage(data) : ''
      throw new Error(message || '服务暂时不可用，请稍后重试')
    },
    onError(error) {
      if (error instanceof Error && /timeout/i.test(error.message)) {
        throw new Error('请求超时，请重试')
      }
      throw new Error('无法连接服务，请检查网络后重试')
    }
  }
})
