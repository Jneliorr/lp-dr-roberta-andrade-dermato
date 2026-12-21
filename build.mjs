import { build, context } from 'esbuild'
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises'

// Classic script for file:// previews. Only HTTP galleries fetch the separate OGL module.
const common = { bundle: true, minify: true, target: 'es2022', legalComments: 'eof' }
await build({
  ...common, format: 'esm', outfile: 'assets/ogl.mjs',
  stdin: {
    contents: 'export { Renderer, Plane, Mesh, Camera, Program, Transform, Texture } from "ogl"',
    resolveDir: process.cwd()
  }
})
const app = {
  ...common, entryPoints: ['src/main.tsx'], outfile: 'assets/app.js', format: 'iife',
  define: { 'process.env.NODE_ENV': '"production"' },
  plugins: [{
    name: 'local-ogl',
    setup(builder) {
      builder.onResolve({ filter: /^ogl$/ }, () => ({ path: './ogl.mjs', external: true }))
    }
  }]
}

if (process.argv.includes('--serve')) {
  const dev = await context(app)
  await dev.watch()
  const { port } = await dev.serve({ servedir: '.', host: '127.0.0.1', port: 5173 })
  console.log('Prévia local em http://127.0.0.1:' + port)
} else {
  await build(app)
  // Explicit allowlist. Patient photographs never enter the distributable folder.
  await mkdir('dist/assets', { recursive: true })
  for (const name of ['styles.css','script.js','interactions.css','assets/galeria','assets/fonts',
    'assets/app.js','assets/ogl.mjs','assets/monograma.svg','assets/flor.svg','assets/hero-640.jpg',
    'assets/hero-960.jpg','assets/niteroi.jpg','assets/sao-goncalo.jpg','assets/estetica.webp','assets/sobre.jpg']) {
    await cp(name, 'dist/' + name, { recursive: true })
  }
  const html = await readFile('index.html', 'utf8')
  await writeFile('dist/index.html', html.replace('<div id="local-comparisons"></div>', ''))
}
