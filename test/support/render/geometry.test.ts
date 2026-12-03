import {
  affineApply,
  affineCompose,
  arc,
  circle,
  cutIntervals,
  distanceToPolyline,
  ellipse,
  partial,
  polylineLength,
  rotation,
  scaleAbout,
  shiftAlongNormal,
  translation,
} from './geometry';

describe('curves', () => {
  it.each([10, 100, 400])('circle chord error is <= 0.05 px at R = %d', (r) => {
    const pts = circle(0, 0, r);
    let worst = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const mid = Math.hypot((a.x + b.x) / 2, (a.y + b.y) / 2);
      worst = Math.max(worst, r - mid);
    }
    expect(worst).toBeLessThanOrEqual(0.05 + 1e-9);
  });

  it('ellipse vertices satisfy the ellipse equation; arc spans its angles', () => {
    for (const p of ellipse(5, 6, 30, 12)) {
      expect(((p.x - 5) / 30) ** 2 + ((p.y - 6) / 12) ** 2).toBeCloseTo(1, 9);
    }
    const a = arc(0, 0, 50, 0, 90);
    expect(a[0].x).toBeCloseTo(50, 9);
    expect(a[a.length - 1].y).toBeCloseTo(50, 9);
    expect(polylineLength(a, false)).toBeCloseTo((Math.PI / 2) * 50, 0);
  });
});

describe('distanceToPolyline', () => {
  const open = [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
  ];
  it('measures the segment interior, the ends and a closed seam', () => {
    expect(distanceToPolyline({ x: 5, y: 3 }, open, false)).toBeCloseTo(3, 12);
    expect(distanceToPolyline({ x: 13, y: 4 }, open, false)).toBeCloseTo(5, 12);
    const square = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
    ];
    expect(distanceToPolyline({ x: -2, y: 5 }, square, true)).toBeCloseTo(2, 12);
    expect(distanceToPolyline({ x: -2, y: 5 }, square, false)).toBeCloseTo(Math.sqrt(29), 9);
  });
});

describe('edits', () => {
  it('shiftAlongNormal on a circle gives a circle of radius r + shift (left of travel = outward)', () => {
    const c = circle(0, 0, 100);
    for (const p of shiftAlongNormal(c, true, 4)) {
      expect(Math.hypot(p.x, p.y)).toBeCloseTo(104, 1);
    }
    for (const p of shiftAlongNormal(c, true, -4)) {
      expect(Math.hypot(p.x, p.y)).toBeCloseTo(96, 1);
    }
  });

  it('shiftAlongNormal moves a straight line by exactly the distance', () => {
    const line = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
    ];
    const shifted = shiftAlongNormal(line, false, 2);
    expect(shifted[0].y).toBeCloseTo(-2, 12); // left of +x with y down is up
    expect(distanceToPolyline(shifted[1], line, false)).toBeCloseTo(2, 12);
  });

  it('scaleAbout scales about the centroid by default', () => {
    const scaled = scaleAbout(circle(10, 20, 50), 1.1);
    for (const p of scaled) expect(Math.hypot(p.x - 10, p.y - 20)).toBeCloseTo(55, 1);
  });

  it('partial and cutIntervals keep the requested arc length', () => {
    const c = circle(0, 0, 100);
    const total = polylineLength(c, true);
    const kept = partial(c, true, 0.6, 40);
    expect(polylineLength(kept, false)).toBeCloseTo(0.6 * total, 6);
    const pieces = cutIntervals(c, true, [
      [0, 100],
      [300, 350],
    ]);
    expect(polylineLength(pieces[0], false)).toBeCloseTo(100, 6);
    expect(polylineLength(pieces[1], false)).toBeCloseTo(50, 6);
    const open = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ];
    expect(polylineLength(partial(open, false, 0.5, 80), false)).toBeCloseTo(20, 9);
  });
});

describe('affine maps', () => {
  it('compose applies the second map first', () => {
    const m = affineCompose(translation(10, 0), rotation(90));
    const p = affineApply(m, { x: 1, y: 0 });
    expect(p.x).toBeCloseTo(10, 12);
    expect(p.y).toBeCloseTo(1, 12);
  });
});
