import * as THREE from "three";
import type { PoemItem } from "../data/poems";

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export interface LeatherTextures {
  coverMap: THREE.CanvasTexture;
  backMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  dispose: () => void;
}

export function createLeatherCoverTextures(maxAniso: number): LeatherTextures {
  const width = 1024;
  const height = 1400;

  // Shared leather pebble bump map
  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = 512;
  bumpCanvas.height = 512;
  const bCtx = bumpCanvas.getContext("2d")!;
  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 18000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 0.7 + Math.random() * 1.8;
    const v = 90 + Math.floor(Math.random() * 85);
    bCtx.fillStyle = `rgb(${v},${v},${v})`;
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }
  // Subtle leather crease lines
  bCtx.strokeStyle = "rgba(50,50,50,0.22)";
  bCtx.lineWidth = 1;
  for (let i = 0; i < 90; i++) {
    bCtx.beginPath();
    const sx = Math.random() * 512;
    const sy = Math.random() * 512;
    bCtx.moveTo(sx, sy);
    bCtx.quadraticCurveTo(
      sx + (Math.random() - 0.5) * 60,
      sy + (Math.random() - 0.5) * 60,
      sx + (Math.random() - 0.5) * 90,
      sy + (Math.random() - 0.5) * 90
    );
    bCtx.stroke();
  }
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);

  // Helper to paint base leather background (deep warm espresso-oxblood)
  const paintLeatherBase = (ctx: CanvasRenderingContext2D) => {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, "#28191c");
    grad.addColorStop(0.5, "#1b1114");
    grad.addColorStop(1, "#110a0c");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Subtle organic grain
    for (let i = 0; i < 24000; i++) {
      const x = Math.random() * width;
      const y = Math.random() * height;
      const alpha = Math.random() * 0.065;
      ctx.fillStyle =
        Math.random() > 0.5
          ? `rgba(243,218,198,${alpha})`
          : `rgba(8,4,6,${alpha * 1.4})`;
      ctx.fillRect(x, y, 2, 2);
    }

    // Spine hinge shadow on left edge
    const spineGrad = ctx.createLinearGradient(0, 0, 110, 0);
    spineGrad.addColorStop(0, "rgba(0,0,0,0.62)");
    spineGrad.addColorStop(0.45, "rgba(216,154,152,0.08)");
    spineGrad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = spineGrad;
    ctx.fillRect(0, 0, 110, height);
  };

  // Front cover with champagne-ivory & rose-copper foil embossing
  const coverCanvas = document.createElement("canvas");
  coverCanvas.width = width;
  coverCanvas.height = height;
  const cCtx = coverCanvas.getContext("2d")!;
  paintLeatherBase(cCtx);

  // Outer blind-debossed frame + rose-copper hairline inner frame
  cCtx.strokeStyle = "rgba(216, 154, 152, 0.42)";
  cCtx.lineWidth = 4;
  cCtx.strokeRect(56, 62, width - 112, height - 124);

  cCtx.strokeStyle = "#e3beae";
  cCtx.lineWidth = 2.5;
  cCtx.strokeRect(84, 92, width - 168, height - 184);

  // Corner filigree flourishes
  const corners = [
    [84, 92, 1, 1],
    [width - 84, 92, -1, 1],
    [84, height - 92, 1, -1],
    [width - 84, height - 92, -1, -1],
  ];
  cCtx.strokeStyle = "#f0d3c2";
  cCtx.lineWidth = 2.5;
  for (const [cx, cy, sx, sy] of corners) {
    cCtx.beginPath();
    cCtx.moveTo(cx + sx * 12, cy + sy * 44);
    cCtx.quadraticCurveTo(cx + sx * 12, cy + sy * 12, cx + sx * 44, cy + sy * 12);
    cCtx.stroke();
  }

  // Ornamental emblem above title (feather quill + 4-point star matching The Unspoken logo)
  cCtx.save();
  cCtx.translate(width * 0.52, height * 0.34);

  // 4-point star
  cCtx.fillStyle = "#d99a98";
  cCtx.beginPath();
  cCtx.moveTo(0, -18);
  cCtx.quadraticCurveTo(2, -2, 18, 0);
  cCtx.quadraticCurveTo(2, 2, 0, 18);
  cCtx.quadraticCurveTo(-2, 2, -18, 0);
  cCtx.quadraticCurveTo(-2, -2, 0, -18);
  cCtx.fill();

  // Sweeping rose-copper feather quill
  cCtx.strokeStyle = "#d99a98";
  cCtx.lineWidth = 2.8;
  cCtx.beginPath();
  cCtx.moveTo(32, -20);
  cCtx.quadraticCurveTo(68, -76, 110, -112);
  cCtx.quadraticCurveTo(92, -55, 44, -12);
  cCtx.stroke();

  // Open book wings flourish
  cCtx.beginPath();
  cCtx.moveTo(-140, 20);
  cCtx.quadraticCurveTo(-60, -12, 0, 24);
  cCtx.quadraticCurveTo(60, -12, 140, 20);
  cCtx.strokeStyle = "#cf9391";
  cCtx.lineWidth = 3;
  cCtx.stroke();
  cCtx.restore();

  // Foil Title in champagne-ivory gradient
  const titleGrad = cCtx.createLinearGradient(width * 0.2, 0, width * 0.85, 0);
  titleGrad.addColorStop(0, "#f5e4d7");
  titleGrad.addColorStop(0.5, "#f9ede3");
  titleGrad.addColorStop(1, "#e2c0ac");

  cCtx.textAlign = "center";
  cCtx.fillStyle = titleGrad;
  cCtx.font = '500 34px "Cormorant Garamond", Georgia, serif';
  cCtx.fillText("T  H  E", width * 0.52, height * 0.48);

  cCtx.font = '600 92px "Cormorant Garamond", Georgia, serif';
  cCtx.fillStyle = titleGrad;
  cCtx.fillText("UNSPOKEN", width * 0.52, height * 0.56);

  // Thin divider with 4-point star
  cCtx.strokeStyle = "rgba(227,190,174,0.72)";
  cCtx.lineWidth = 1.6;
  cCtx.beginPath();
  cCtx.moveTo(width * 0.3, height * 0.605);
  cCtx.lineTo(width * 0.74, height * 0.605);
  cCtx.stroke();

  // Subtitle
  cCtx.fillStyle = "#dfb0ab";
  cCtx.font = 'italic 400 31px "Cormorant Garamond", Georgia, serif';
  cCtx.fillText(
    "Some feelings only make sense in words",
    width * 0.52,
    height * 0.655
  );

  // Author colophon at bottom
  cCtx.fillStyle = "#d99a98";
  cCtx.font = '500 22px "Plus Jakarta Sans", sans-serif';
  cCtx.fillText("BY CALVIN SELASSIE", width * 0.52, height * 0.86);

  const coverMap = new THREE.CanvasTexture(coverCanvas);
  coverMap.colorSpace = THREE.SRGBColorSpace;
  coverMap.anisotropy = maxAniso;

  // Back cover
  const backCanvas = document.createElement("canvas");
  backCanvas.width = width;
  backCanvas.height = height;
  const bkCtx = backCanvas.getContext("2d")!;
  paintLeatherBase(bkCtx);
  bkCtx.strokeStyle = "rgba(184, 149, 152, 0.25)";
  bkCtx.lineWidth = 3;
  bkCtx.strokeRect(64, 70, width - 128, height - 140);

  const backMap = new THREE.CanvasTexture(backCanvas);
  backMap.colorSpace = THREE.SRGBColorSpace;
  backMap.anisotropy = maxAniso;

  return {
    coverMap,
    backMap,
    bumpMap,
    dispose: () => {
      coverMap.dispose();
      backMap.dispose();
      bumpMap.dispose();
    },
  };
}

