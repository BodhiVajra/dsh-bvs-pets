#!/usr/bin/env node
// Pack plain media assets (*.webm, *.png, *.jpg, *.jpeg, *.webp) in assets/<id>/
// into an encrypted binary bundle `assets/<id>/pet.pack`.
//
// Usage:
//   node scripts/pack-assets.mjs                         # pack all pets in assets/
//   node scripts/pack-assets.mjs deepseek                # pack one pet
//   node scripts/pack-assets.mjs deepseek --move-raw     # pack and move raw media to tools/raw-assets/deepseek/
//   node scripts/pack-assets.mjs deepseek --from tools/raw-assets/deepseek

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { writePack } from '../lib/pack.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const ASSETS_DIR = path.join(ROOT, 'assets')
const RAW_BACKUP_ROOT = path.join(ROOT, 'tools', 'raw-assets')
const MEDIA_EXTS = new Set(['.webm', '.png', '.jpg', '.jpeg', '.webp'])

function parseArgs(argv) {
  const opts = { petId: null, moveRaw: false, fromDir: null }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--move-raw') opts.moveRaw = true
    else if (arg === '--from') opts.fromDir = argv[++i]
    else if (arg === '-h' || arg === '--help') {
      console.log('usage: node scripts/pack-assets.mjs [petId] [--move-raw] [--from DIR]')
      process.exit(0)
    } else if (!arg.startsWith('-') && !opts.petId) {
      opts.petId = arg
    } else {
      console.error(`unknown argument: ${arg}`)
      process.exit(2)
    }
  }
  return opts
}

function listPetIds() {
  return fs.readdirSync(ASSETS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('.') && !d.name.startsWith('_'))
    .map((d) => d.name)
    .filter((id) => fs.existsSync(path.join(ASSETS_DIR, id, 'pet.json')))
}

function packPet(petId, opts) {
  const destDir = path.join(ASSETS_DIR, petId)
  if (!fs.existsSync(path.join(destDir, 'pet.json'))) {
    throw new Error(`missing pet.json in ${destDir}`)
  }

  const srcDir = opts.fromDir ? path.resolve(opts.fromDir) : destDir
  const names = fs.readdirSync(srcDir)
    .filter((name) => MEDIA_EXTS.has(path.extname(name).toLowerCase()))
    .sort()

  if (names.length === 0) {
    console.log(`[${petId}] no loose media files found in ${srcDir}, skipping`)
    return
  }

  const entries = names.map((name) => ({ name, path: path.join(srcDir, name) }))
  const outPath = path.join(destDir, 'pet.pack')
  writePack(entries, outPath)

  const stat = fs.statSync(outPath)
  console.log(`[${petId}] packed ${entries.length} files -> ${path.relative(ROOT, outPath)} (${(stat.size / 1024 / 1024).toFixed(2)} MB)`)

  if (opts.moveRaw && srcDir === destDir) {
    const backupDir = path.join(RAW_BACKUP_ROOT, petId)
    fs.mkdirSync(backupDir, { recursive: true })
    for (const item of entries) {
      fs.renameSync(item.path, path.join(backupDir, item.name))
    }
    console.log(`[${petId}] moved raw files -> ${path.relative(ROOT, backupDir)}/`)
  }
}

const opts = parseArgs(process.argv.slice(2))
const ids = opts.petId ? [opts.petId] : listPetIds()
if (ids.length === 0) {
  console.error('no pets found under assets/')
  process.exit(1)
}
for (const id of ids) {
  packPet(id, opts)
}
