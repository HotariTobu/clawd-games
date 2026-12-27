import { projectPath } from "./lib/paths";
import { chromium } from "@playwright/test";
import { shapes } from "../src/games/stack/shapes";
export async function generateStackOutlines() {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    const outlines: Record<string, number[][]> = {};
    for (const shape of shapes) {
      // Chains and lettering are decoration, not additional physical supports.
      const source = ["clawd-chained", "clawd-limited"].includes(shape.image)
        ? "clawd"
        : shape.image;
      const png = Buffer.from(
        await Bun.file(
          projectPath(`src/assets/clawd/${source}.png`),
        ).arrayBuffer(),
      ).toString("base64");
      outlines[shape.image] = await page.evaluate(
        async ({ png, crop }) => {
          const image = new Image();
          image.src = `data:image/png;base64,${png}`;
          await image.decode();
          const [left, top, right, bottom] = crop,
            width = right - left,
            height = bottom - top;
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const context = canvas.getContext("2d")!;
          context.drawImage(image, -left, -top);
          const pixels = context.getImageData(0, 0, width, height).data;
          const boxes: number[][] = [];
          // Pixel row runs merge vertically into non-overlapping convex rectangles.
          for (let y = 0; y < height; y++)
            for (let x = 0; x < width; x++) {
              if (pixels[(y * width + x) * 4 + 3] < 128) continue;
              const start = x;
              while (
                x + 1 < width &&
                pixels[(y * width + x + 1) * 4 + 3] >= 128
              )
                x++;
              const previous = boxes.find(
                (b) => b[0] === start && b[2] === x + 1 && b[3] === y,
              );
              if (previous) previous[3] = y + 1;
              else boxes.push([start, y, x + 1, y + 1]);
            }
          return boxes.map(([l, t, r, b]) => [
            l / width,
            t / height,
            r / width,
            b / height,
          ]);
        },
        { png, crop: shape.crop },
      );
    }
    await Bun.write(
      projectPath("src/games/stack/outlines.ts"),
      `// Generated from cropped sprite alpha by bun scripts/generate-stack-outlines.ts.\nexport const outlines: Record<string, readonly (readonly [number, number, number, number])[]> = {\n${Object.entries(
        outlines,
      )
        .map(([name, boxes]) => `  "${name}": ${JSON.stringify(boxes)},`)
        .join("\n")}\n};\n`,
    );
  } finally {
    await browser.close();
  }
}

if (import.meta.main) await generateStackOutlines();
