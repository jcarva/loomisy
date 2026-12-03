import { EVALUATION_CONSTANTS as K } from '../constants';
import { distanceToPolyline } from '../../../../test/support/render';
import type { RenderResult } from '../../../../test/support/render';
import { renderScene } from '../../../../test/support/evaluation/ink-scenes';
import { background } from './background';
import { darkness, noiseEstimate } from './darkness';
import { extractInk } from './extract';
import { inkMap } from './hysteresis';
import { exceedsShare, micro } from './int';
import { luma } from './luma';
import { inkSizes } from './sizes';
import type { InkExtraction } from './types';

const cache = new Map<string, InkExtraction>();
function extract(name: string): InkExtraction {
  let hit = cache.get(name);
  if (!hit) {
    hit = extractInk(renderScene(name).page);
    cache.set(name, hit);
  }
  return hit;
}

/** The ink map before wide-mark removal (stages only). */
function rawInk(name: string): Uint8Array {
  const { page } = renderScene(name);
  const s = inkSizes(page.width, page.height);
  const Y = luma(page.data, page.width * page.height);
  const D = darkness(Y, background(Y, s));
  const noise = noiseEstimate(D, s);
  return inkMap(D, noise.tLow, noise.tHigh, s);
}

/** Share of 1 px samples along the truth polylines of a line with a skeleton pixel within `tol`. */
function coverage(name: string, id: string, tol: number): number {
  const { truth, page } = renderScene(name);
  const e = extract(name);
  let hit = 0;
  let total = 0;
  for (const poly of truth.lines[id]) {
    const edges = poly.closed ? poly.points.length : poly.points.length - 1;
    for (let k = 0; k < edges; k++) {
      const a = poly.points[k];
      const b = poly.points[(k + 1) % poly.points.length];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      for (let t = 0; t < len; t++) {
        const x = Math.floor(a.x + ((b.x - a.x) * t) / len);
        const y = Math.floor(a.y + ((b.y - a.y) * t) / len);
        if (x < 0 || y < 0 || x >= page.width || y >= page.height) continue;
        total++;
        if (e.outer.dist2[y * page.width + x] <= tol * tol) hit++;
      }
    }
  }
  return hit / total;
}

const inkCount = (e: InkExtraction) => e.ink.reduce((a, b) => a + b, 0);

describe('AC-EV-20 (stage): the numbers the rejection checks read', () => {
  const short = 1131;

  it('blank page with grain: skeleton under INK_MIN_FRAC, paper fine, not clipped', () => {
    const e = extract('blank-grain3-a4');
    expect(e.skeletonLength * 1_000_000).toBeLessThan(micro(K.INK_MIN_FRAC) * short);
    expect(e.paperLevel).toBeGreaterThanOrEqual(K.PAPER_MIN);
    expect(exceedsShare(e.clippedPixels, e.interiorPixels, micro(K.CLIP_MAX))).toBe(false);
  });

  it('uniform grey 20: paper level under PAPER_MIN and no skeleton', () => {
    const e = extract('grey20-a4');
    expect(e.paperLevel).toBe(20);
    expect(e.paperLevel).toBeLessThan(K.PAPER_MIN);
    expect(e.skeletonLength).toBe(0);
  });

  it('30 % clipped: clipped share over CLIP_MAX', () => {
    const e = extract('clipped30-a4');
    expect(exceedsShare(e.clippedPixels, e.interiorPixels, micro(K.CLIP_MAX))).toBe(true);
    expect(Math.abs(e.clippedPixels - 0.3 * e.interiorPixels)).toBeLessThan(
      0.01 * 0.3 * e.interiorPixels,
    );
  });
});

