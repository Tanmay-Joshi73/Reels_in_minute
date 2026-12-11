type PhotoBox = { x: number; y: number; width: number; height: number };

const GLYPHS = Array.from({ length: 560 }, (_, i) => {
  const seed = (salt: number) => {
    const value = Math.sin((i + 1) * 127.1 + salt * 311.7) * 43758.5453;
    return value - Math.floor(value);
  };
  return { angle: seed(1) * Math.PI * 2, depth: seed(2), strength: seed(3), bit: seed(4) > 0.5 ? "1" : "0" };
});

const STREAMS = ["0001101010", "0101001010", "00101101", "101001010", "010101010", "010100101010"];
const COLUMNS = 25;
const ROWS = 42;

export function samplePhoto(image: HTMLCanvasElement) {
  const sample = document.createElement("canvas");
  sample.width = COLUMNS;
  sample.height = ROWS;
  const context = sample.getContext("2d");
  if (!context) return null;
  context.drawImage(image, 0, 0, COLUMNS, ROWS);
  return context.getImageData(0, 0, COLUMNS, ROWS).data;
}

export function drawBinaryTunnel(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  photo: PhotoBox,
  pixels: Uint8ClampedArray | null,
  travel: number,
  tunnel: number,
  conversion: number,
  rush: number,
) {
  context.clearRect(0, 0, width, height);
  const centerX = width * 0.51;
  const centerY = height * 0.51;
  const radius = Math.hypot(width, height) * 0.54;
  const font = Math.max(9, Math.min(15, width / 94));
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = `600 ${font}px monospace`;

  // Perspective rings leave a clear center for the traveling image.
  context.strokeStyle = "#548a86";
  for (let ring = 0; ring < 8; ring++) {
    const depth = (ring / 8 + travel * 0.52) % 1;
    const size = radius * (0.09 + depth * depth);
    context.globalAlpha = tunnel * (0.035 + depth * 0.12);
    context.beginPath();
    context.ellipse(centerX, centerY, size, size * 0.61, -0.16, 0, 2 * Math.PI);
    context.stroke();
  }

  for (const glyph of GLYPHS) {
    const depth = (glyph.depth + 1 - travel * 0.62 + rush * 0.63) % 1;
    const distance = radius * (0.19 + 0.89 * depth * depth);
    const angle = glyph.angle + travel * (0.4 + (1 - depth) * 0.85);
    const x = centerX + Math.cos(angle) * distance;
    const y = centerY + Math.sin(angle) * distance * 0.65;
    if (x < 0 || x > width || y < 0 || y > height || Math.hypot(x - centerX, (y - centerY) * 1.5) < Math.min(width, height) * 0.1 ||
      (x > photo.x - 7 && x < photo.x + photo.width + 7 && y > photo.y - 7 && y < photo.y + photo.height + 7)) continue;

    context.globalAlpha = tunnel * (0.17 + glyph.strength * 0.58) * (0.44 + depth * 0.56);
    context.fillStyle = glyph.strength > 0.78 ? "#b5ffe8" : "#54ad9a";
    const stream = glyph.strength > 0.91 && depth > 0.46
      ? STREAMS[Math.floor(glyph.angle * 13) % STREAMS.length]
      : glyph.bit;
    if (stream.length === 1 || x + font * 4 < photo.x || x - font * 4 > photo.x + photo.width) {
      context.fillText(stream, x, y);
    }
    if (rush > 0 && rush < 1 && glyph.strength > 0.8) {
      const streak = Math.sin(rush * Math.PI) * 68;
      context.strokeStyle = "#74e9cc";
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x + Math.cos(angle) * streak, y + Math.sin(angle) * streak);
      context.stroke();
    }
  }

  if (conversion > 0 && pixels) {
    const cellWidth = photo.width / COLUMNS;
    const cellHeight = photo.height / ROWS;
    context.font = `700 ${Math.max(2, Math.min(15, cellWidth * 0.96))}px monospace`;
    for (let row = 0; row < ROWS; row++) {
      for (let column = 0; column < COLUMNS; column++) {
        const threshold = ((column * 11 + row * 17) % 37) / 37;
        const alpha = Math.min(1, Math.max(0, conversion * 2 - threshold));
        if (alpha === 0) continue;
        const i = (row * COLUMNS + column) * 4;
        const light = (pixels[i] * 0.22 + pixels[i + 1] * 0.7 + pixels[i + 2] * 0.08) / 255;
        context.fillStyle = light > 0.49 ? "#b7ffe1" : "#3d9c88";
        context.globalAlpha = alpha * (0.24 + 0.76 * light);
        context.fillText((row * 13 + column * 7) % 11 > 5 ? "1" : "0", photo.x + (column + 0.5) * cellWidth, photo.y + (row + 0.5) * cellHeight);
      }
    }
  }
  context.globalAlpha = 1;
}
