import { register } from 'node:module';
import { isMainThread } from 'node:worker_threads';

// vite-plugin-uni pins Vite 5.2.8, which bundles an older http-proxy.
// Remove this dev-only loader once the pinned proxy uses Object.assign.
if (isMainThread) register(import.meta.url);

const chunks = new URL('./node_modules/vite/dist/node/chunks/', import.meta.url).href;

export async function load(url, context, nextLoad) {
  const result = await nextLoad(url, context);
  if (url.startsWith(chunks) && result.format === 'module' && result.source) {
    result.source = result.source.toString().replace(
      /\bextend\s*=\s*require\$\$[\d$]+\._extend,/g,
      'extend = Object.assign,',
    );
  }
  return result;
}