describe('AC-EV-25 (b), (c) (stage): shaded patches', () => {
  const width = 1131;
  const patch = (r: RenderResult) => r.truth.markAreas.patch;
  const removedOf = (name: string) => {
    const raw = rawInk(name);
    const e = extract(name);
    return raw.map((v, i) => (v === 1 && e.ink[i] === 0 ? 1 : 0));
  };
  // Distance from a pixel to the patch mask's bounding box (the patch is axis-aligned).
  const boxes = new Map<RenderResult, [number, number, number, number]>();
  const near = (r: RenderResult, i: number, px: number) => {
    let box = boxes.get(r);
    if (!box) {
      const mask = patch(r).mask;
      box = [Infinity, Infinity, -1, -1];
      for (let k = 0; k < mask.length; k++) {
        if (mask[k] === 0) continue;
        const x = k % width;
        const y = Math.floor(k / width);
        box = [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)];
      }
      boxes.set(r, box);
    }
    const x = i % width;
    const y = Math.floor(i / width);
    return (
      Math.hypot(Math.max(box[0] - x, 0, x - box[2]), Math.max(box[1] - y, 0, y - box[3])) <= px
    );
  };

  describe('patch-a4 (b)', () => {
    const r = renderScene('patch-a4');
    const e = extract('patch-a4');
    const removed = removedOf('patch-a4');
    const area = patch(r).area;
    const inMask = removed.reduce((a, v, i) => a + (v === 1 && patch(r).mask[i] === 1 ? 1 : 0), 0);

    it('removes the patch: wideArea and the removed pixels in the mask are at least 75 % of its area', () => {
      // A disc rule leaves the corners of a square, so the criterion is 75 % (AC-EV-25 b).
      expect(e.wideArea).toBeGreaterThanOrEqual(0.75 * area);
      expect(inMask).toBeGreaterThanOrEqual(0.75 * area);
      expect(removed.reduce((a, v) => a + v, 0)).toBe(e.wideArea);
      console.log(
        `AC-EV-25 b: wideArea ${e.wideArea}, in mask ${inMask}, area ${area}, share ${(e.wideArea / area).toFixed(3)}`,
      );
    });

    it('removes nothing farther than 2 px from the patch', () => {
      let far = 0;
      for (let i = 0; i < removed.length; i++) if (removed[i] === 1 && !near(r, i, 2)) far++;
      expect(far).toBe(0);
    });

    it('keeps the touched ball line (skeleton within 2 px at 95 % of its samples)', () => {
      expect(coverage('patch-a4', 'ball', 2)).toBeGreaterThanOrEqual(0.95);
    });
  });

  describe('patch-join-a4 (c)', () => {
    const rb = renderScene('patch-a4');
    const rc = renderScene('patch-join-a4');
    const removedB = removedOf('patch-a4');
    const removedC = removedOf('patch-join-a4');
    const raw = rawInk('patch-join-a4');
    const join = rc.truth.lines.join[0].points;
    const other = rc.truth.lines.other[0].points;
    const attach = join[0];
    const joinWidth = rc.truth.strokeWidths.join;
    const otherWidth = rc.truth.strokeWidths.other;
    const floorPx = Math.ceil(K.WIDE_FLOOR_FRAC * 1131);

    const inZone = (i: number) => {
      const p = { x: (i % width) + 0.5, y: Math.floor(i / width) + 0.5 };
      return Math.hypot(p.x - attach.x, p.y - attach.y) <= floorPx;
    };
    const px = (i: number) => ({ x: (i % width) + 0.5, y: Math.floor(i / width) + 0.5 });
    const onJoin = (i: number) => distanceToPolyline(px(i), join, false) <= joinWidth / 2 + 1.5;
    const onOther = (i: number) => distanceToPolyline(px(i), other, false) <= otherWidth / 2 + 1.5;

    it('keeps the other line and joining stroke outside the joint zone', () => {
      let otherRemoved = 0;
      let joinRemoved = 0;
      let joinInkOutside = 0;
      for (let i = 0; i < removedC.length; i++) {
        if (inZone(i)) continue;
        // The patch and its anti-aliased ring are not the joining stroke or the other line.
        const inPatch = patch(rc).mask[i] === 1 || near(rc, i, 1);
        if (raw[i] === 1 && onJoin(i)) joinInkOutside++;
        if (removedC[i] === 0 || inPatch) continue;
        if (onOther(i)) otherRemoved++;
        if (onJoin(i)) joinRemoved++;
      }
      console.log(
        `AC-EV-25 c: outside the joint zone, joining ink ${joinInkOutside}, removed join ${joinRemoved}, removed other ${otherRemoved}`,
      );
      expect(joinInkOutside).toBeGreaterThan(0);
      expect(otherRemoved).toBe(0);
      expect(joinRemoved).toBe(0);
    });

    it('differs from (b) only inside the patch or the joint zone', () => {
      let outside = 0;
      let differ = 0;
      for (let i = 0; i < removedB.length; i++) {
        if (removedB[i] === removedC[i]) continue;
        differ++;
        // The patch's anti-aliased edge ring (1 px outside the exact mask) belongs to the patch.
        if (!patch(rb).mask[i] && !near(rb, i, 1) && !inZone(i)) outside++;
      }
      console.log(
        `AC-EV-25 c: removed b ${removedB.reduce((a, v) => a + v, 0)}, c ${removedC.reduce((a, v) => a + v, 0)}, differing ${differ}, exactly equal ${differ === 0}`,
      );
      expect(outside).toBe(0);
    });
  });
});

describe('AC-EV-25 (a) (stage): thick strokes', () => {
  it('marker-3mm-a4: the drawing is kept (skeleton follows every line)', () => {
    const e = extract('marker-3mm-a4');
    expect(e.wideArea).toBe(0);
    for (const id of ['ball', 'centre', 'brow', 'jaw']) {
      expect(coverage('marker-3mm-a4', id, 3)).toBeGreaterThanOrEqual(0.9);
    }
  });
});

describe('AC-EV-49 (stage): grain does not multiply ink', () => {
  const lines = ['ball', 'centre', 'brow', 'jaw', 'side', 'ear'];
  const n0 = inkCount(extract('faint-012-a4'));

  it.each(['grain3-faint-a4', 'grain6-faint-a4'])(
    '%s keeps ink pixels within 1.5 x the grain-free page',
    (name) => {
      const n = inkCount(extract(name));
      console.log(`${name}: ink ${n} vs ${n0} (${(n / n0).toFixed(3)} x)`);
      expect(2 * n).toBeLessThanOrEqual(3 * n0);
    },
  );

  it.each(['faint-012-a4', 'grain3-faint-a4', 'grain6-faint-a4'])(
    '%s: every line has a skeleton within 3 px at 90 % of its samples',
    (name) => {
      const shares = lines.map((id) => `${id} ${coverage(name, id, 3).toFixed(3)}`);
      console.log(`${name}: ${shares.join(', ')}`);
      for (const id of lines) expect(coverage(name, id, 3)).toBeGreaterThanOrEqual(0.9);
    },
  );
});
