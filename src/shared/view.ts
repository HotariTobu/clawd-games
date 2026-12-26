import { asset } from "./catalog";
import { animations, type Animation } from "./animations";

export function animate(image: HTMLImageElement, initial: Animation) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let current: Animation | undefined;
  let stopped = false;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  function play(name: Animation) {
    if (name === current && !stopped) return;
    clearTimeout(timer);
    current = name;
    stopped = false;
    const frames = animations[name];
    let i = 0;
    function tick() {
      if (stopped) return;
      const [file, duration] = frames[i];
      image.src = asset(file);
      i = (i + 1) % frames.length;
      if (!reduced.matches && frames.length > 1)
        timer = setTimeout(tick, duration);
    }
    tick();
  }
  play(initial);
  return {
    play,
    stop() {
      stopped = true;
      current = undefined;
      clearTimeout(timer);
    },
  };
}
