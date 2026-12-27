export async function inspectOutline({
  pngs,
  boxes,
  crop,
  motion,
  exported,
}: {
  pngs: string[];
  boxes: readonly (readonly number[])[];
  crop: readonly number[];
  motion: string;
  exported: string;
}) {
  const [left, top, right, bottom] = crop;
  const width = right - left,
    height = bottom - top;
  const union = new Uint8Array(width * height);
  const samples: {
    frame: number;
    step: number;
    transformOrigin: string;
    translate: string;
    rotate: string;
    scale: string;
  }[] = [];
  const issues: {
    x: number;
    y: number;
    kind: string;
    alpha: number;
    nearbyMaxAlpha: number;
  }[] = [];
  const marked = new Uint8Array(width * height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d")!;
  for (const [frame, png] of pngs.entries()) {
    const image = new Image();
    image.src = `data:image/png;base64,${png}`;
    await image.decode();
    image.style.width = `${width}px`;
    image.style.height = `${height}px`;
    image.dataset.motion = motion;
    document.body.append(image);
    const animation = image.getAnimations()[0];
    animation?.pause();
    if (motion && !animation)
      throw new Error(`Missing CSS animation: ${motion}`);
    const duration = animation
      ? Number(animation.effect!.getTiming().duration)
      : 0;
    // Sample the actual shared CSS, rather than duplicating its pose equations.
    for (let step = 0; step <= (animation ? 40 : 0); step++) {
      if (animation) animation.currentTime = (duration * step) / 40;
      const style = getComputedStyle(image);
      samples.push({
        frame,
        step,
        transformOrigin: style.transformOrigin,
        translate: style.translate,
        rotate: style.rotate,
        scale: style.scale,
      });
      const [ox, oy] = style.transformOrigin.split(" ").map(parseFloat);
      const [tx, ty = "0"] =
        style.translate === "none" ? ["0", "0"] : style.translate.split(" ");
      const translate = (value: string, size: number) =>
        parseFloat(value) * (value.endsWith("%") ? size / 100 : 1);
      const scales =
        style.scale === "none" ? [1, 1] : style.scale.split(" ").map(Number);
      context.resetTransform();
      context.clearRect(0, 0, width, height);
      context.translate(ox + translate(tx, width), oy + translate(ty, height));
      context.rotate(
        style.rotate === "none"
          ? 0
          : (parseFloat(style.rotate) * Math.PI) / 180,
      );
      context.scale(scales[0], scales[1] ?? scales[0]);
      context.translate(-ox, -oy);
      context.drawImage(image, -left, -top);
      const pixels = context.getImageData(0, 0, width, height).data;
      for (let i = 0; i < union.length; i++)
        union[i] = Math.max(union[i], pixels[i * 4 + 3]);
    }
    image.remove();
  }
  let solid = 0,
    uncovered = 0,
    excess = 0;
  const contains = (x: number, y: number) =>
    boxes.some(([l, t, r, b]) => x >= l && x < r && y >= t && y < b);
  // Meadow rectangles quantize the pose union to 4px cells. A cell
  // may include up to 3px of neighbouring transparency, not arbitrary blank space.
  const margin = exported === "silhouettes" ? 3 : 0;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const covered = contains((x + 0.5) / width, (y + 0.5) / height);
      if (union[y * width + x] >= 128) {
        solid++;
        if (!covered) {
          uncovered++;
          marked[y * width + x] = 1;
          issues.push({
            x,
            y,
            kind: "uncovered",
            alpha: union[y * width + x],
            nearbyMaxAlpha: union[y * width + x],
          });
        }
      }
      if (!covered) continue;
      let nearby = false,
        nearbyMaxAlpha = 0;
      for (
        let yy = Math.max(0, y - margin);
        yy <= Math.min(height - 1, y + margin) && !nearby;
        yy++
      )
        for (
          let xx = Math.max(0, x - margin);
          xx <= Math.min(width - 1, x + margin);
          xx++
        ) {
          nearbyMaxAlpha = Math.max(nearbyMaxAlpha, union[yy * width + xx]);
          if (
            union[yy * width + xx] >= (exported === "silhouettes" ? 16 : 128)
          ) {
            nearby = true;
            break;
          }
        }
      if (!nearby) {
        excess++;
        marked[y * width + x] = 2;
        issues.push({
          x,
          y,
          kind: "excess",
          alpha: union[y * width + x],
          nearbyMaxAlpha,
        });
      }
    }
  const mask = context.createImageData(width, height);
  const overlay = context.createImageData(width, height);
  for (let i = 0; i < union.length; i++) {
    mask.data.set([0, 0, 0, union[i]], i * 4);
    const covered = contains(
      ((i % width) + 0.5) / width,
      (Math.floor(i / width) + 0.5) / height,
    );
    const shade = 255 - union[i];
    const color =
      marked[i] === 1
        ? [255, 0, 0]
        : marked[i] === 2
          ? [255, 0, 255]
          : covered
            ? [shade * 0.5, shade * 0.7, 200]
            : [shade, shade, shade];
    overlay.data.set([...color, 255], i * 4);
  }
  context.resetTransform();
  context.putImageData(mask, 0, 0);
  const maskPng = canvas.toDataURL();
  context.putImageData(overlay, 0, 0);
  return {
    solid,
    uncovered,
    excess,
    width,
    height,
    margin,
    solidAlpha: 128,
    nearbyAlpha: exported === "silhouettes" ? 16 : 128,
    issues,
    samples,
    maskPng,
    overlayPng: canvas.toDataURL(),
  };
}
