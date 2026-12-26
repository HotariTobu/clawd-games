const colors = [
  "#ecdfcf",
  "#e7e2ec",
  "#dfe9e8",
  "#eee7ce",
  "#e2e7d8",
  "#eed9c4",
  "#dce7df",
  "#ecddd8",
];

export function coverHTML(images: readonly string[]): string {
  const columns = Math.max(
    1,
    Math.round(Math.sqrt((images.length * 1096) / 542)),
  );
  const rows = Math.max(1, Math.ceil(images.length / columns));
  const gap = Math.min(22, 100 / Math.max(columns, rows));
  const cards = images.map(
    (image, i) =>
      `<div class="tile" style="background:${colors[i % colors.length]}"><img src="${image}" alt=""></div>`,
  );
  return `<!doctype html><html lang="ja"><meta charset="utf-8"><style>
    *{box-sizing:border-box}body{margin:0;background:#f6f2e9;padding:44px 52px}
    main{display:grid;grid-template-columns:repeat(${columns},minmax(0,1fr));grid-template-rows:repeat(${rows},minmax(0,1fr));gap:${gap}px;height:542px}
    .tile{min-width:0;min-height:0;border:2px solid #35352f20;border-radius:clamp(4px,2vw,36px);box-shadow:0 6px 0 #35352f18;display:grid;place-items:center;overflow:hidden}
    .tile img{width:90%;height:90%;min-width:0;min-height:0;max-width:230px;max-height:230px;object-fit:contain;image-rendering:pixelated}
    .tile:nth-child(2n){transform:rotate(2deg)}.tile:nth-child(2n+1){transform:rotate(-2deg)}
    </style><main>${cards.join("")}</main></html>`;
}
