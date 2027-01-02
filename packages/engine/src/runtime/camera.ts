export interface CameraMoveKey {
  readonly at: number;
  readonly x?: number;
  readonly y?: number;
  readonly s?: number;
  readonly keepScale?: boolean;
  readonly dur?: number;
  readonly ease?: 'inOut' | 'out' | 'slam';
}

export interface CameraShakeKey {
  readonly at: number;
  readonly shake: { readonly amp?: number; readonly dur?: number };
}

export type CameraKey = CameraMoveKey | CameraShakeKey;

export interface CameraState {
  readonly x: number;
  readonly y: number;
  readonly s: number;
}

export const STAGE_SIZE = { width: 1920, height: 1080 } as const;
export const SUBTITLE_SAFE_MAX_Y = 905;

export const clamp = (v: number, lo = 0, hi = 1): number =>
  Math.max(lo, Math.min(hi, v));
export const lerp = (a: number, b: number, k: number): number =>
  a + (b - a) * k;

export const smooth = (a: number, b: number, x: number): number => {
  if (b <= a) return x >= b ? 1 : 0;
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};

export const easeOut = (x: number): number => 1 - Math.pow(1 - clamp(x), 3);

export const easeInOut = (x: number): number => {
  const k = clamp(x);
  return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
};

const easeSlam = (x: number): number => {
  const k = clamp(x);
  return k < 0.55
    ? lerp(0, 1.08, easeOut(k / 0.55))
    : lerp(1.08, 1, easeInOut((k - 0.55) / 0.45));
};

function isShakeKey(key: CameraKey): key is CameraShakeKey {
  return 'shake' in key;
}

/** 算出 `lt` 时刻镜头的中心和缩放。只看 `lt`，不记上一帧的速度。 */
export function evalCameraAt(
  keys: readonly CameraKey[],
  lt: number
): CameraState {
  const cx = STAGE_SIZE.width / 2;
  const cy = STAGE_SIZE.height / 2;
  let state: CameraState = { x: cx, y: cy, s: 1 };
  let jx = 0;
  let jy = 0;

  for (const key of keys) {
    if (lt <= key.at) break;
    if (isShakeKey(key)) {
      const dur = key.shake.dur ?? 0.25;
      const p = (lt - key.at) / dur;
      if (p < 1) {
        const amp = (key.shake.amp ?? 10) * (1 - p);
        jx += amp * Math.sin(p * 47);
        jy += amp * Math.cos(p * 39);
      }
      continue;
    }
    const progress = clamp((lt - key.at) / (key.dur ?? 0.45));
    const factor =
      key.ease === 'slam'
        ? easeSlam(progress)
        : key.ease === 'out'
        ? easeOut(progress)
        : easeInOut(progress);

    state = {
      x: lerp(state.x, key.x ?? cx, factor),
      y: lerp(state.y, key.y ?? cy, factor),
      s: key.keepScale ? state.s : lerp(state.s, key.s ?? 1, factor),
    };
  }

  const clampedS = Math.max(0.5, state.s);
  if (clampedS > 1) {
    const minX = cx / clampedS;
    const maxX = STAGE_SIZE.width - minX;
    const minY = cy / clampedS;
    const maxY = STAGE_SIZE.height - minY;
    return {
      x: clamp(state.x, minX, maxX) - jx / clampedS,
      y: clamp(state.y, minY, maxY) - jy / clampedS,
      s: clampedS,
    };
  }
  return {
    x: state.x - jx / clampedS,
    y: state.y - jy / clampedS,
    s: clampedS,
  };
}

/** 几种现成的镜头运动，节奏都是「停 -> 动 -> 停」。 */
export const cameraPresets = {
  push: (at: number, x: number, y: number, s = 1.24): CameraMoveKey => ({
    at,
    x,
    y,
    s,
    dur: 0.28,
    ease: 'out',
  }),
  pan: (at: number, x: number, y: number, s?: number): CameraMoveKey =>
    s == null
      ? { at, x, y, keepScale: true, dur: 0.3, ease: 'out' }
      : { at, x, y, s, dur: 0.3, ease: 'out' },
  slam: (at: number, x: number, y: number, s = 1.18): CameraMoveKey => ({
    at,
    x,
    y,
    s,
    dur: 0.37,
    ease: 'slam',
  }),
  shake: (at: number, amp = 10, dur = 0.25): CameraShakeKey => ({
    at,
    shake: { amp, dur },
  }),
  back: (at: number, dur = 0.45): CameraMoveKey => ({
    at,
    x: STAGE_SIZE.width / 2,
    y: STAGE_SIZE.height / 2,
    s: 1,
    dur,
    ease: 'out',
  }),
};
