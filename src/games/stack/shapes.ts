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
] as const;
export type Shape = (typeof shapes)[number];
