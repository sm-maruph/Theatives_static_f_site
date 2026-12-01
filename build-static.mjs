import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { loadEnvFile } from 'node:process'
import { fileURLToPath } from 'node:url'

const root = new URL('./', import.meta.url)
try {
  loadEnvFile(fileURLToPath(new URL('.env', root)))
} catch (error) {
  if (error.code !== 'ENOENT') throw error
}

const configured = process.env.PUBLIC_API_URL
const api = new URL(configured || 'http://127.0.0.1:5174')
if (!['http:', 'https:'].includes(api.protocol) || (process.env.RENDER === 'true' && (!configured || api.protocol !== 'https:'))
  || api.username || api.password || api.pathname !== '/' || api.search || api.hash) {
  throw new Error('Set PUBLIC_API_URL to the backend origin without a path. Use HTTPS on Render.')
}

const landing = new URL('landing/', root)
const output = new URL('static-dist/', root)
const dist = new URL('dist/', root)
const admin = new URL('admin/', output)
const {file, css} = JSON.parse(await readFile(new URL('.vite/manifest.json', dist), 'utf8'))['app.jsx']
const extensions = new Set(['.html','.css','.js','.png','.jpg','.jpeg','.svg','.ico','.xml','.txt','.webmanifest'])
for (const folder of ['', 'image/']) {
  await mkdir(new URL(folder, output), {recursive: true})
  for (const entry of await readdir(new URL(folder, landing), {withFileTypes: true})) {
    if (entry.isFile() && extensions.has(extname(entry.name))) {
      await copyFile(new URL(folder + entry.name, landing), new URL(folder + entry.name, output))
    }
  }
}

for (const asset of [file, ...css]) {
  const destination = new URL(asset, admin)
  await mkdir(new URL('.', destination), {recursive: true})
  await copyFile(new URL(asset, dist), destination)
}

const login = await readFile(new URL('admin-login.html', root), 'utf8')
const html = login.replace('</head>', [
  '  <link rel="preconnect" href="https://fonts.googleapis.com">',
  '  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>',
  '  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">',
  '  <meta name="finance-api-origin" content="' + api.origin + '">',
  '  <meta name="finance-entry" content="/admin/' + file + '">',
  '  <meta name="finance-style" content="/admin/' + css[0] + '">',
  '</head>',
].join('\n'))
  .replace('<style>', '<style id="login-style">')
  .replace('<main>', '<main id="login" hidden>')
  .replace(/<script>[\s\S]*?<\/script>/, '<script type="module" src="/admin/sign-in.js"></script>')
await writeFile(new URL('index.html', admin), html)
await copyFile(new URL('static-sign-in.js', root), new URL('sign-in.js', admin))
await copyFile(new URL('finance-api.js', root), new URL('finance-api.js', admin))
