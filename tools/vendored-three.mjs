// Lets a Node tool import the game's modules: what jsconfig.json does for bun and the import map for the browser. `three` is the
// vendored one, and the game's .js files are modules. Import this first, then `await import('../js/…')`.
const ROOT = new URL('../', import.meta.url);
if (!process.versions.bun) {
  const { registerHooks } = await import('node:module');
  const at = (path) => ({ url: new URL('vendor/three/' + path, ROOT).href, format: 'module', shortCircuit: true });
  registerHooks({
    resolve: (name, ctx, next) => (name === 'three' ? at('build/three.module.js') : name.startsWith('three/addons/') ? at('examples/jsm/' + name.slice(13)) : next(name, ctx)),
    load: (url, ctx, next) => next(url, url.startsWith(ROOT.href) && url.endsWith('.js') ? { ...ctx, format: 'module' } : ctx),
  });
}
