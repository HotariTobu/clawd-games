import { variationBag } from "../../shared/variations";

export const shapes = [
  { image: "clawd", crop: [16, 59, 144, 144], width: 94, height: 62 },
  { image: "clawd-gunyari", crop: [16, 67, 144, 144], width: 122, height: 48 },
  { image: "clawd-de", crop: [16, 25, 144, 144], width: 68, height: 88 },
  { image: "clawd-dede", crop: [26, 16, 134, 144], width: 48, height: 112 },
  { image: "clawd-cat", crop: [16, 27, 144, 144], width: 90, height: 82 },
  { image: "clawd-rabbit", crop: [16, 16, 144, 144], width: 76, height: 76 },
  { image: "clawd-panda", crop: [16, 30, 144, 144], width: 102, height: 91 },
  { image: "clawd-limited", crop: [16, 59, 144, 144], width: 106, height: 70 },
  { image: "clawd-chained", crop: [16, 59, 144, 144], width: 100, height: 66 },
  { image: "clawd-squished", crop: [16, 16, 144, 144], width: 58, height: 58 },
  { image: "clawd-crying", crop: [16, 59, 144, 144], width: 94, height: 62 },
  { image: "clawd-dance", crop: [24, 47, 136, 144], width: 84, height: 73 },
  { image: "clawd-guriguri", crop: [16, 59, 144, 144], width: 104, height: 69 },
  { image: "clawd-in-hands", crop: [16, 16, 144, 144], width: 96, height: 96 },
  {
    image: "clawd-in-the-mirror-room",
    crop: [16, 16, 144, 144],
    width: 96,
    height: 96,
  },
  { image: "clawd-kokoshnik", crop: [17, 16, 143, 144], width: 88, height: 89 },
  {
    image: "clawd-loudly-crying",
    crop: [16, 59, 144, 144],
    width: 94,
    height: 62,
  },
  { image: "clawd-love", crop: [16, 37, 144, 144], width: 94, height: 79 },
  { image: "clawd-nadenade", crop: [16, 19, 144, 144], width: 94, height: 92 },
  {
    image: "clawd-noyounamono",
    crop: [16, 19, 144, 144],
    width: 100,
    height: 98,
  },
  {
    image: "clawd-palm-sized",
    crop: [16, 32, 144, 144],
    width: 96,
    height: 84,
  },
  { image: "clawd-pinch", crop: [16, 16, 144, 144], width: 82, height: 82 },
  { image: "clawd-sleeping", crop: [16, 36, 144, 144], width: 104, height: 88 },
  { image: "clawd-surprised", crop: [16, 59, 144, 144], width: 94, height: 62 },
  { image: "clawd-utouto", crop: [16, 59, 144, 144], width: 94, height: 62 },
] as const;
export type Shape = {
  image: (typeof shapes)[number]["image"];
  crop: readonly [number, number, number, number];
  width: number;
  height: number;
  mirrored?: boolean;
};

export function stackPieces(random = Math.random) {
  const draw = variationBag(shapes, random);
  return (): Shape => {
    const shape = draw();
    const scale = 0.8 + random() * 0.4;
    return {
      ...shape,
      width: shape.width * scale,
      height: shape.height * scale,
      mirrored: random() < 0.5,
    };
  };
}
