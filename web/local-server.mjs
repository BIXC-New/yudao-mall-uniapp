// Only loaded by the independent storefront's dev launcher. Never take a proxy
// destination or listen address from the shell, browser, or a tenant setting.
const host = '127.0.0.1';
const port = 3000;
const authority = host + ':' + port;
const origin = 'http://' + authority;

export function localOnly(req, res, next) {
  const headers = req.headers;
  if (headers.host !== authority || (headers.origin && headers.origin !== origin) ||
      (headers['sec-fetch-site'] && !['same-origin', 'none'].includes(headers['sec-fetch-site']))) {
    res.writeHead(403).end();
    return;
  }
  next();
}

export function configureLocalWeb(config, env, requested) {
  if (env.command !== 'serve' || env.mode !== 'development' || process.env.NODE_ENV !== 'development') {
    throw new Error('The loopback API proxy requires a development server.');
  }
  config.server = {
    host, port, strictPort: true, cors: false,
    proxy: {
      '^/app-api(?:/|[?]|$)': {
        target: 'http://127.0.0.1:48080', changeOrigin: true, followRedirects: false,
        configure(proxy) {
          proxy.on('proxyRes', (response) => {
            // A 307/308 could re-send a local password to the redirect target.
            if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
              delete response.headers.location;
              response.statusCode = 502;
              response.statusMessage = 'Bad Gateway';
            }
          });
        },
      },
    },
  };
  config.plugins.push({
    name: 'mxcloud-loopback-only',
    configureServer(server) {
      server.middlewares.use(localOnly);
    },
    configResolved(resolved) {
      if (resolved.server.host !== host || resolved.server.port !== port || !resolved.server.strictPort) {
        throw new Error('The development server must bind to ' + authority);
      }
      resolved.env.SHOPRO_WEB_DEV_PLAINTEXT_PASSWORD = String(requested === 'true');
    },
  });
}
