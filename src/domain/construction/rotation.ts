/** Rotation of the model (R-MOD-2, Appendix A). */
import type { HeadPose } from './types';

/** Row-major 3x3 matrix. */
export type Mat3 = readonly [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];
export type Vec3 = readonly [number, number, number];

export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function mul(a: Mat3, b: Mat3): Mat3 {
  const out: number[] = [];
  for (let i = 0; i < 3; i += 1) {
    for (let j = 0; j < 3; j += 1) {
      out.push(a[3 * i] * b[j] + a[3 * i + 1] * b[3 + j] + a[3 * i + 2] * b[6 + j]);
    }
  }
  return Object.freeze(out) as unknown as Mat3;
}

/** `Rot = Rz(-roll) * Rx(-pitch) * Ry(yaw)`, angles in degrees, exactly as Appendix A. */
export function rotationMatrix(pose: HeadPose): Mat3 {
  const y = degToRad(pose.yaw);
  const p = degToRad(pose.pitch);
  const l = degToRad(pose.roll);
  const cy = Math.cos(y);
  const sy = Math.sin(y);
  const cp = Math.cos(p);
  const sp = Math.sin(p);
  const cr = Math.cos(l);
  const sr = Math.sin(l);
  const ry: Mat3 = [cy, 0, sy, 0, 1, 0, -sy, 0, cy];
  const rx: Mat3 = [1, 0, 0, 0, cp, sp, 0, -sp, cp];
  const rz: Mat3 = [cr, sr, 0, -sr, cr, 0, 0, 0, 1];
  return mul(rz, mul(rx, ry));
}

export function rotate(m: Mat3, v: Vec3): Vec3 {
  return [
    m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
    m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
    m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
  ];
}
