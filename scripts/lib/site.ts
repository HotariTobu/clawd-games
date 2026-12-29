export function siteURL(value?: string): string | undefined {
  if (!value?.trim()) return;
  const url = new URL(value.trim());
  if (
    !["https:", "http:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      "SITE_URL must be an HTTP(S) site URL, such as https://games.example.com",
    );
  }
  return url.href.replace(/\/$/, "");
}

export function escapeHTML(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

export function basePath(url?: string): string {
  return url ? new URL(url).pathname.replace(/\/$/, "") + "/" : "/";
}
