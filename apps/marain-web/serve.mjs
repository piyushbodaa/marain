import './build.mjs'
import { createServer } from 'node:http'
import { readFileSync, existsSync, statSync } from 'node:fs'
import { extname, resolve, sep } from 'node:path'

const config = JSON.parse(readFileSync('vercel.json'))
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ttf': 'font/ttf',
  '.webmanifest': 'application/manifest+json', '.json': 'application/json',
  '.txt': 'text/plain', '.xml': 'application/xml',
}
const root = resolve('dist')
createServer((req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname
  const route = config.redirects.find(r => r.source === path)
  if (route) return res.writeHead(route.statusCode, { Location: route.destination }).end()
  for (const { key, value } of config.headers[0].headers) {
    res.setHeader(key, value.replace('; upgrade-insecure-requests', ''))
  }
  let file = resolve(root, '.' + (path === '/' ? '/index.html' : path === '/privacy' ? '/privacy.html' : path))
  if (!file.startsWith(root + sep) || !existsSync(file) || !statSync(file).isFile()) {
    res.statusCode = 404
    file = resolve(root, '404.html')
  }
  res.setHeader('Content-Type', types[extname(file)] ?? 'application/octet-stream')
  res.end(readFileSync(file))
}).listen(44172, '127.0.0.1', () => console.log('Marain running at http://127.0.0.1:44172'))
