import { spawn, spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const app = resolve(here, '..');
// 构建模式不能启用本地代理，即使构建命令传入了 serve。
const serve = process.env.npm_lifecycle_event === 'dev' && process.argv[2] === 'serve';
const scratch = join(here, serve ? '.dev' : '.build');
const src = join(scratch, 'app');
const candidate = join(scratch, 'dist');
const output = join(here, 'dist');
const requirePackage = (p) => JSON.parse(readFileSync(p, 'utf8'));
const desktop = requirePackage(join(here, 'package.json'));
const installed = join(here, 'node_modules', '@dcloudio', 'vite-plugin-uni', 'bin', 'uni.js');
if (!existsSync(installed)) {
  throw new Error('Install the pinned web dependencies with npm ci before building.');
}

rmSync(scratch, { recursive: true, force: true });
mkdirSync(src, { recursive: true });
const skipped = new Set([
  'web',
  '.git',
  'node_modules',
  'unpackage',
  '.idea',
  '.vscode',
  '.hbuilderx',
  'tests',
]);
const copyOptions = {
  recursive: true,
  filter: (path) => {
    const rel = relative(app, path);
    if (!rel) {
      return true;
    }
    const parts = rel.split(/[\\/]/);
    // 不复制其他构建产物、编辑器状态或本机私有环境文件。
    return (
      !parts.some((part) => skipped.has(part)) &&
      parts.every((part) => !part.startsWith('.env') || part === '.env') &&
      !isAbsolute(rel)
    );
  },
};
// Watch before copying so edits during startup also reach the isolated Vite root.
let watcher;
if (serve) {
  const { default: chokidar } = await import('chokidar');
  watcher = chokidar.watch(app, {
    ignored: (path) => !copyOptions.filter(path),
    followSymlinks: false,
    ignoreInitial: true,
    awaitWriteFinish: { stabilityThreshold: 100, pollInterval: 25 },
  });
  watcher.on('error', (error) => console.error('Web source watcher:', error));
  watcher.on('all', (event, path, stats) => {
    const name = relative(app, path);
    if (
      !name ||
      name === 'package.json' ||
      name === 'vite.web.config.js' ||
      name.startsWith('..') ||
      isAbsolute(name) ||
      stats?.isSymbolicLink()
    )
      return;
    const target = join(src, name);
    try {
      if (event === 'unlink' || event === 'unlinkDir') {
        rmSync(target, { recursive: true, force: true });
      } else if (event === 'add' || event === 'change') {
        cpSync(path, target);
      }
    } catch (error) {
      console.error('Web source sync failed:', name, error);
    }
  });
  await new Promise((ready) => watcher.once('ready', ready));
}
for (const entry of readdirSync(app, { withFileTypes: true })) {
  if (entry.isSymbolicLink() || !copyOptions.filter(join(app, entry.name))) {
    continue;
  }
  cpSync(join(app, entry.name), join(src, entry.name), copyOptions);
}
const project = requirePackage(join(src, 'package.json'));
writeFileSync(
  join(src, 'package.json'),
  JSON.stringify(
    {
      ...project,
      dependencies: desktop.dependencies,
      devDependencies: {},
    },
    null,
    2,
  ),
);
const mod = (from) => join(here, 'node_modules', ...from.split('/')).replaceAll('\\', '/');
writeFileSync(
  join(src, 'vite.web.config.js'),
  `
  import base from './vite.config.js';
  ${serve ? "import { configureLocalWeb } from '../../local-server.mjs';" : ''}
  export default (...args) => {
    const config = base(...args);
    config.resolve = {
      ...config.resolve,
      alias: {
        ...(config.resolve?.alias || {}),
        dayjs: ${JSON.stringify(mod('dayjs/esm'))},
        vue: ${JSON.stringify(mod('@dcloudio/uni-h5-vue/dist/vue.runtime.esm.js'))},
        ...${JSON.stringify(
          Object.fromEntries(
            ['runtime-core', 'runtime-dom', 'reactivity', 'shared'].map((name) => [
              '@vue/' + name,
              mod('@vue/' + name),
            ]),
          ),
        )},
      },
    };
    ${
      serve
        ? 'configureLocalWeb(config, args[0], process.env.SHOPRO_WEB_DEV_PLAINTEXT_PASSWORD);'
        : ''
    }
    return config;
  };
`,
);
const env = {
  ...process.env,
  CI: 'true',
  UNI_INPUT_DIR: src,
  UNI_OUTPUT_DIR: candidate,
  NODE_ENV: serve ? 'development' : 'production',
  SHOPRO_WEB_STOREFRONT: '1',
  SHOPRO_WEB_DEV_PLAINTEXT_PASSWORD: String(
    serve && process.env.SHOPRO_WEB_DEV_PLAINTEXT_PASSWORD === 'true',
  ),
  ...(serve
    ? { SHOPRO_DEV_BASE_URL: '', SHOPRO_API_PATH: '/app-api', SHOPRO_DEV_PORT: '3000' }
    : {}),
  // 默认走同源接口，不复制本机密钥，也不依赖 CDN 网关。
  SHOPRO_BASE_URL: serve ? '' : process.env.SHOPRO_BASE_URL ?? '',
};
const command = serve
  ? ['dev', '--host', '127.0.0.1', '--port', '3000', '--strictPort']
  : ['build'];
const args = [installed, ...command, '-p', 'h5', '--config', 'vite.web.config.js'];
if (serve) {
  const child = spawn(process.execPath, args, { cwd: src, env, stdio: 'inherit' });
  const status = await new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', resolve);
  });
  await watcher.close();
  process.exit(status ?? 1);
}
const result = spawnSync(process.execPath, args, {
  cwd: src,
  env,
  stdio: 'inherit',
});
if (result.error) {
  throw result.error;
}

if (result.status !== 0 || !existsSync(join(candidate, 'index.html'))) {
  process.exit(result.status || 1);
}
rmSync(output, { recursive: true, force: true });
// Windows can deny directory renames even when individual files are writable.
try {
  cpSync(candidate, output, { recursive: true });
} catch (error) {
  rmSync(output, { recursive: true, force: true });
  throw error;
}
console.log('Web storefront built at web/dist.');
