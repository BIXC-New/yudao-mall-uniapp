import { loadEnv } from 'vite';
import uni from '@dcloudio/vite-plugin-uni';
import path from 'path';
// import viteCompression from 'vite-plugin-compression';
import uniReadPagesV3Plugin from './sheep/router/utils/uni-read-pages-v3';
import mpliveMainfestPlugin from './sheep/libs/mplive-manifest-plugin';

// https://vitejs.dev/config/
export default (command, mode) => {
  const env = loadEnv(mode, __dirname, 'SHOPRO_');
  return {
    envPrefix: 'SHOPRO_',
    resolve: {
      // 语言包和插件共用同一个 ES 模块实例，避免依赖浏览器全局 dayjs。
      alias: { dayjs: path.resolve(__dirname, 'node_modules/dayjs/esm') },
    },
    optimizeDeps: {
      noDiscovery: true,
      // 关闭自动扫描依赖时仍需预构建 CommonJS 入口。
      include: ['weixin-js-sdk', 'crypto-js'],
    },
    plugins: [
      // Vite 会向客户端暴露 SHOPRO_ 变量，仅网页本机回环开发插件可重新开启此开关。
      {
        name: 'shopro-secure-password-default',
        configResolved(config) {
          config.env.SHOPRO_WEB_DEV_PLAINTEXT_PASSWORD = 'false';
        },
      },
      uni(),
      // viteCompression({
      // 	verbose: false
      // }),
      uniReadPagesV3Plugin({
        pagesJsonDir: path.resolve(__dirname, './pages.json'),
        includes: ['path', 'aliasPath', 'name', 'meta'],
      }),
      mpliveMainfestPlugin(env.SHOPRO_MPLIVE_ON),
    ],
    server: {
      host: '127.0.0.1',
      // open: true,
      port: env.SHOPRO_DEV_PORT,
      hmr: {
        overlay: true,
      },
    },
  };
};
