import { cp, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pages } from "./lib/pages";
import { projectPath, root } from "./lib/paths";
import { basePath } from "./lib/site";
import { writeSitemap, siteURL } from "./lib/seo";
import { renderPage } from "./lib/render-page";

const url = siteURL(process.env.SITE_URL);
const publicPath = basePath(url);
process.chdir(root);

const staging = await mkdtemp(join(tmpdir(), "clawd-build-"));
try {
  const result = await Bun.build({
    entrypoints: pages.map((page) => projectPath("src", page.path)),
    root: projectPath("src"),
    publicPath,
    define: { __BASE_PATH__: JSON.stringify(publicPath) },
    plugins: [
      {
        name: "site-pages",
        setup(build) {
          build.onLoad({ filter: /\.html$/ }, async ({ path }) => ({
            contents: renderPage(
              await Bun.file(path).text(),
              path.slice(projectPath("src").length + 1),
              { published: true, siteURL: url },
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
  await mkdir(join(staging, "assets"), { recursive: true });
  await cp(projectPath("src/assets"), join(staging, "assets"), {
    recursive: true,
  });
  await writeSitemap(staging, url);
  await Bun.write(join(staging, ".nojekyll"), "");
  await rm(projectPath("dist"), { recursive: true, force: true });
  await cp(staging, projectPath("dist"), { recursive: true });
  console.log(`Built ${pages.length} static pages → dist/`);
} finally {
  await rm(staging, { recursive: true, force: true });
}
