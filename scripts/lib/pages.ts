import { games } from "../../src/shared/catalog";
import {
  descriptions,
  siteDescription,
  siteTitle,
} from "../../src/shared/metadata";

export const pages = [
  { path: "index.html", title: siteTitle, description: siteDescription },
  ...games.map((game) => ({
    path: `games/${game.id}/index.html`,
    title: `${game.title} · Clawd Games`,
    description: descriptions[game.id],
  })),
];