export function createParchmentBase(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  isLeftPage: boolean
) {
  const grad = ctx.createLinearGradient(0, 0, width, 0);
  if (isLeftPage) {
    grad.addColorStop(0, "#ede4da");
    grad.addColorStop(0.75, "#f4ede4");
    grad.addColorStop(1, "#d6cabd"); // Gutter shadow near spine
  } else {
    grad.addColorStop(0, "#d6cabd"); // Gutter shadow near spine
    grad.addColorStop(0.25, "#f4ede4");
    grad.addColorStop(1, "#ede4da");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle paper fibers
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    ctx.fillStyle =
      Math.random() > 0.5 ? "rgba(130,110,95,0.035)" : "rgba(255,252,248,0.06)";
    ctx.fillRect(x, y, 2, 1);
  }

  // Hairline inner margin border
  ctx.strokeStyle = "rgba(184, 149, 152, 0.25)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(44, 48, width - 88, height - 96);
}

export function paintHeroSpreadPageCanvas(
  canvas: HTMLCanvasElement,
  side: "left" | "right",
  poem?: PoemItem
) {
  const width = 768;
  const height = 1024;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  createParchmentBase(ctx, width, height, side === "left");

  ctx.textAlign = "center";
  if (side === "left") {
    ctx.fillStyle = "#8a6d70";
    ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      poem ? poem.volume.toUpperCase() : "PROLOGUE",
      width / 2,
      210
    );

    ctx.fillStyle = "#2b2523";
    ctx.font = 'italic 400 38px "Cormorant Garamond", Georgia, serif';
    const quoteText = poem
      ? `“${poem.excerpt}”`
      : "“Some feelings only make sense in words.”";
    const quoteLines = wrapLines(ctx, quoteText, width - 190);
    quoteLines.slice(0, 4).forEach((line, idx) => {
      ctx.fillText(line, width / 2, 345 + idx * 48);
    });

    const ruleY = 365 + Math.min(4, quoteLines.length) * 48;
    ctx.strokeStyle = "rgba(184,149,152,0.55)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(width / 2 - 60, ruleY);
    ctx.lineTo(width / 2 + 60, ruleY);
    ctx.stroke();

    ctx.fillStyle = "#5c5350";
    ctx.font = 'italic 400 24px "Cormorant Garamond", Georgia, serif';
    const note = poem
      ? poem.dedication
      : "A personal anthology of quiet confessions, midnight vigils, and unwritten letters gathered inside a living study.";
    const lines = wrapLines(ctx, note, width - 220);
    lines.forEach((line, idx) => {
      ctx.fillText(line, width / 2, ruleY + 60 + idx * 36);
    });

    ctx.fillStyle = "#8a6d70";
    ctx.font = '500 16px "Plus Jakarta Sans", sans-serif';
    ctx.fillText("CALVIN SELASSIE", width / 2, 870);
  } else {
    ctx.fillStyle = "#8a6d70";
    ctx.font = 'italic 500 26px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(
      poem ? `${poem.number}.  ${poem.theme}` : "I.  Opening Verse",
      width / 2,
      155
    );

    ctx.fillStyle = "#1b1918";
    ctx.font = '500 44px "Cormorant Garamond", Georgia, serif';
    const titleLines = wrapLines(
      ctx,
      poem ? poem.title : "The Unspoken",
      width - 170
    );
    titleLines.slice(0, 2).forEach((line, idx) => {
      ctx.fillText(line, width / 2, 224 + idx * 52);
    });

    const ruleY = 250 + Math.min(2, titleLines.length) * 52;
    ctx.strokeStyle = "rgba(184,149,152,0.55)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(width / 2 - 80, ruleY);
    ctx.lineTo(width / 2 + 80, ruleY);
    ctx.stroke();

    // Subtle ink quill flourish at rule center
    ctx.fillStyle = "#b89598";
    ctx.beginPath();
    ctx.arc(width / 2, ruleY, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = "left";
    ctx.fillStyle = "#2b2523";
    ctx.font = '400 25px "Cormorant Garamond", Georgia, serif';
    const linesToDraw = poem
      ? poem.stanzas.flatMap((stanza, idx) =>
          idx === 0 ? stanza : ["", ...stanza]
        ).slice(0, 10)
      : [
          "What is left unsaid echoes louder",
          "than any confession whispered in the dark—",
          "it waits inside the folded margin,",
          "a lantern trembling in the quiet study.",
          "",
          "Turn the page, and step inside",
          "the chambers where each verse lives.",
        ];
    linesToDraw.forEach((line, i) => {
      ctx.fillText(line, 106, ruleY + 72 + i * 44);
    });

    ctx.textAlign = "center";
    ctx.fillStyle = "#8a6d70";
    ctx.font = '400 18px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(poem ? `— ${poem.number} —` : "— 1 —", width / 2, 926);
  }
}

