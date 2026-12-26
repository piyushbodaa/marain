import './build.mjs'
import { createServer } from 'node:http'
import { readFileSync, existsSync, statSync } from 'node:fs'
import { extname, resolve, sep } from 'node:path'
import { videoRange } from './js/range.js'

const config = JSON.parse(readFileSync('firebase.json')).hosting
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2',
  '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.json': 'application/json',
  '.txt': 'text/plain', '.xml': 'application/xml', '.mp4': 'video/mp4',
}
const root = resolve('dist')
createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD')
    return res.writeHead(405).end()
  }
  const path = new URL(req.url, 'http://localhost').pathname
  const route = config.redirects.find(r => r.source === path)
  if (route) return res.writeHead(route.type, { Location: route.destination }).end()
  for (const { key, value } of config.headers.filter(h => h.source === '**').flatMap(h => h.headers)) {
    if (key === 'Strict-Transport-Security' || key === 'Cache-Control') continue
    res.setHeader(key, value.replace('; upgrade-insecure-requests', ''))
  }
  let target = path === '/' ? '/index.html' : path
  let file = resolve(root, '.' + target)
  if ((!existsSync(file) || !statSync(file).isFile()) && !extname(target)) {
    const cleanHtml = resolve(root, '.' + target + '.html')
    if (cleanHtml.startsWith(root + sep) && existsSync(cleanHtml) && statSync(cleanHtml).isFile()) {
      file = cleanHtml
    }
  }
  if (!file.startsWith(root + sep) || !existsSync(file) || !statSync(file).isFile()) {
    res.statusCode = 404
    file = resolve(root, '404.html')
  }
  res.setHeader('Content-Type', types[extname(file)] ?? 'application/octet-stream')
  const body = readFileSync(file)
  if (extname(file) === '.mp4') {
    res.setHeader('Accept-Ranges', 'bytes')
    const range = videoRange(req.headers.range, body.length)
    if (range) {
      res.writeHead(range.status, range.headers)
      return res.end(req.method === 'HEAD' || range.status !== 206 ? undefined : body.subarray(range.start, range.end + 1))
    }
  }
  res.setHeader('Content-Length', String(body.length))
  res.end(req.method === 'HEAD' ? undefined : body)
}).listen(44172, '127.0.0.1', () => console.log('Marain running at http://127.0.0.1:44172'))
