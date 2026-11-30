#!/usr/bin/env node
// Local preview server for dsh-bvs-pets (serves preview.html + decrypted pet assets).
// Usage: node scripts/preview.mjs [port]

import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import host from '../lib/index.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PREVIEW_HTML = path.join(ROOT, 'assets', 'preview.html')
const PORT = Number(process.argv[2] || 8765)

let pluginHandler = null
host.apply({
  effect() { return () => {} },
  on() { return () => {} },
  inject(_deps, cb) {
    cb({ webServer: { register(route) { pluginHandler = route.handler; return () => {} } } })
    return () => {}
  },
})

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0]
  if (urlPath === '/' || urlPath === '/preview.html') {
    const html = fs.readFileSync(PREVIEW_HTML)
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Length': html.length })
    return res.end(html)
  }
  if (urlPath.startsWith('/dsh-bvs-pets/') && pluginHandler) {
    return pluginHandler(req, res)
  }
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
  res.end('Not Found')
})

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Preview server running at http://127.0.0.1:${PORT}/preview.html`)
})
