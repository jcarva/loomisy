import { Buffer } from 'node:buffer';
// Exports the Android bundle to a temp dir and checks that it is a Hermes bytecode bundle.
import { execFileSync } from 'node:child_process';
import { mkdtemp, open, readdir, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Hermes bytecode starts with this 64-bit magic number, stored little-endian.
const HERMES_MAGIC = 0x1f1903c103bc1fc6n;

// The synthetic page renderer (test/support/render) writes this literal into every result, so a
// bundle that contains the module contains these bytes. Keep in sync with RENDERER_SENTINEL in
// test/support/render/render.ts. Test code must never ship (LM-023). This check catches the
// renderer through render()/index only; the lint zone and the text scan in isolation.test.ts are
// the guards for the other modules.
const RENDERER_SENTINEL = 'loomisy-test-renderer';

async function readMagic(file) {
  const handle = await open(file, 'r');
  try {
    const buffer = Buffer.alloc(8);
    await handle.read(buffer, 0, 8, 0);
    return buffer.readBigUInt64LE(0);
  } finally {
    await handle.close();
  }
}

const out = await mkdtemp(join(tmpdir(), 'loomisy-export-'));
try {
  execFileSync('npx', ['expo', 'export', '--platform', 'android', '--output-dir', out], {
    stdio: 'inherit',
    env: { ...process.env, EXPO_NO_TELEMETRY: '1', EXPO_OFFLINE: '1', CI: '1' },
  });
  const jsDir = join(out, '_expo/static/js/android');
  const bundles = (await readdir(jsDir)).filter((f) => f.endsWith('.hbc'));
  if (bundles.length === 0) throw new Error(`No Hermes bytecode (.hbc) bundle in ${jsDir}`);
  for (const file of bundles) {
    const { size } = await stat(join(jsDir, file));
    if (size === 0) throw new Error(`Empty bundle: ${file}`);
    const magic = await readMagic(join(jsDir, file));
    if (magic !== HERMES_MAGIC) {
      throw new Error(
        `${file} does not start with the Hermes magic number (got 0x${magic.toString(16)})`,
      );
    }
    if ((await readFile(join(jsDir, file))).includes(RENDERER_SENTINEL)) {
      throw new Error(
        `${file} contains the test renderer sentinel "${RENDERER_SENTINEL}": test code is in the production bundle`,
      );
    }
    console.log(`Hermes bundle ${file}: ${(size / 1024).toFixed(0)} KiB`);
  }
  await stat(join(out, 'metadata.json'));
  console.log('Bundle export check passed.');
} finally {
  await rm(out, { recursive: true, force: true });
}
