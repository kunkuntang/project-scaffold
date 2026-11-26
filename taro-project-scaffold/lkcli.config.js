/* eslint-disable */
module.exports = {
  plugins: {
    weapp: {
      appid: {
        dev: 'wx26f85c889421cbb6',
        beta: 'wx26f85c889421cbb6',
        stage: 'wx26f85c889421cbb6',
        prod: 'wx26f85c889421cbb6',
      },
      dest: 'app/weapp',
      cdn: {
        version: '1.0.0',
        app_id: 'digital-manual',
        src: './src/static',
        dist: '',
        cos_bucket: 'digital-manual-1251521980',
        cos_regoin: 'ap-guangzhou',
        cos_secret_id: '',
        cos_regoin: '',
      },
      privateKeyPath: {
        dev: './private.wx26f85c889421cbb6',
        beta: './private.wx26f85c889421cbb6',
        stage: './private.wx26f85c889421cbb6',
        prod: './private.wx26f85c889421cbb6',
      },
    },
    h5: {
      name: '群友通讯录短视频',
      src: './app/h5',
      type: 'custom',
      bucket: 'digital-manual',
      ignore: ['.map', 'LICENSE']
    },
    cdn: {
      version: '1.0.0',
      app_id: 'digital-manual',
      src: './src/assets',
      dist: '',
      cos_bucket: 'application-cdn-1251521980'
    }
  }
}
