import type { UserConfigExport } from "@tarojs/cli"
import { getApiBaseUrl } from "./config";

export default {
   logger: {
    quiet: false,
    stats: true
  },
  mini: {},
  h5: {
    devServer: {
      headers: { 'Access-Control-Allow-Origin': '*' },
      proxy: {
        '/api': {
          target: getApiBaseUrl(),
          changeOrigin: true,
          pathRewrite: { '^/api': '' },
        }
      },
      port: 8083,
      allowedHosts: 'all',
    },
  }
} satisfies UserConfigExport<'webpack5'>