export function createHeroSpreadPageTexture(
  side: "left" | "right",
  maxAniso: number,
  poem?: PoemItem
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  paintHeroSpreadPageCanvas(canvas, side, poem);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createPoemSpreadTexture(
  poem: PoemItem,
  side: "left" | "right",
  maxAniso: number
): THREE.CanvasTexture {
  const width = 768;
  const height = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  createParchmentBase(ctx, width, height, side === "left");

  if (side === "left") {
    ctx.textAlign = "center";
    ctx.fillStyle = "#9b7478";
    ctx.font = 'italic 600 44px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(poem.number, width / 2, 220);

    ctx.fillStyle = "#1b1918";
    ctx.font = '500 48px "Cormorant Garamond", Georgia, serif';
    const titleLines = wrapLines(ctx, poem.title, width - 170);
    titleLines.forEach((line, idx) => {
      ctx.fillText(line, width / 2, 315 + idx * 58);
    });

    const ruleY = 335 + titleLines.length * 58;
    ctx.strokeStyle = "rgba(184,149,152,0.6)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(width / 2 - 70, ruleY);
    ctx.lineTo(width / 2 + 70, ruleY);
    ctx.stroke();

    ctx.fillStyle = "#6e6562";
    ctx.font = '500 17px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      `${poem.theme.toUpperCase()}  ·  ${poem.time.toUpperCase()} READ`,
      width / 2,
      ruleY + 46
    );

    ctx.fillStyle = "#3c3533";
    ctx.font = 'italic 400 28px "Cormorant Garamond", Georgia, serif';
    const excerptLines = wrapLines(ctx, `“${poem.excerpt}”`, width - 190);
    excerptLines.forEach((line, idx) => {
      ctx.fillText(line, width / 2, ruleY + 130 + idx * 42);
    });

    ctx.fillStyle = "#8a6d70";
    ctx.font = 'italic 400 21px "Cormorant Garamond", Georgia, serif';
    const dedLines = wrapLines(ctx, poem.dedication, width - 220);
    dedLines.forEach((line, idx) => {
      ctx.fillText(line, width / 2, 835 + idx * 30);
    });
  } else {
    ctx.textAlign = "left";
    ctx.fillStyle = "#8a6d70";
    ctx.font = '500 15px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(poem.title.toUpperCase(), 96, 118);

    ctx.fillStyle = "#221d1c";
    ctx.font = '400 24px "Cormorant Garamond", Georgia, serif';
    let y = 195;
    for (const stanza of poem.stanzas) {
      for (const line of stanza) {
        const wrapped = wrapLines(ctx, line, width - 180);
        for (const wl of wrapped) {
          ctx.fillText(wl, 96, y);
          y += 38;
        }
      }
      y += 28;
    }

    ctx.textAlign = "center";
    ctx.fillStyle = "#8a6d70";
    ctx.font = '400 19px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(`— ${poem.number} —`, width / 2, 926);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createGildedEdgeTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#d9cdb9";
  ctx.fillRect(0, 0, 256, 512);
  for (let y = 0; y < 512; y += 3) {
    const shade = 195 + Math.floor(Math.random() * 42);
    ctx.fillStyle = `rgb(${shade}, ${shade - 12}, ${shade - 28})`;
    ctx.fillRect(0, y, 256, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    12,
    size / 2,
    size / 2,
    size / 2
  );
  grad.addColorStop(0, "rgba(0, 0, 0, 0.72)");
  grad.addColorStop(0.5, "rgba(0, 0, 0, 0.30)");
  grad.addColorStop(1, "rgba(0, 0, 0, 0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStoneFloorTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#171115";
  ctx.fillRect(0, 0, size, size);

  // Warm rose-copper & champagne mineral veins
  for (let i = 0; i < 45; i++) {
    ctx.strokeStyle =
      i % 2 === 0 ? "rgba(216,154,152,0.11)" : "rgba(243,218,198,0.065)";
    ctx.lineWidth = 0.9 + Math.random() * 1.5;
    ctx.beginPath();
    let x = Math.random() * size;
    let y = Math.random() * size;
    ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (Math.random() - 0.5) * 140;
      y += (Math.random() - 0.5) * 140;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Fine noise speckles
  for (let i = 0; i < 6000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillStyle =
      Math.random() > 0.5 ? "rgba(243,218,198,0.035)" : "rgba(0,0,0,0.07)";
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

export function createColophonTexture(maxAniso: number): THREE.CanvasTexture {
  const width = 768;
  const height = 512;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  createParchmentBase(ctx, width, height, false);

  ctx.textAlign = "center";
  ctx.fillStyle = "#8a6d70";
  ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("COLOPHON", width / 2, 110);

  ctx.fillStyle = "#1b1918";
  ctx.font = '500 50px "Cormorant Garamond", Georgia, serif';
  ctx.fillText("The Unspoken", width / 2, 185);

  ctx.fillStyle = "#5c5350";
  ctx.font = 'italic 400 28px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(
    "“Words penned in solitude, gathered for those who listen.”",
    width / 2,
    255
  );

  ctx.strokeStyle = "rgba(184,149,152,0.55)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 90, 300);
  ctx.lineTo(width / 2 + 90, 300);
  ctx.stroke();

  ctx.fillStyle = "#2b2523";
  ctx.font = '500 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("BY CALVIN SELASSIE", width / 2, 365);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}
