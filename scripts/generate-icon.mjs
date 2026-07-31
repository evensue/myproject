import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import zlib from 'zlib'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const size = 512
const outDir = path.join(__dirname, '../build')
const publicDir = path.join(__dirname, '../public')

function crc32(buf) {
  let c = ~0
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i]
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? (0xedb88320 ^ (c >>> 1)) : c >>> 1
    }
  }
  return ~c >>> 0
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii')
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const crcBuf = Buffer.alloc(4)
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0)
  return Buffer.concat([len, typeBuf, data, crcBuf])
}

function createPng() {
  const raw = Buffer.alloc((size * 4 + 1) * size)
  const cx = size / 2
  const cy = size / 2

  for (let y = 0; y < size; y += 1) {
    const row = y * (size * 4 + 1)
    raw[row] = 0
    for (let x = 0; x < size; x += 1) {
      const i = row + 1 + x * 4
      const dx = x - cx
      const dy = y - cy
      const dist = Math.sqrt(dx * dx + dy * dy)
      const edge = size * 0.46

      // Deep teal disc with warm sand pin tip
      if (dist > edge) {
        raw[i] = 0
        raw[i + 1] = 0
        raw[i + 2] = 0
        raw[i + 3] = 0
        continue
      }

      const t = dist / edge
      const r = Math.round(15 + (20 - 15) * t)
      const g = Math.round(118 + (184 - 118) * (1 - t))
      const b = Math.round(110 + (166 - 110) * (1 - t))

      // Inner route arc
      const angle = Math.atan2(dy, dx)
      const onArc =
        dist > edge * 0.28 &&
        dist < edge * 0.72 &&
        angle > -2.2 &&
        angle < 0.8

      if (onArc) {
        raw[i] = 243
        raw[i + 1] = 235
        raw[i + 2] = 224
        raw[i + 3] = 255
      } else {
        raw[i] = r
        raw[i + 1] = g
        raw[i + 2] = b
        raw[i + 3] = 255
      }

      // Center marker
      if (dist < edge * 0.16) {
        raw[i] = 11
        raw[i + 1] = 31
        raw[i + 2] = 42
        raw[i + 3] = 255
      }
    }
  }

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0

  const compressed = zlib.deflateSync(raw)
  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', compressed),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

fs.mkdirSync(outDir, { recursive: true })
fs.mkdirSync(publicDir, { recursive: true })
const png = createPng()
fs.writeFileSync(path.join(outDir, 'icon.png'), png)
fs.writeFileSync(path.join(publicDir, 'icon.png'), png)
console.log('Generated build/icon.png and public/icon.png')
