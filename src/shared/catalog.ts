export const games = [
  {
    id: "pet",
    title: "Clawdと触れ合う",
    image: "clawd-nadenade",
    color: "peach",
  },
  {
    id: "find",
    title: "Clawdを探せ",
    image: "clawd-rabbit",
    color: "lavender",
  },
  { id: "hide", title: "Clawdかくれんぼ", image: "clawd-cat", color: "sky" },
  {
    id: "memory",
    title: "Clawd神経衰弱",
    image: "clawd-panda",
    color: "butter",
  },
  { id: "stack", title: "Clawd積み", image: "clawd-dede", color: "sage" },
  {
    id: "launch",
    title: "Clawdのびーる",
    image: "clawd-pinch",
    color: "apricot",
  },
  {
    id: "move",
    title: "Clawdお引っ越し",
    image: "clawd-gunyari",
    color: "mint",
  },
  { id: "dance", title: "Clawdダンス", image: "clawd-dance", color: "rose" },
] as const;
export type GameId = (typeof games)[number]["id"];
export { asset } from "./assets";
