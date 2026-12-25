// The accretion disk is a single 2D texture, generated on first use. Render
// only the drifting light and infalling particles per frame, including on seek.
const unit = (n: number) => n - Math.floor(n);
const random = (n: number) => unit(Math.sin(n * 91.73 + 7.1) * 43758.5453);
const glow = (distance: number, width: number) => Math.exp(-Math.abs(distance) / width);

function diskTexture() {
  const disk = document.createElement("canvas");
  const scale = 200;
  disk.width = scale * 5;
  disk.height = scale * 4;
  const ctx = disk.getContext("2d")!;
  const pixels = ctx.createImageData(disk.width, disk.height);
  const data = pixels.data;
  for (let i = 0; i < data.length / 4; i++) {
    const x = (i % disk.width) / scale - 2.5;
    const y = Math.floor(i / disk.width) / scale - 2;
    const r = Math.hypot(x, y);
    if (r < 0.95) continue;
    const theta = Math.atan2(y, x);
    const edge = Math.min(1, (2.5 - Math.abs(x)) * 2, (2 - Math.abs(y)) * 2);
    // Bend a narrow stream up and over the shadow. Multiple frequencies
    // break the hot rim up into filaments rather than concentric circles.
    const bend = Math.exp(-0.62 * x * x);
    const lane = y + 1.13 * bend;
    const d = r - 1;
    const turbulence = Math.sin(theta * 9 + r * 13) * 0.012 + 0.005 * Math.sin(x * 41 + y * 29);
    const thread = lane + turbulence;
    const dust = 0.66 + 0.18 * Math.sin(thread * 180) + 0.12 * Math.sin(thread * 417 + x * 9) + random(i) * 0.2;
    const stream = dust * (glow(thread, 0.14) * 1.65 + glow(lane, 0.025) * 1.6);
    const orbit = d + turbulence;
    const corona = glow(orbit, 0.185) * (0.75 + 0.22 * Math.sin(orbit * 205 + theta * 4) + random(i + 44) * 0.3);
    const light = (stream + corona) * edge * Math.max(0, Math.min(1, d * 42));
    const rim = glow(d, 0.012) * 1.9 + glow(d, 0.041) * 0.78;
    const hot = Math.max(0, light - 0.85);
    const cool = Math.max(0, Math.min(1, 0.43 + x * 0.55 + y * 0.42));
    data[i * 4] = 255 * (rim + light * (1.06 - cool * 0.56) + hot);
    data[i * 4 + 1] = 255 * (rim * 0.84 + light * 0.34 + hot * 0.72);
    data[i * 4 + 2] = 255 * (rim * 0.81 + light * (0.14 + cool * 1.14) + hot * 0.71);
    data[i * 4 + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
  return disk;
}

let disk: HTMLCanvasElement | undefined;

export function blackHole(ctx: CanvasRenderingContext2D, seconds: number, closing: boolean) {
  disk ??= diskTexture();
  ctx.save();
  ctx.translate(360, closing ? 716 : 614);
  ctx.rotate(-0.19 + Math.sin(seconds * 0.6) * 0.06);
  const radius = (closing ? 211 : 175) + 5 * Math.sin(seconds * 2);
  ctx.globalCompositeOperation = "lighter";
  ctx.drawImage(disk, -radius * 2.5, -radius * 2, radius * 5, radius * 4);

  // Time is measured from the start of the timeline, not the wall clock.
  // Quadratic easing makes the dust accelerate as it approaches the rim.
  for (let i = 0; i < 390; i++) {
    const t = unit(random(i) + seconds * (0.14 + random(i + 400) * 0.17));
    const angle = i * 2.39996 + 4 * t ** 3;
    const distance = radius + 570 * (1 - t * t);
    const length = 0.001 + 0.21 * t ** 8;
    ctx.beginPath();
    ctx.ellipse(0, 0, distance, distance, 0, angle - length, angle);
    ctx.lineWidth = 0.7 + random(i + 800) * 1.6;
    ctx.globalAlpha = Math.sin(Math.PI * t) * (0.13 + random(i + 1200) * 0.65);
    ctx.strokeStyle = i % 4 === 0 ? "#ff9763" : i % 3 === 0 ? "#9682ff" : "#fff";
    ctx.stroke();
  }
  ctx.restore();
}
