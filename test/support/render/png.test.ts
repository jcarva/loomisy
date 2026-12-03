import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';

import { crc32, encodePng, writeDebugPng } from './png';
import type { Page } from './types';

const page: Page = {
  width: 3,
  height: 2,
  data: Uint8Array.from({ length: 3 * 2 * 4 }, (_, i) => (i * 11) % 256),
};

describe('debug PNG writer', () => {
  it('encodes signature, IHDR, valid chunk CRCs and the filtered rows', () => {
    const png = encodePng(page);
    expect(Array.from(png.subarray(0, 8))).toEqual([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);
    const chunks: { type: string; data: Buffer }[] = [];
    let at = 8;
    while (at < png.length) {
      const length = png.readUInt32BE(at);
      const type = png.toString('latin1', at + 4, at + 8);
      const data = png.subarray(at + 8, at + 8 + length);
      expect(png.readUInt32BE(at + 8 + length)).toBe(crc32(png.subarray(at + 4, at + 8 + length)));
      chunks.push({ type, data });
      at += 12 + length;
    }
    expect(chunks.map((c) => c.type)).toEqual(['IHDR', 'IDAT', 'IEND']);
    const ihdr = chunks[0].data;
    expect([ihdr.readUInt32BE(0), ihdr.readUInt32BE(4), ihdr[8], ihdr[9]]).toEqual([3, 2, 8, 6]);
    const raw = inflateSync(chunks[1].data);
    const expected = Buffer.concat([
      Buffer.from([0]),
      Buffer.from(page.data.subarray(0, 12)),
      Buffer.from([0]),
      Buffer.from(page.data.subarray(12, 24)),
    ]);
    expect(Buffer.compare(raw, expected)).toBe(0);
  });

  it('matches the well-known CRC-32 check value', () => {
    expect(crc32(Buffer.from('123456789'))).toBe(0xcbf43926);
  });

  it('writes nothing without RENDER_DEBUG=1, and a file into the chosen dir with it', () => {
    const dir = mkdtempSync(join(tmpdir(), 'loomisy-png-'));
    const saved = { debug: process.env.RENDER_DEBUG, dir: process.env.RENDER_DEBUG_DIR };
    try {
      process.env.RENDER_DEBUG_DIR = dir;
      delete process.env.RENDER_DEBUG;
      expect(writeDebugPng(page, 'case one')).toBeNull();
      expect(readdirSync(dir)).toEqual([]);
      process.env.RENDER_DEBUG = '1';
      const file = writeDebugPng(page, 'case one');
      expect(file).toBe(join(dir, 'case_one.png'));
      expect(existsSync(file!)).toBe(true);
      expect(readFileSync(file!).subarray(1, 4).toString('latin1')).toBe('PNG');
    } finally {
      rmSync(dir, { recursive: true, force: true });
      if (saved.debug === undefined) delete process.env.RENDER_DEBUG;
      else process.env.RENDER_DEBUG = saved.debug;
      if (saved.dir === undefined) delete process.env.RENDER_DEBUG_DIR;
      else process.env.RENDER_DEBUG_DIR = saved.dir;
    }
  });
});
