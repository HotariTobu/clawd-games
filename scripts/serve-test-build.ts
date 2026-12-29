import { stat } from "node:fs/promises";
import { resolve, sep, join } from "node:path";

const root = resolve("public");
const server = Bun.serve({
  hostname: process.env.HOST ?? "127.0.0.1",
  port: Number(process.env.PORT ?? 0),
  async fetch(request) {
    if (request.method !== "GET" && request.method !== "HEAD")
      return new Response(null, {
        status: 405,
        headers: { Allow: "GET, HEAD" },
      });
    const url = new URL(request.url);
    let pathname: string;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      return new Response(null, { status: 400 });
    }
    let path = resolve(root, `.${pathname}`);
    if (path !== root && !path.startsWith(root + sep))
      return new Response(null, { status: 404 });
    try {
      if ((await stat(path)).isDirectory()) {
        if (!url.pathname.endsWith("/")) {
          url.pathname += "/";
          return Response.redirect(url, 301);
        }
        path = join(path, "index.html");
      }
      if (!(await stat(path)).isFile())
        return new Response(null, { status: 404 });
      return new Response(Bun.file(path));
    } catch (error) {
      if (
        ["ENOENT", "ENOTDIR"].includes(
          (error as NodeJS.ErrnoException).code ?? "",
        )
      )
        return new Response(null, { status: 404 });
      throw error;
    }
  },
});

console.log(`Local: ${server.url.origin}`);
