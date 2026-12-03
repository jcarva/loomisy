import { defaultFace, syntheticInput } from '../../../test/support/construction/synthetic';
import { fitConstruction } from './fit';
import { assertInputShape, assertMode, checkInput } from './validate';
import { LANDMARK_IDS, type ConstructionInput, type Point } from './types';

const base = () => syntheticInput(defaultFace({ yaw: 0, pitch: 0, roll: 0 }));
const s = (i: ConstructionInput) => i.faceSizes[0];
const withLm = (i: ConstructionInput, id: string, p: Point): ConstructionInput => ({
  ...i,
  landmarks: { ...i.landmarks, [id]: p },
});
const noFaceInput = (): ConstructionInput => ({
  image: { width: 1080, height: 1440 },
  faceCount: 0,
  faceSizes: [],
  landmarks: {},
});

/** Input on a 1000 x 1200 image whose L1 to L3 distance is exactly d. */
function withFaceSize(d: number, image = { width: 1000, height: 1200 }): ConstructionInput {
  const cx = image.width / 2;
  const cy = image.height / 2;
  const r = Math.min(image.width, image.height) / 4;
  const i = syntheticInput({ pose: { yaw: 0, pitch: 0, roll: 0 }, c: { x: cx, y: cy }, r, image });
  return withLm(withLm(i, 'L1', { x: cx, y: cy - 100 }), 'L3', { x: cx, y: cy - 100 + d });
}

describe('R-IN-1: assertInputShape', () => {
  it('accepts a valid input and an empty face-count-0 input', () => {
    expect(() => assertInputShape(base())).not.toThrow();
    expect(() => assertInputShape(noFaceInput())).not.toThrow();
  });

  const bad: [string, (i: ConstructionInput) => ConstructionInput][] = [
    ['image width 0', (i) => ({ ...i, image: { width: 0, height: 10 } })],
    ['image height NaN', (i) => ({ ...i, image: { width: 10, height: NaN } })],
    ['faceCount fractional', (i) => ({ ...i, faceCount: 1.5 })],
    ['faceCount negative', (i) => ({ ...i, faceCount: -1 })],
    ['sizes length differs', (i) => ({ ...i, faceSizes: [100, 50] })],
    ['face size 0', (i) => ({ ...i, faceSizes: [0] })],
    ['face size NaN', (i) => ({ ...i, faceSizes: [NaN] })],
    ['sizes not sorted', (i) => ({ ...i, faceCount: 2, faceSizes: [50, 100] })],
    ['confidence value NaN', (i) => ({ ...i, confidence: { value: NaN, threshold: 0.5 } })],
    [
      'confidence threshold Infinity',
      (i) => ({ ...i, confidence: { value: 1, threshold: Infinity } }),
    ],
  ];
  it.each(bad)('throws for %s', (_name, mutate) => {
    expect(() => assertInputShape(mutate(base()))).toThrow(RangeError);
    expect(() => checkInput(mutate(base()))).toThrow(RangeError);
  });

  it('throws for an unknown proportion mode', () => {
    expect(() => assertMode('best')).toThrow(RangeError);
    expect(() => fitConstruction(base(), { proportionMode: 'best' as never })).toThrow(RangeError);
  });
});

describe('R-IN-2: landmarks', () => {
  it('LANDMARK_IDS is L1 to L18 in order', () => {
    expect([...LANDMARK_IDS]).toEqual(Array.from({ length: 18 }, (_, k) => `L${k + 1}`));
  });

  it.each([...LANDMARK_IDS])('a missing %s gives FACE_UNCLEAR', (id) => {
    const i = base();
    const lm: Partial<Record<string, Point>> = { ...i.landmarks };
    delete lm[id];
    expect(checkInput({ ...i, landmarks: lm })).toBe('FACE_UNCLEAR');
  });
});

describe('R-IN-4: extra cases', () => {
  it('one clear main face (second face under half) is accepted', () => {
    const i = base();
    expect(checkInput({ ...i, faceCount: 2, faceSizes: [s(i), 0.49 * s(i)] })).toBeNull();
  });

  it('the size check uses the landmarks of the used face, not faceSizes[0]', () => {
    const i = withFaceSize(100);
    expect(checkInput({ ...i, faceSizes: [1000] })).toBe('FACE_TOO_SMALL');
    const ok = withFaceSize(400);
    expect(checkInput({ ...ok, faceSizes: [10] })).toBeNull();
  });
});

describe('R-IN-5 / R-DET-3: boundary table (limit, +-1e-10 accepted, 1e-6 rejected)', () => {
  const edge = (reject: string | null, make: (delta: number) => ConstructionInput, outward = 1) => {
    expect(checkInput(make(0))).toBeNull();
    expect(checkInput(make(outward * -1e-10))).toBeNull();
    expect(checkInput(make(outward * 1e-10))).toBeNull();
    expect(checkInput(make(outward * 1e-6))).toBe(reject);
  };

  it('MIN_FACE_PX: distance 150', () => {
    // shorter side 700 keeps the fraction limit (140) below 150
    const img = { width: 700, height: 800 };
    expect(checkInput(withFaceSize(150, img))).toBeNull();
    expect(checkInput(withFaceSize(150 - 1e-10, img))).toBeNull();
    expect(checkInput(withFaceSize(150 + 1e-6, img))).toBeNull();
    expect(checkInput(withFaceSize(150 - 1e-6, img))).toBe('FACE_TOO_SMALL');
  });

  it('MIN_FACE_FRACTION: 0.2 of the shorter side', () => {
    expect(checkInput(withFaceSize(200))).toBeNull();
    expect(checkInput(withFaceSize(200 - 1e-10))).toBeNull();
    expect(checkInput(withFaceSize(200 - 1e-6))).toBe('FACE_TOO_SMALL');
  });

  it('image edges are inclusive: x = 0, x = width, y = 0, y = height', () => {
    const i = base();
    const { width, height } = i.image;
    edge('FACE_CUT_OFF', (d) => withLm(i, 'L4', { x: 0 - d, y: 500 }));
    edge('FACE_CUT_OFF', (d) => withLm(i, 'L4', { x: width + d, y: 500 }));
    edge('FACE_CUT_OFF', (d) => withLm(i, 'L4', { x: 500, y: 0 - d }));
    edge('FACE_CUT_OFF', (d) => withLm(i, 'L4', { x: 500, y: height + d }));
  });

  it('confidence: value = threshold is accepted', () => {
    const i = base();
    const make = (d: number): ConstructionInput => ({
      ...i,
      confidence: { value: 0.6 - d, threshold: 0.6 },
    });
    edge('FACE_UNCLEAR', make);
  });

  it('MULTIPLE_FACES: exactly half rejects, below half accepts', () => {
    const i = base();
    const mk = (second: number): ConstructionInput => ({
      ...i,
      faceCount: 2,
      faceSizes: [400, second],
    });
    expect(checkInput(mk(200))).toBe('MULTIPLE_FACES');
    expect(checkInput(mk(200 - 1e-10))).toBe('MULTIPLE_FACES'); // within EPS counts as half
    expect(checkInput(mk(200 + 1e-6))).toBe('MULTIPLE_FACES');
    expect(checkInput(mk(200 - 1e-6))).toBeNull();
  });
});
