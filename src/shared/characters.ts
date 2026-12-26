import type { Animation } from "./animations";
export type Motion = "breathe" | "sway" | "squeeze" | "bob" | "shiver" | "doze";
export type Character = {
  image: string;
  motion: Motion;
  animation?: Animation;
  walk: boolean;
  hide?: boolean;
  meadow?: boolean;
};
export const characters: readonly Character[] = [
  {
    image: "clawd",
    motion: "breathe",
    animation: "idle",
    walk: true,
    hide: true,
    meadow: true,
  },
  {
    image: "clawd-cat",
    motion: "breathe",
    animation: "cat",
    walk: true,
    hide: true,
    meadow: true,
  },
  {
    image: "clawd-rabbit",
    motion: "bob",
    animation: "rabbit",
    walk: true,
    hide: true,
    meadow: true,
  },
  {
    image: "clawd-panda",
    motion: "breathe",
    animation: "panda",
    walk: true,
    hide: true,
    meadow: true,
  },
  {
    image: "clawd-dance",
    motion: "sway",
    animation: "dance",
    walk: false,
    meadow: true,
  },
  {
    image: "clawd-sleeping",
    motion: "doze",
    animation: "sleep",
    walk: false,
    meadow: true,
  },
  { image: "clawd-utouto", motion: "doze", walk: false, meadow: true },
  { image: "clawd-gunyari", motion: "squeeze", walk: false, meadow: true },
  { image: "clawd-de", motion: "sway", walk: true, hide: true, meadow: true },
  { image: "clawd-dede", motion: "sway", walk: true, hide: true, meadow: true },
  {
    image: "clawd-kokoshnik",
    motion: "bob",
    walk: true,
    hide: true,
    meadow: true,
  },
  {
    image: "clawd-crying",
    motion: "shiver",
    animation: "cry",
    walk: false,
    meadow: true,
  },
  { image: "clawd-chained", motion: "shiver", walk: false, meadow: true },
  { image: "clawd-guriguri", motion: "squeeze", walk: false },
  { image: "clawd-in-the-mirror-room", motion: "sway", walk: false },
  { image: "clawd-limited", motion: "breathe", walk: false, meadow: true },
  { image: "clawd-palm-sized", motion: "bob", walk: false },
  { image: "clawd-squished", motion: "squeeze", walk: false },
  { image: "clawd-noyounamono", motion: "sway", walk: false, meadow: true },
];

export function characterMotion(
  element: HTMLElement,
  name: string,
  enabled = true,
  framesPlaying = false,
) {
  const character = characters.find((character) => character.image === name);
  // Avoid duplicate pose motion only when a frame player is actually running.
  element.dataset.motion =
    enabled && character && !(framesPlaying && character.animation)
      ? character.motion
      : "";
}
