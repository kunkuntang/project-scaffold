import * as pkg from '../package.json'
import * as lkCliConfig from '../lkcli.config'

function getWebVersion() {
  const ver = pkg.version
  return ver.replace(/([-][^-]+)$/, '')
}
export const APP_VERSION = getWebVersion()

export const APP_ENVIRONMENTS = ['LOCAL', 'BETA', 'STAGE', 'PROD'] as const
export type AppEnvironment = typeof APP_ENVIRONMENTS[number]

export function resolveEnvironment(value = process.env.APP_ENV || 'LOCAL'): AppEnvironment {
  if (!APP_ENVIRONMENTS.includes(value as AppEnvironment)) {
    throw new Error(`不支持的 APP_ENV: ${value}`)
  }
  return value as AppEnvironment
}

export const baseCDNConfig = {
  LOCAL: `"https://application-cdn-1251521980.cos.ap-guangzhou.myqcloud.com/${lkCliConfig.plugins.cdn.app_id}/beta"`,
  BETA: `"https://application-cdn-1251521980.cos.ap-guangzhou.myqcloud.com/${lkCliConfig.plugins.cdn.app_id}/beta"`,
  STAGE: `"https://application-cdn-1251521980.cos.ap-guangzhou.myqcloud.com/${lkCliConfig.plugins.cdn.app_id}/stage"`,
  PROD: `"https://cdn.lenkuntang.cn/${lkCliConfig.plugins.cdn.app_id}/prod"`,
}

const baseUrlConfig = {
  LOCAL: 'http://test.xingkongus.com:3000', // 本地用测试接口
  DEV: '',
  BETA: 'https://test160720.qun.hk',
  STAGE: 'https://test7896743234.qun.hk',
  PROD: 'https://qun.hk',
}

export function getApiBaseUrl(): string {
  const configuredUrl = baseUrlConfig[process.env.APP_ENV || 'PROD']
  return process.env.API_BASE_URL || configuredUrl || ''
}

export {
  pkg,
  lkCliConfig,
}
