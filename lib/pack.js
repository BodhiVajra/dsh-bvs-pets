// Binary asset pack reader/writer for dsh-bvs-pets.
//
// Format (v1):
//   [0..8)                  Magic "DSHPET01"
//   [8..24)                 16-byte IV for index decryption
//   [24..28)                UInt32BE encrypted index length (indexLen)
//   [28..28+indexLen)       AES-256-CTR encrypted JSON index:
//                             { v: 1, files: { [name]: { offset, size, iv } } }
//   [28+indexLen..EOF)      Concatenated AES-256-CTR encrypted file payloads
//
// AES-CTR allows O(1) random-access seeking for HTTP Range requests without
// buffering or decrypting whole videos in memory.

import crypto from 'node:crypto'
import fs from 'node:fs'
import { Transform } from 'node:stream'

const MAGIC = Buffer.from('DSHPET01', 'ascii')
const HEADER_LEN = 28

// Key derivation material (keeps the pack non-plaintext on disk).
const KEY_PARTS = [
  'dsh-bvs-pets',
  'asset-pack-v1',
  '7e4c9a21f0b83d65',
  'bodhivajra',
]
const PACK_KEY = crypto.createHash('sha256').update(KEY_PARTS.join(':')).digest()

const indexCache = new Map()

/** Increment a 128-bit big-endian counter buffer by `blocks` (non-negative integer). */
function addCounter(iv, blocks) {
  const out = Buffer.from(iv)
  let carry = BigInt(blocks)
  for (let i = out.length - 1; i >= 0 && carry > 0n; i -= 1) {
    const sum = BigInt(out[i]) + (carry & 0xffn)
    out[i] = Number(sum & 0xffn)
    carry = (carry >> 8n) + (sum >> 8n)
  }
  return out
}

/**
 * Read and cache the parsed index of a `pet.pack` file.
 * Returns `{ dataOffset, files }` or `null` if missing/invalid.
 */
export function readPackIndex(packPath) {
  let stat
  try {
    stat = fs.statSync(packPath)
  } catch {
    indexCache.delete(packPath)
    return null
  }
  if (!stat.isFile() || stat.size < HEADER_LEN) return null

  const cached = indexCache.get(packPath)
  if (cached && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size) {
    return cached.index
  }

  let fd
  try {
    fd = fs.openSync(packPath, 'r')
    const header = Buffer.alloc(HEADER_LEN)
    if (fs.readSync(fd, header, 0, HEADER_LEN, 0) !== HEADER_LEN) return null
    if (!header.subarray(0, 8).equals(MAGIC)) return null

    const indexIv = header.subarray(8, 24)
    const indexLen = header.readUInt32BE(24)
    if (indexLen === 0 || HEADER_LEN + indexLen > stat.size) return null

    const encIndex = Buffer.alloc(indexLen)
    if (fs.readSync(fd, encIndex, 0, indexLen, HEADER_LEN) !== indexLen) return null

    const decipher = crypto.createDecipheriv('aes-256-ctr', PACK_KEY, indexIv)
    const rawJson = Buffer.concat([decipher.update(encIndex), decipher.final()]).toString('utf8')
    const parsed = JSON.parse(rawJson)
    if (!parsed || parsed.v !== 1 || !parsed.files || typeof parsed.files !== 'object') return null

    const dataOffset = HEADER_LEN + indexLen
    const files = Object.create(null)
    for (const [name, meta] of Object.entries(parsed.files)) {
      if (!meta || typeof meta !== 'object') continue
      const offset = Number(meta.offset)
      const size = Number(meta.size)
      if (!Number.isInteger(offset) || offset < 0) continue
      if (!Number.isInteger(size) || size < 0) continue
      if (dataOffset + offset + size > stat.size) continue
      if (typeof meta.iv !== 'string' || !/^[0-9a-f]{32}$/i.test(meta.iv)) continue
      files[name] = { offset, size, iv: Buffer.from(meta.iv, 'hex') }
    }

    const index = { dataOffset, files }
    indexCache.set(packPath, { mtimeMs: stat.mtimeMs, size: stat.size, index })
    return index
  } catch {
    return null
  } finally {
    if (fd !== undefined) {
      try { fs.closeSync(fd) } catch {}
    }
  }
}

/**
 * Create a readable stream yielding decrypted bytes `[start, end]` (inclusive)
 * for one entry inside a pack file.
 */
export function createPackReadStream(packPath, dataOffset, entry, start, end) {
  const blockOffset = Math.floor(start / 16)
  const leadingDiscard = start % 16
  const alignedStart = start - leadingDiscard

  const fileStart = dataOffset + entry.offset + alignedStart
  const fileEnd = dataOffset + entry.offset + end

  const counterIv = addCounter(entry.iv, blockOffset)
  const rawStream = fs.createReadStream(packPath, { start: fileStart, end: fileEnd })
  const decipher = crypto.createDecipheriv('aes-256-ctr', PACK_KEY, counterIv)

  let toDrop = leadingDiscard
  const trimmer = new Transform({
    transform(chunk, _enc, cb) {
      if (toDrop > 0) {
        if (chunk.length <= toDrop) {
          toDrop -= chunk.length
          return cb()
        }
        const sliced = chunk.subarray(toDrop)
        toDrop = 0
        return cb(null, sliced)
      }
      cb(null, chunk)
    },
  })

  rawStream.on('error', (err) => trimmer.destroy(err))
  decipher.on('error', (err) => trimmer.destroy(err))
  trimmer.on('close', () => {
    rawStream.destroy()
    decipher.destroy()
  })

  rawStream.pipe(decipher).pipe(trimmer)
  return trimmer
}

/**
 * Build a `pet.pack` file from an array of `{ name, path }` items.
 */
export function writePack(entries, outputPath) {
  const filesMeta = {}
  const encryptedPayloads = []
  let cursor = 0

  for (const item of entries) {
    const plain = fs.readFileSync(item.path)
    const iv = crypto.randomBytes(16)
    const cipher = crypto.createCipheriv('aes-256-ctr', PACK_KEY, iv)
    const enc = Buffer.concat([cipher.update(plain), cipher.final()])
    filesMeta[item.name] = {
      offset: cursor,
      size: plain.length,
      iv: iv.toString('hex'),
    }
    encryptedPayloads.push(enc)
    cursor += enc.length
  }

  const indexJson = Buffer.from(JSON.stringify({ v: 1, files: filesMeta }), 'utf8')
  const indexIv = crypto.randomBytes(16)
  const indexCipher = crypto.createCipheriv('aes-256-ctr', PACK_KEY, indexIv)
  const encIndex = Buffer.concat([indexCipher.update(indexJson), indexCipher.final()])

  const header = Buffer.alloc(HEADER_LEN)
  MAGIC.copy(header, 0)
  indexIv.copy(header, 8)
  header.writeUInt32BE(encIndex.length, 24)

  const tmpPath = `${outputPath}.${process.pid}.tmp`
  const fd = fs.openSync(tmpPath, 'w')
  try {
    fs.writeSync(fd, header)
    fs.writeSync(fd, encIndex)
    for (const chunk of encryptedPayloads) {
      fs.writeSync(fd, chunk)
    }
  } finally {
    fs.closeSync(fd)
  }
  fs.renameSync(tmpPath, outputPath)
  indexCache.delete(outputPath)
}
