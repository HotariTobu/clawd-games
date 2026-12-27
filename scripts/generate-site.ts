import { projectPath } from "./lib/paths";
import { pages } from "./lib/pages";
import { renderPage } from "./lib/render-page";

export async function generateSite() {
  for (const page of pages) {
    const file = projectPath("src", page.path);
    await Bun.write(file, renderPage(await Bun.file(file).text(), page.path));
  }
}

if (import.meta.main) await generateSite();
