import { copyFile, cp, mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const project = fileURLToPath(new URL('..', import.meta.url))
const read = (path) => readFile(resolve(project, path), 'utf8')
const sections = ['coffee', 'story', 'flavors', 'menu', 'evening']
const assetUrl = '(assets/[a-zA-Z0-9_/.-]+)'
const images = new Map()
const mimes = {
  webp: 'image/webp',
  avif: 'image/avif',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  svg: 'image/svg+xml',
  woff2: 'font/woff2',
  mp4: 'video/mp4',
}

async function embed(path) {
  if (!images.has(path)) {
    const mime = mimes[path.split('.').at(-1)]
    if (!mime) throw new Error('Unsupported asset: ' + path)
    images.set(path, 'data:' + mime + ';base64,' + (await readFile(resolve(project, path))).toString('base64'))
  }
  return images.get(path)
}

const fonts = [
  ['cormorant-garamond', 'display'],
  ['inter', 'sans'],
]
await mkdir(resolve(project, 'assets/fonts'), { recursive: true })
await Promise.all(fonts.flatMap(([family, target]) => {
  const installed = resolve(project, 'node_modules/@fontsource-variable', family)
  return [
    copyFile(resolve(installed, 'LICENSE'), resolve(project, 'assets/fonts', target + '-OFL.txt')),
    ...['latin', 'latin-ext'].map((subset) => copyFile(
      resolve(installed, 'files', family + '-' + subset + '-wght-normal.woff2'),
      resolve(project, 'assets/fonts', target + (subset === 'latin-ext' ? '-ext' : '') + '.woff2'),
    )),
  ]
}))

const [template, fragments, css, bundle] = await Promise.all([
  read('index.html'),
  Promise.all(sections.map((section) => read('sections/' + section + '.html'))),
  Promise.all(['site', ...sections].map((name) => read('src/' + name + '.css'))),
  build({
    absWorkingDir: project,
    entryPoints: ['src/site.js'],
    bundle: true,
    write: false,
    minify: true,
    format: 'iife',
    target: 'es2020',
    legalComments: 'inline',
  }),
])

const stylesheet = css.join('\n').replaceAll('../assets/', './assets/')
const script = bundle.outputFiles[0].text
const sourceStyle = /<link rel="stylesheet" href="\.\/src\/site\.css">\s*<!-- @styles -->/
const sourceScript = /<script type="module" src="\.\/src\/site\.js"><\/script>/
let html = template
for (const [index, name] of sections.entries()) {
  html = html.replace('<!-- @' + name + ' -->', () => fragments[index])
}

const web = html
  .replace(sourceStyle, '<link rel="stylesheet" href="./site.css">')
  .replace(sourceScript, '<script src="./site.js" defer></script>')
let portableStyle = stylesheet
for (const match of stylesheet.matchAll(new RegExp('url\\((["\']?)\\.?/' + assetUrl + '\\1\\)', 'g'))) {
  const data = await embed(match[2])
  portableStyle = portableStyle.replace(match[0], () => 'url("' + data + '")')
}
let portable = html
for (const match of html.matchAll(new RegExp('(src|href|poster)="\\.?/' + assetUrl + '"', 'g'))) {
  const data = await embed(match[2])
  portable = portable.replace(match[0], () => match[1] + '="' + data + '"')
}
portable = portable
  .replace(sourceStyle, () => '<style>\n' + portableStyle + '\n</style>')
  .replace(sourceScript, () => '<script>\n' + script.replace(/<\/script/gi, '<\\/script') + '\n</script>')

await mkdir(resolve(project, 'dist'), { recursive: true })
await Promise.all([
  cp(resolve(project, 'assets'), resolve(project, 'dist/assets'), { recursive: true }),
  writeFile(resolve(project, 'dist/index.html'), web),
  writeFile(resolve(project, 'dist/site.css'), stylesheet),
  writeFile(resolve(project, 'dist/site.js'), script),
  writeFile(resolve(project, 'Anteyku.html'), portable),
])
