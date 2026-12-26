export type Frame = readonly [string, number];
export const animations = {
  idle: [
    ["clawd", 2600],
    ["clawd-blink-half", 60],
    ["clawd-blink-closed", 100],
    ["clawd-blink-half", 60],
  ],
  pet: [
    ["clawd-nadenade", 420],
    ["clawd-nadenade-stroke", 420],
  ],
  sleep: [
    ["clawd-sleeping", 1400],
    ["clawd-sleeping-inhale", 1400],
  ],
  drowsy: [["clawd-utouto", 1000]],
  surprise: [
    ["clawd-surprised-crouch", 100],
    ["clawd-surprised-jump", 180],
    ["clawd-surprised", 300],
  ],
  pinch: [
    ["clawd-pinch", 200],
    ["clawd-pinch-sway-left", 300],
    ["clawd-pinch", 200],
    ["clawd-pinch-sway-right", 300],
  ],
  dance: [
    ["clawd-dance", 160],
    ["clawd-dance-left", 220],
    ["clawd-dance", 160],
    ["clawd-dance-right", 220],
  ],
  cry: [
    ["clawd-crying", 450],
    ["clawd-crying-fall-4", 140],
    ["clawd-crying-fall-8", 140],
    ["clawd-crying-reset", 220],
  ],
  loudCry: [
    ["clawd-loudly-crying-flow-1", 110],
    ["clawd-loudly-crying-flow-2", 110],
    ["clawd-loudly-crying-flow-3", 110],
  ],
  cat: [
    ["clawd-cat", 2400],
    ["clawd-cat-blink-half", 60],
    ["clawd-cat-blink-closed", 100],
    ["clawd-cat-blink-half", 60],
  ],
  rabbit: [
    ["clawd-rabbit", 2400],
    ["clawd-rabbit-blink-half", 60],
    ["clawd-rabbit-blink-closed", 100],
    ["clawd-rabbit-blink-half", 60],
  ],
  panda: [
    ["clawd-panda", 2400],
    ["clawd-panda-blink-half", 60],
    ["clawd-panda-blink-closed", 100],
    ["clawd-panda-blink-half", 60],
  ],
} satisfies Record<string, readonly Frame[]>;
export type Animation = keyof typeof animations;
