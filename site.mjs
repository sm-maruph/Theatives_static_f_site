import { fork } from 'node:child_process'
import { readdir, readFile } from 'node:fs/promises'
import { createServer, request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { extname } from 'node:path'
import { loadEnvFile } from 'node:process'
import { fileURLToPath } from 'node:url'

const production = process.argv.includes('--production')
const root = new URL('./', import.meta.url)
try {
  loadEnvFile(fileURLToPath(new URL('.env', root)))
} catch (error) {
  if (error.code !== 'ENOENT') throw error
}
const landing = new URL('./landing/', root)
const dist = new URL('./dist/', root)
const port = Number(process.env.PORT || 5173)
const onRender = process.env.RENDER === 'true'
const host = onRender ? '0.0.0.0' : 'localhost'
const protocol = onRender ? 'https://' : 'http://'
const remoteApi = process.env.BACKEND_URL
const proxyKey = process.env.BACKEND_PROXY_KEY

async function backendOrigin() {
  if (remoteApi) {
    const url = new URL(remoteApi)
    if (!['http:', 'https:'].includes(url.protocol) || (onRender && url.protocol !== 'https:')
        || url.username || url.password || url.pathname !== '/' || url.search || url.hash || !proxyKey) {
      throw new Error('Set BACKEND_URL to an HTTPS service origin and set BACKEND_PROXY_KEY.')
    }
    return url.origin
  }
  const backend = fork(fileURLToPath(new URL('../backend/server.mjs', root)), {
    env: {...process.env, API_PORT: process.env.API_PORT || '0'},
    stdio: 'inherit',
  })
  process.on('exit', () => backend.kill())
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => process.exit())
  backend.on('exit', code => {
    console.error('Finance API stopped.')
    process.exit(code || 1)
  })
  const apiPort = await new Promise((resolve, reject) => { backend.once('message', resolve); backend.once('error', reject) })
  return 'http://127.0.0.1:' + apiPort
}

const api = await backendOrigin()
const request = api.startsWith('https:') ? httpsRequest : httpRequest
const loginPage = await readFile(new URL('admin-login.html', root), 'utf8')

const contentTypes = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
}

const publicFiles = new Map()
for (const folder of ['', 'image/']) {
  for (const entry of await readdir(new URL(folder, landing), {withFileTypes: true})) {
    if (entry.isFile() && contentTypes[extname(entry.name)]) {
      const name = folder + entry.name
      publicFiles.set('/' + name, new URL(name, landing))
    }
  }
}
publicFiles.set('/', publicFiles.get('/index.html'))

const entry = production
  ? JSON.parse(await readFile(new URL('.vite/manifest.json', dist), 'utf8'))['app.jsx']
  : null
const script = entry ? '/admin/' + entry.file : '/app.jsx'
const styles = (entry?.css ?? []).map(file => '<link rel="stylesheet" href="/admin/' + file + '">').join('\n  ')
const financePage = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Theatives Finance</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
  ${styles}
</head>
<body>
<div id="root"></div>
<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.7/dist/chart.umd.min.js"></script>
<script type="module" src="${script}"></script>
</body>
</html>`
const server = createServer((req, res) => {
  route(req, res).catch(error => {
    console.error(error)
    if (!res.headersSent) res.writeHead(500)
    res.end()
  })
})
const vite = production ? null : await (await import('vite')).createServer({
  configFile: false,
  root: fileURLToPath(root),
  base: '/admin/',
  appType: 'custom',
  server: {
    middlewareMode: true,
    hmr: false,
    fs: {allow: [fileURLToPath(root)], deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.admin-password']},
  },
})

function send(req, res, status, type, body) {
  res.writeHead(status, {'Content-Type': type, 'X-Content-Type-Options': 'nosniff'})
  res.end(req.method === 'HEAD' ? undefined : body)
}

async function route(req, res) {
  const path = new URL(req.url, 'http://localhost').pathname
  const read = req.method === 'GET' || req.method === 'HEAD'
  const publicFile = publicFiles.get(path)
  if (read && publicFile) {
    return send(req, res, 200, contentTypes[extname(publicFile.pathname)], await readFile(publicFile))
  }

  if (path === '/admin' && read) {
    res.writeHead(308, {Location: '/admin/'})
    return res.end()
  }
  if (!path.startsWith('/admin/')) return send(req, res, 404, contentTypes['.txt'], 'Page not found')

  res.setHeader('Cache-Control', 'no-store')
  const headers = {cookie: req.headers.cookie || ''}
  if (remoteApi) headers['X-Backend-Proxy-Key'] = proxyKey
  if (path.startsWith('/admin/api/')) {
    if (!read && (req.headers.origin && req.headers.origin !== protocol + req.headers.host)) {
      return send(req, res, 403, 'application/json', '{"error":"Forbidden"}')
    }
    const upstream = request(api + path, {
      method: req.method,
      headers: {...headers, 'Content-Type': req.headers['content-type'] || ''},
    }, response => {
      res.writeHead(response.statusCode, response.headers)
      response.on('error', () => res.destroy())
      response.pipe(res)
    })
    upstream.setTimeout(20000, () => upstream.destroy())
    upstream.on('error', () => {
      if (res.headersSent) return res.destroy()
      send(req, res, 502, 'application/json', '{"error":"Finance API unavailable."}')
    })
    req.on('aborted', () => upstream.destroy())
    return req.pipe(upstream)
  }
  const session = await fetch(api + '/admin/api/session', {headers, redirect: 'error', signal: AbortSignal.timeout(15000)})
  if (!session.ok && session.status !== 401) return send(req, res, 502, contentTypes['.txt'], 'Finance API unavailable')
  const signedIn = session.ok
  if (read && (path === '/admin/' || path === '/admin/index.html')) {
    if (!signedIn) return send(req, res, 200, contentTypes['.html'], loginPage)
    const html = vite ? await vite.transformIndexHtml('/index.html', financePage) : financePage
    return send(req, res, 200, contentTypes['.html'], html)
  }
  if (!signedIn) return send(req, res, 401, contentTypes['.txt'], 'Sign in at /admin/')
  if (!read) return send(req, res, 405, contentTypes['.txt'], 'Method not allowed')

  if (vite) {
    return vite.middlewares(req, res, error => {
      if (error) console.error(error)
      if (!res.headersSent) send(req, res, error ? 500 : 404, contentTypes['.txt'], 'Asset unavailable')
      else res.end()
    })
  }
  if (/^\/admin\/assets\/[\w.-]+\.(js|css)$/.test(path)) {
    const asset = new URL(path.slice('/admin/'.length), dist)
    const body = await readFile(asset).catch(error => {
      if (error.code !== 'ENOENT') throw error
    })
    if (body) return send(req, res, 200, contentTypes[extname(path)], body)
  }
  return send(req, res, 404, contentTypes['.txt'], 'Page not found')
}

server.listen(port, host, () => console.log('Theatives listening on ' + host + ':' + port))

