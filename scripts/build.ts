import { cp, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { games } from "../src/shared/catalog";
import { projectPath, root } from "./lib/paths";
import { renderPage } from "./generate-site";
import { finalizeSEO, siteOrigin } from "./lib/seo";

const origin = siteOrigin(process.env.SITE_URL);
const basePath = origin
  ? new URL(origin).pathname.replace(/\/$/, "") + "/"
  : "/";
process.chdir(root);

const staging = await mkdtemp(join(tmpdir(), "clawd-build-"));
try {
  const result = await Bun.build({
    entrypoints: [
      "index.html",
      ...games.map((game) => `games/${game.id}/index.html`),
    ].map((p) => projectPath("src", p)),
    root: projectPath("src"),
    publicPath: basePath,
    define: { __BASE_PATH__: JSON.stringify(basePath) },
    plugins: [
      {
        name: "site-pages",
        setup(build) {
          build.onLoad({ filter: /\.html$/ }, async ({ path }) => ({
            contents: renderPage(
              await Bun.file(path).text(),
              path.slice(projectPath("src").length + 1),
            ),
            loader: "html",
          }));
        },
      },
    ],
    outdir: staging,
    target: "browser",
    minify: true,
    splitting: true,
    naming: {
      entry: "[dir]/[name].[ext]",
      chunk: "chunks/[name]-[hash].[ext]",
      asset: "assets/[name]-[hash].[ext]",
    },
  });
  if (!result.success) {
    for (const log of result.logs) console.error(log);
    throw new Error("Build failed");
  }
  for (const path of [
    "index.html",
    ...games.map((game) => `games/${game.id}/index.html`),
  ]) {
    const file = join(staging, path);
    let html = await Bun.file(file).text();
    for (const game of games)
      html = html.replaceAll(
        `href="/games/${game.id}"`,
        `href="${basePath}games/${game.id}/"`,
      );
    await Bun.write(file, html);
  }
  await mkdir(join(staging, "assets"), { recursive: true });
  await cp(projectPath("src/assets"), join(staging, "assets"), {
    recursive: true,
  });
  await finalizeSEO(staging, origin);
  await Bun.write(join(staging, ".nojekyll"), "");
  await rm(projectPath("dist"), { recursive: true, force: true });
  await cp(staging, projectPath("dist"), { recursive: true });
  console.log(`Built ${games.length + 1} static pages → dist/`);
} finally {
  await rm(staging, { recursive: true, force: true });
}
