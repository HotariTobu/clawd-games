import list from "../assets/icons/list.svg" with { type: "file" };
import replay from "../assets/icons/replay.svg" with { type: "file" };
import play from "../assets/icons/play.svg" with { type: "file" };
import left from "../assets/icons/left.svg" with { type: "file" };
import right from "../assets/icons/right.svg" with { type: "file" };
import up from "../assets/icons/up.svg" with { type: "file" };
import rotate from "../assets/icons/rotate.svg" with { type: "file" };

export type Icon =
  "list" | "replay" | "play" | "left" | "right" | "up" | "rotate";
const urls: Record<Icon, string> = {
  list,
  replay,
  play,
  left,
  right,
  up,
  rotate,
};
export function icon(name: Icon, source = urls[name]) {
  return `<img class="ui-icon" data-icon="${name}" src="${source}" width="24" height="24" alt="" aria-hidden="true" draggable="false">`;
}
