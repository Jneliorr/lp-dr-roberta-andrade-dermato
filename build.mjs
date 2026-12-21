import { build, context } from 'esbuild'
import { createHash } from 'node:crypto'
import { cp, mkdir, readFile, writeFile, rm } from 'node:fs/promises'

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
  // Only the exact approved files may ship. Public Git clones have no clinical media.
  const approved = JSON.parse(await readFile('casos-autorizados.json', 'utf8'))
  await rm('dist/assets/resultados', { recursive: true, force: true })
  const photos = new Map()
  for (const [file, hash] of Object.entries(approved)) {
    const bytes = await readFile('assets/resultados/' + file).catch(error => {
      if (error.code !== 'ENOENT') throw error
    })
    if (!bytes) continue
    if (createHash('sha256').update(bytes).digest('hex') !== hash) throw Error('Foto divergente: ' + file)
    photos.set(file, bytes)
  }
  if (photos.size && photos.size !== Object.keys(approved).length) throw Error('Conjunto de casos incompleto')
  if (photos.size) {
    await mkdir('dist/assets/resultados', { recursive: true })
    for (const [file, bytes] of photos) await writeFile('dist/assets/resultados/' + file, bytes)
  }
  await mkdir('dist/assets', { recursive: true })
  for (const name of ['styles.css','script.js','interactions.css','assets/galeria','assets/fonts',
    'assets/app.js','assets/ogl.mjs','assets/monograma.svg','assets/flor.svg','assets/hero-640.jpg',
    'assets/hero-960.jpg','assets/niteroi.jpg','assets/sao-goncalo.jpg','assets/estetica.webp','assets/sobre.jpg']) {
    await cp(name, 'dist/' + name, { recursive: true })
  }
  const html = await readFile('index.html', 'utf8')
  await writeFile('dist/index.html', photos.size ? html : html.replace('<div id="clinical-cases"></div>', ''))
}
