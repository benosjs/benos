import { deflateSync } from 'node:zlib'
import type { Bitmap } from './render.js'
import { must } from './must.js'

// PNG writing for Node, used at build time. In the browser, draw the bitmap to a
// canvas instead and let the browser encode it.

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

function chunk(type: string, data: Uint8Array): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  let crc = 0xffffffff
  for (const byte of body)
    crc = must(CRC_TABLE[(crc ^ byte) & 0xff]) ^ (crc >>> 8)
  const out = Buffer.alloc(body.length + 8)
  out.writeUInt32BE(data.length, 0)
  body.copy(out, 4)
  out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, body.length + 4)
  return out
}

/** Encodes a bitmap as a PNG file with transparency. */
export function encodePng(bitmap: Bitmap): Buffer {
  const stride = bitmap.width * 4
  const raw = Buffer.alloc((stride + 1) * bitmap.height)
  for (let y = 0; y < bitmap.height; y++) {
    // Each row starts with a filter byte; 0 means the row is stored as it is.
    raw.set(
      bitmap.data.subarray(y * stride, (y + 1) * stride),
      y * (stride + 1) + 1,
    )
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(bitmap.width, 0)
  header.writeUInt32BE(bitmap.height, 4)
  header.set([8, 6, 0, 0, 0], 8) // 8 bits per channel, RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', new Uint8Array(0)),
  ])
}
