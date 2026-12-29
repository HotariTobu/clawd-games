import { games } from "../../src/shared/catalog";
import {
  descriptions,
  siteDescription,
  siteTitle,
} from "../../src/shared/metadata";

export const gamePages = games.map((game) => ({
  game,
  path: `games/${game.id}/index.html`,
  urlPath: `/games/${game.id}/`,
  title: `${game.title} · Clawd Games`,
  description: descriptions[game.id],
}));

export const pages = [
  {
    path: "index.html",
    urlPath: "/",
    title: siteTitle,
    description: siteDescription,
  },
  ...gamePages,
];
