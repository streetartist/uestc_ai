// Positions are in the supplied 512 × 512 transparent portrait, including its margins.
const side = 512;
const eye = { x: 222, y: 85 };
const waterline = 512;
const landingX = 35;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const fract = (x: number) => x - Math.floor(x);
function noise(col: number, row: number) {
  const hash = Math.imul(col + 73, 374761393) + Math.imul(row + 13, 668265263);
  return (Math.imul(hash ^ (hash >>> 13), 1274126177) >>> 0) / 4294967296;
}

// Build a fixed character mask once per size. The PNG supplies both the silhouette
// and the colour of every stroke, including the narrow fingers and the far eye.
export function makePortrait(image: HTMLImageElement, width: number, height: number, density: number) {
  const canvas = document.createElement("canvas");
  const size = Math.round(Math.min(width, height * .8) * density);
  canvas.height = canvas.width = Math.max(1, size);
  const ctx = canvas.getContext("2d")!;
  const font = Math.max(6.6 * density, size / 53);
  ctx.font = "bold " + font + 'px Consolas, "Liberation Mono", monospace';
  ctx.textBaseline = "top";
  const alphabet = "B8Q00MN&W@%96G";
  const columns = Math.ceil(size / ctx.measureText("0").width) + 1;
  for (let row = 0; row < size / (font * .87); row++) {
    let text = "";
    for (let i = 0; i < columns; i++) text += alphabet[Math.floor(noise(i, row) * alphabet.length)];
    ctx.fillText(text, 0, row * font * .87);
  }
  ctx.globalCompositeOperation = "source-in";
  ctx.drawImage(image, 0, 0, size, size);
  ctx.globalCompositeOperation = "destination-over";
  ctx.globalAlpha = .16;
  ctx.drawImage(image, 0, 0, size, size);
  return canvas;
}

// A tear wells up, rolls left along the cheek, then falls clear of the belly.
// The ballistic section ends on the exact row that starts the next ripple.
export function tearPosition(phase: number) {
  const cheek = clamp(phase / .58);
  const fall = clamp((phase - .58) / .42);
  return {
    x: eye.x - 48 * cheek * cheek - (eye.x - 48 - landingX) * fall,
    y: eye.y + 19 + 51 * cheek + 37 * fall + (waterline - 155 - 37) * fall * fall,
    radius: 4 + 7 * Math.min(1, cheek * 1.9),
  };
}

type Brush = (x: number, y: number, char: string, color: string) => void;
function drawTear(ink: Brush, phase: number, calm: number) {
  const drop = tearPosition(phase);
  const radius = drop.radius * (1 - calm);
  if (radius < 1) return;
  const steps = 13;
  for (let i = 0; i < steps; i++) {
    const t = Math.min(.58, phase) * i / steps;
    if (phase > .58 + t * .5) continue;
    const trace = tearPosition(t);
    ink(trace.x, trace.y, "!", "#83d9fb");
  }
  for (let row = -3; row <= 2; row++) {
    for (let col = -2; col <= 2; col++) {
      const x = col / 2, y = row / 2;
      if (Math.hypot(x / (1 + .36 * Math.min(0, y)), y * .65) > 1) continue;
      ink(drop.x + x * radius, drop.y + y * radius, row < -1 ? "v" : "8",
        row === -1 && col === -1 ? "#edfcff" : col > 0 ? "#2d9ee4" : "#64dcff");
    }
  }
}

function drawHeart(ink: Brush, time: number, calm: number) {
  for (const [r, row] of [" 00 00 ", "0000000", "0000000", " 00000 ", "  000  ", "   0   "].entries()) {
    for (let c = 0; c < row.length; c++) {
      if (row[c] === "0") ink(330 + (c - 3) * 6 * calm,
        42 + (r - 2) * 8 * calm + Math.sin(time * 2.6) * 3, "@", "#ff8195");
    }
  }
}

function blink(ctx: CanvasRenderingContext2D, amount: number) {
  // Eyelids follow the two different perspectives of the face.
  for (const [x, y, rx, ry] of [[eye.x, eye.y, 25, 22], [162, 94, 6, 13]]) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = "#f4c452";
    ctx.fillRect(x - rx, y - ry, rx * 2, ry * amount + 1);
    ctx.fillRect(x - rx, y + ry * (1 - amount), rx * 2, ry + 1);
    ctx.strokeStyle = "#5d3b19";
    ctx.lineWidth = 3;
    const lid = y - ry * (1 - amount);
    ctx.beginPath();
    ctx.moveTo(x - rx, lid);
    ctx.quadraticCurveTo(x, lid + 8 * amount, x + rx, lid);
    ctx.stroke();
    ctx.restore();
  }
}

export function drawPond(ctx: CanvasRenderingContext2D, width: number, height: number, time: number, calm: number,
  portrait: CanvasImageSource) {
  const scale = Math.min(width / side, height / 640);
  if (scale <= 0) return;
  const left = (width - side * scale) / 2;
  const floor = height * .54 + 209 * scale;
  const top = floor - waterline * scale;
  const cell = Math.max(3.6, width / 168, height / 160);
  const row = cell * 1.64;
  const phase = fract(time / 2.9 + .24);
  const rippleX = left + landingX * scale;
  const ripple = phase * 210 * scale;
  ctx.clearRect(0, 0, width, height);
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.font = "600 " + cell * 1.72 + 'px Consolas, "Liberation Mono", monospace';
  const ink: Brush = (x, y, char, color) => {
    ctx.fillStyle = color;
    ctx.fillText(char, x, y);
  };
  const rain = "!;:.,-|+<>*^/'";
  for (let c = 0; c < width / cell; c++) {
    const x = (c + .5) * cell;
    const fall = time * (6 + 13 * noise(c, 1));
    for (let r = 0; r < height / row; r++) {
      const seed = noise(c, r);
      const y = (r + .5) * row;
      if (y < floor) {
        const streak = noise(c, Math.floor(r - fall));
        if (calm > .65 && seed > .983) ink(x, y, Math.sin(time * 2 + seed * 330) > .6 ? "+" : ".", "#dcc185");
        else if (streak > .96 + calm * .04) ink(x, y, "|", streak > .992 ? "#91aec5" : "#536884");
        else if (seed > .38 + calm * .55) ink(x, y, rain[Math.floor(seed * 137) % rain.length], seed > .8 ? "#38495c" : "#212e43");
      } else {
        const depth = (y - floor) / scale;
        const distance = Math.hypot(x - rippleX, (y - floor) * 4);
        const reflect = Math.abs(x - width / 2) < scale * (160 - depth + 11 * Math.sin(depth * .46 + time * 2));
        if (Math.abs(distance - ripple) < row && phase < .85 && calm < .75) ink(x, y, "~", phase < .5 ? "#97edff" : "#4b7490");
        else if (reflect && seed > .42 + depth / 130) ink(x, y, "=", seed > .92 ? "#e6ac47" : "#916023");
        else if (seed + .1 * Math.cos(.09 * x + depth + time * 2) > .69) ink(x, y, "-", seed > .95 ? "#4b7490" : "#26394b");
      }
    }
  }

  ctx.save();
  ctx.translate(left, top);
  ctx.scale(scale, scale);
  ctx.drawImage(portrait, 0, 0, side, side);
  const lid = Math.max(calm, clamp(1 - Math.abs(fract(time / 5.3 + .14) - .5) * 42));
  if (lid > .02) blink(ctx, lid);
  ctx.font = 'bold 9px Consolas, "Liberation Mono", monospace';
  drawTear(ink, phase, calm);
  if (calm > .25) drawHeart(ink, time, calm);
  ctx.restore();
}
