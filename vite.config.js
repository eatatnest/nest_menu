import { defineConfig } from 'vite';

// Mirrors the rewrites in vercel.json for local development and preview.
const rewrite = (req, _res, next) => {
  const [path, query] = req.url.split('?');
  const page = /^\/m\/[^/]+\/?$/.test(path) ? '/menu.html' : /^\/(login|manager|admin)\/?$/.test(path) ? `/${path.split('/')[1]}.html` : null;
  if (page) req.url = query ? `${page}?${query}` : page;
  next();
};

export default defineConfig({
  appType: 'mpa',
  plugins: [{
    name: 'clean-urls',
    configureServer: (server) => { server.middlewares.use(rewrite); },
    configurePreviewServer: (server) => { server.middlewares.use(rewrite); },
  }],
  build: { rollupOptions: { input: { index: 'index.html', menu: 'menu.html', login: 'login.html', manager: 'manager.html', admin: 'admin.html' } } },
});
