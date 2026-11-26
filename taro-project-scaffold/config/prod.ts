import type { UserConfigExport } from "@tarojs/cli";
import { lkCliConfig, pkg } from "./config";

// @ts-ignore
const env = (process.env.APP_ENV || '').toLocaleLowerCase();

let publicPathArr = [
  "https://digital-manual-1251521980.cos.ap-guangzhou.myqcloud.com",
];

if (process.env.TARO_ENV === "h5") {
  if (!lkCliConfig.plugins.h5.type) {
    console.error("项目未配置对应的活动类型，请在 lkcli.config.js 中配置！");
  }

  function getWebVersion() {
    const ver = pkg.version;
    return ver.replace(/([-][^-]+)$/, "");
  }

  // 添加版本标志
  if (process.env.APP_RELEASE) {
    publicPathArr.push(getWebVersion());
  } else {
    publicPathArr.push(env);
  }
}

const weappUploadRobotConfig = {
  LOCAL: "5", // 本地用测试接口
  DEV: "4",
  BETA: "3",
  STAGE: "2",
  PROD: "1",
};

/**
 * @typedef { import("@tarojs/plugin-mini-ci").CIOptions } CIOptions
 * @type {CIOptions}
 */
const CIPluginOpt = {
  // 微信小程序
  weapp: {
    appid: "wx26f85c889421cbb6",
    privateKeyPath: "./private.wx26f85c889421cbb6.key",
    robot: weappUploadRobotConfig[process.env.APP_ENV || "PROD"],
  },
  // 字节跳动小程序
  tt: {
    email: "字节小程序邮箱",
    password: "字节小程序密码",
  },
  // 支付宝小程序
  alipay: {
    appid: "支付宝小程序appId",
    toolId: "工具id",
    privateKeyPath:
      "密钥文件相对项目根目录的相对路径，例如 key/pkcs8-private-pem",
  },
  // 百度小程序
  swan: {
    token: "鉴权需要的token令牌",
  },
  // 版本号
  // version: "0.0.1",
  // 版本发布描述
  // desc: "版本描述"
};

export default {
  env: {
    NODE_ENV: '"production"',
  },
  outputRoot: `app/${process.env.TARO_ENV}`,
  mini: {},
  plugins: [["@tarojs/plugin-mini-ci", CIPluginOpt]],
  h5: {
    compile: {
      include: [
        // 确保产物为 es5
        filename => /node_modules\/(?!(@babel|core-js|style-loader|css-loader|react|react-dom))/.test(filename)
      ]
    },
    /**
     * WebpackChain 插件配置
     * @docs https://github.com/neutrinojs/webpack-chain
     */
    // webpackChain (chain) {
    //   /**
    //    * 如果 h5 端编译后体积过大，可以使用 webpack-bundle-analyzer 插件对打包体积进行分析。
    //    * @docs https://github.com/webpack-contrib/webpack-bundle-analyzer
    //    */
    //   chain.plugin('analyzer')
    //     .use(require('webpack-bundle-analyzer').BundleAnalyzerPlugin, [])
    //   /**
    //    * 如果 h5 端首屏加载时间过长，可以使用 prerender-spa-plugin 插件预加载首页。
    //    * @docs https://github.com/chrisvfritz/prerender-spa-plugin
    //    */
    //   const path = require('path')
    //   const Prerender = require('prerender-spa-plugin')
    //   const staticDir = path.join(__dirname, '..', 'dist')
    //   chain
    //     .plugin('prerender')
    //     .use(new Prerender({
    //       staticDir,
    //       routes: [ '/pages/index/index' ],
    //       postProcess: (context) => ({ ...context, outputPath: path.join(staticDir, 'index.html') })
    //     }))
    // }
    publicPath: publicPathArr.join("/"),
  }
} satisfies UserConfigExport<'webpack5'>
