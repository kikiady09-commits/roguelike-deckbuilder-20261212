// Emberfall Reliquary — all canvas painting. Layered procedural scene:
// burning-library backdrop, hooded keeper, painted foes, fanned hand of cards.
// render() also rebuilds s.hits (click targets) every frame.
import { W, H, CARD_BY_ID, ENEMIES, NODE_TYPES, RELIC_BY_ID, STATUS_META,
         cardStats, cardText, RARITY } from './config.js';
import { enemyPos, reachable } from './world.js';

const INK = '#f3e5cf', DIM = '#c9b48f', AMBER = '#ffb347', TEAL = '#3fd8c2';
let grain = null;
function grainPattern(ctx) {
  if (grain) return grain;
  const c = document.createElement('canvas'); c.width = c.height = 220;
  const g = c.getContext('2d'), img = g.createImageData(220, 220);
  let seed = 12345;
  for (let i = 0; i < img.data.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const v = seed % 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 16;
  }
  g.putImageData(img, 0, 0);
  grain = ctx.createPattern(c, 'repeat');
  return grain;
}
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function text(ctx, str, x, y, size, color = INK, align = 'center', weight = 700, font = 'Georgia, serif') {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}
function wrap(ctx, str, x, y, maxW, lh, size, color) {
  ctx.font = `600 ${size}px Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const words = str.split(' '); let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) {
      ctx.fillStyle = color; ctx.fillText(line.trim(), x, yy); yy += lh; line = '';
    }
    line += word + ' ';
  }
  if (line.trim()) { ctx.fillStyle = color; ctx.fillText(line.trim(), x, yy); }
  return yy;
}
function hash(n) { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }

// ---- backdrop: the burning reliquary library -------------------------------
function backdrop(ctx, s, mood = 1) {
  const t = s.frozen ? 3.7 : s.time;
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#171021'); sky.addColorStop(.45, '#2b1626');
  sky.addColorStop(.78, '#47202a'); sky.addColorStop(1, '#1c0f14');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  // Great arched window with a smouldering moon.
  const win = ctx.createRadialGradient(880, 150, 30, 880, 190, 420);
  win.addColorStop(0, 'rgba(255,170,90,.5)'); win.addColorStop(.5, 'rgba(200,90,60,.18)');
  win.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = win; ctx.fillRect(420, 0, 860, 560);
  ctx.beginPath(); ctx.arc(880, 148, 64, 0, 7);
  const moon = ctx.createRadialGradient(862, 130, 8, 880, 148, 66);
  moon.addColorStop(0, '#ffe9c4'); moon.addColorStop(.8, '#ffb877'); moon.addColorStop(1, '#e07a4a');
  ctx.fillStyle = moon; ctx.fill();
  ctx.fillStyle = 'rgba(120,50,40,.35)';
  for (const [mx, my, mr] of [[858, 132, 12], [898, 162, 9], [884, 118, 6]]) {
    ctx.beginPath(); ctx.arc(mx, my, mr, 0, 7); ctx.fill();
  }
  // Distant shelves & arches silhouettes (three depth layers).
  for (let layer = 0; layer < 3; layer++) {
    const base = 470 - layer * 46, alpha = .34 + layer * .2;
    ctx.fillStyle = `rgba(${26 - layer * 5},${14 + layer * 2},${30 - layer * 4},${alpha})`;
    for (let i = 0; i < 9; i++) {
      const x = i * 152 - 30 + layer * 34, w = 104 - layer * 12;
      const hgt = 300 + hash(i * 7 + layer * 31) * 150 - layer * 40;
      ctx.fillRect(x, base - hgt, w, hgt);
      ctx.beginPath(); ctx.arc(x + w / 2, base - hgt, w / 2, Math.PI, 0); ctx.fill();
      // book spines in shelf rows, dim so the stage stays readable
      for (let shelf = 0; shelf < 5; shelf++) {
        const sy = base - hgt + 44 + shelf * ((hgt - 60) / 5);
        ctx.fillStyle = 'rgba(0,0,0,.45)';
        ctx.fillRect(x + 5, sy + 30, w - 10, 4);
        for (let b = 0; b < 7; b++) {
          if (hash(i * 31 + shelf * 7 + b + layer * 13) < .3) continue;
          const bx = x + 8 + b * ((w - 18) / 7);
          ctx.fillStyle = `hsla(${16 + hash(b * 3 + shelf + i) * 44},58%,${26 + hash(b + shelf) * 18}%,${.42 * mood})`;
          ctx.fillRect(bx, sy + 30 - (20 + hash(b * 11 + shelf) * 9), 6.5, 20 + hash(b * 11 + shelf) * 9);
        }
        ctx.fillStyle = `rgba(${26 - layer * 5},${14 + layer * 2},${30 - layer * 4},${alpha})`;
      }
    }
  }
  // Pillars framing the stage.
  for (const px of [26, W - 74]) {
    const pg = ctx.createLinearGradient(px, 0, px + 48, 0);
    pg.addColorStop(0, '#120a16'); pg.addColorStop(.5, '#3a2438'); pg.addColorStop(1, '#0e0812');
    ctx.fillStyle = pg; ctx.fillRect(px, 40, 48, 560);
    ctx.fillStyle = '#4a2f42'; ctx.fillRect(px - 6, 40, 60, 22); ctx.fillRect(px - 6, 578, 60, 22);
    ctx.strokeStyle = 'rgba(255,179,71,.25)'; ctx.lineWidth = 2;
    ctx.strokeRect(px + 8, 90, 32, 460);
  }
  // Hanging lanterns, swaying.
  for (let i = 0; i < 5; i++) {
    const lx = 190 + i * 225, sway = Math.sin(t * .7 + i * 1.7) * 9;
    const ly = 118 + (i % 2) * 34;
    ctx.strokeStyle = 'rgba(20,12,20,.9)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(lx, 0); ctx.quadraticCurveTo(lx + sway * .4, ly / 2, lx + sway, ly); ctx.stroke();
    const glow = ctx.createRadialGradient(lx + sway, ly + 14, 2, lx + sway, ly + 14, 74);
    glow.addColorStop(0, 'rgba(255,190,100,.75)'); glow.addColorStop(1, 'rgba(255,140,60,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(lx + sway, ly + 14, 74, 0, 7); ctx.fill();
    ctx.fillStyle = '#241420'; rr(ctx, lx + sway - 13, ly, 26, 34, 6); ctx.fill();
    ctx.fillStyle = '#ffcf8a'; rr(ctx, lx + sway - 8, ly + 6, 16, 22, 4); ctx.fill();
    ctx.fillStyle = '#fff3d6'; ctx.beginPath(); ctx.arc(lx + sway, ly + 17, 4.5, 0, 7); ctx.fill();
  }
  // Stone floor with lava seams.
  const floor = ctx.createLinearGradient(0, 470, 0, H);
  floor.addColorStop(0, '#33202e'); floor.addColorStop(.4, '#241622'); floor.addColorStop(1, '#140b12');
  ctx.fillStyle = floor; ctx.fillRect(0, 470, W, H - 470);
  ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.moveTo(i * 118 - 40, 470); ctx.lineTo(i * 150 - 120, H); ctx.stroke(); }
  for (const fy of [512, 566, 632]) { ctx.beginPath(); ctx.moveTo(0, fy); ctx.lineTo(W, fy); ctx.stroke(); }
  for (let i = 0; i < 7; i++) {
    const lx = 90 + hash(i * 17) * 1100, ly = 492 + hash(i * 23) * 190;
    const lg = ctx.createRadialGradient(lx, ly, 1, lx, ly, 60 + hash(i) * 70);
    lg.addColorStop(0, `rgba(255,${110 + Math.sin(t * 2 + i) * 30},40,.34)`);
    lg.addColorStop(1, 'rgba(255,80,30,0)');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.ellipse(lx, ly, 90, 20, 0, 0, 7); ctx.fill();
  }
  // Drifting embers.
  for (let i = 0; i < 80; i++) {
    const speed = 14 + hash(i * 3) * 30;
    const ex = (hash(i * 7) * W + Math.sin(t * .6 + i) * 22 + W) % W;
    const ey = H - ((hash(i * 11) * H + t * speed) % H);
    const tw = .35 + .65 * Math.abs(Math.sin(t * 2.4 + i * 2.1));
    ctx.fillStyle = `rgba(255,${150 + hash(i) * 70},70,${tw * .8})`;
    ctx.beginPath(); ctx.arc(ex, ey, 1 + hash(i * 5) * 2.1, 0, 7); ctx.fill();
  }
}
function finish(ctx, s) {
  ctx.fillStyle = grainPattern(ctx); ctx.fillRect(0, 0, W, H);
  const v = ctx.createRadialGradient(W / 2, H / 2, H * .42, W / 2, H / 2, H * .95);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(5,2,8,.62)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  if (s.flash > 0) { ctx.fillStyle = `rgba(255,60,40,${s.flash * .22})`; ctx.fillRect(0, 0, W, H); }
}

// ---- icons -----------------------------------------------------------------
export function drawIcon(ctx, name, x, y, r, color = AMBER) {
  ctx.save(); ctx.translate(x, y);
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = Math.max(2, r * .18);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const u = r / 10;
  switch (name) {
    case 'sword':
      // blade: a tapered diagonal with a bright edge, guard, grip, pommel
      ctx.beginPath(); ctx.moveTo(-2.5 * u, 2.5 * u); ctx.lineTo(4.5 * u, -6.5 * u);
      ctx.lineTo(8.5 * u, -8.5 * u); ctx.lineTo(6.5 * u, -4.5 * u); ctx.lineTo(2.5 * u, 2.5 * u);
      ctx.closePath(); ctx.fill();
      ctx.lineWidth = 2.6 * u;
      ctx.beginPath(); ctx.moveTo(-5.5 * u, -.5 * u); ctx.lineTo(.5 * u, 5.5 * u); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-2.5 * u, 2.5 * u); ctx.lineTo(-6.5 * u, 6.5 * u); ctx.stroke();
      ctx.beginPath(); ctx.arc(-7.5 * u, 7.5 * u, 1.9 * u, 0, 7); ctx.fill(); break;
    case 'shield':
      ctx.beginPath(); ctx.moveTo(0, -9 * u); ctx.lineTo(8 * u, -5 * u); ctx.lineTo(8 * u, 2 * u);
      ctx.quadraticCurveTo(8 * u, 8 * u, 0, 10 * u); ctx.quadraticCurveTo(-8 * u, 8 * u, -8 * u, 2 * u);
      ctx.lineTo(-8 * u, -5 * u); ctx.closePath(); ctx.fill(); break;
    case 'flame':
      ctx.beginPath(); ctx.moveTo(0, -10 * u);
      ctx.quadraticCurveTo(7 * u, -2 * u, 6 * u, 3 * u);
      ctx.quadraticCurveTo(5 * u, 9 * u, 0, 9 * u);
      ctx.quadraticCurveTo(-5 * u, 9 * u, -6 * u, 3 * u);
      ctx.quadraticCurveTo(-6 * u, -3 * u, -2 * u, -6 * u);
      ctx.quadraticCurveTo(-1 * u, -3 * u, 1 * u, -2 * u);
      ctx.quadraticCurveTo(2 * u, -6 * u, 0, -10 * u); ctx.fill(); break;
    case 'heart':
      ctx.beginPath(); ctx.moveTo(0, 8 * u);
      ctx.bezierCurveTo(-11 * u, -1 * u, -6 * u, -9 * u, 0, -4 * u);
      ctx.bezierCurveTo(6 * u, -9 * u, 11 * u, -1 * u, 0, 8 * u); ctx.fill(); break;
    case 'coin':
      ctx.beginPath(); ctx.arc(0, 0, 8 * u, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(90,50,10,.8)'; ctx.beginPath(); ctx.arc(0, 0, 5 * u, 0, 7); ctx.stroke(); break;
    case 'skull':
      ctx.beginPath(); ctx.arc(0, -2 * u, 7.5 * u, Math.PI * .95, Math.PI * 2.05);
      ctx.lineTo(4 * u, 7 * u); ctx.lineTo(-4 * u, 7 * u); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#1c0f14';
      ctx.beginPath(); ctx.arc(-3 * u, -1 * u, 2 * u, 0, 7); ctx.arc(3 * u, -1 * u, 2 * u, 0, 7); ctx.fill(); break;
    case 'eye':
      ctx.beginPath(); ctx.moveTo(-9 * u, 0); ctx.quadraticCurveTo(0, -8 * u, 9 * u, 0);
      ctx.quadraticCurveTo(0, 8 * u, -9 * u, 0); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 3.2 * u, 0, 7); ctx.fill(); break;
    case 'gem':
      ctx.beginPath(); ctx.moveTo(0, 9 * u); ctx.lineTo(-8 * u, -2 * u); ctx.lineTo(-4 * u, -8 * u);
      ctx.lineTo(4 * u, -8 * u); ctx.lineTo(8 * u, -2 * u); ctx.closePath(); ctx.fill(); break;
    case 'crown':
      ctx.beginPath(); ctx.moveTo(-9 * u, 6 * u); ctx.lineTo(-9 * u, -5 * u); ctx.lineTo(-4 * u, 0);
      ctx.lineTo(0, -9 * u); ctx.lineTo(4 * u, 0); ctx.lineTo(9 * u, -5 * u); ctx.lineTo(9 * u, 6 * u);
      ctx.closePath(); ctx.fill(); break;
    case 'up': ctx.beginPath(); ctx.moveTo(0, -9 * u); ctx.lineTo(7 * u, 1 * u); ctx.lineTo(2.5 * u, 1 * u);
      ctx.lineTo(2.5 * u, 9 * u); ctx.lineTo(-2.5 * u, 9 * u); ctx.lineTo(-2.5 * u, 1 * u); ctx.lineTo(-7 * u, 1 * u);
      ctx.closePath(); ctx.fill(); break;
    case 'down': ctx.scale(1, -1); drawIcon(ctx, 'up', 0, 0, r, color); break;
    case 'crack':
      ctx.beginPath(); ctx.moveTo(2 * u, -9 * u); ctx.lineTo(-3 * u, -1 * u); ctx.lineTo(2 * u, 1 * u);
      ctx.lineTo(-2 * u, 9 * u); ctx.stroke(); break;
    case 'leaf':
      ctx.beginPath(); ctx.moveTo(-7 * u, 7 * u);
      ctx.quadraticCurveTo(-8 * u, -7 * u, 8 * u, -8 * u);
      ctx.quadraticCurveTo(8 * u, 7 * u, -7 * u, 7 * u); ctx.fill(); break;
    case 'ring': ctx.beginPath(); ctx.arc(0, 2 * u, 6 * u, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -6 * u, 3 * u, 0, 7); ctx.fill(); break;
    case 'lens': ctx.beginPath(); ctx.arc(-2 * u, -2 * u, 6.5 * u, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(3 * u, 3 * u); ctx.lineTo(8 * u, 8 * u); ctx.stroke(); break;
    case 'thorn': ctx.beginPath(); ctx.moveTo(0, 9 * u); ctx.quadraticCurveTo(1 * u, 0, 0, -9 * u); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -2 * u); ctx.lineTo(7 * u, -7 * u); ctx.moveTo(0, 3 * u); ctx.lineTo(-7 * u, -2 * u); ctx.stroke(); break;
    case 'quill': ctx.beginPath(); ctx.moveTo(-7 * u, 8 * u);
      ctx.quadraticCurveTo(-6 * u, -8 * u, 8 * u, -9 * u);
      ctx.quadraticCurveTo(7 * u, 4 * u, -7 * u, 8 * u); ctx.fill(); break;
    case 'boot': ctx.beginPath(); ctx.moveTo(-4 * u, -9 * u); ctx.lineTo(3 * u, -9 * u); ctx.lineTo(3 * u, 2 * u);
      ctx.lineTo(9 * u, 5 * u); ctx.lineTo(9 * u, 9 * u); ctx.lineTo(-4 * u, 9 * u); ctx.closePath(); ctx.fill(); break;
    case 'cloak': ctx.beginPath(); ctx.moveTo(0, -9 * u);
      ctx.quadraticCurveTo(9 * u, -4 * u, 7 * u, 9 * u); ctx.lineTo(-7 * u, 9 * u);
      ctx.quadraticCurveTo(-9 * u, -4 * u, 0, -9 * u); ctx.fill(); break;
    default: ctx.beginPath(); ctx.arc(0, 0, 6 * u, 0, 7); ctx.fill();
  }
  ctx.restore();
}

// ---- characters --------------------------------------------------------------
function shadow(ctx, x, y, w) {
  ctx.fillStyle = 'rgba(0,0,0,.45)';
  ctx.beginPath(); ctx.ellipse(x, y + 8, w, w * .18, 0, 0, 7); ctx.fill();
}
function drawKeeper(ctx, s, x, groundY) {
  const t = s.frozen ? 3.7 : s.time;
  const bob = Math.sin(t * 2.1) * 3;
  shadow(ctx, x, groundY, 66);
  const glow = ctx.createRadialGradient(x + 62, groundY - 128 + bob, 4, x + 62, groundY - 128 + bob, 130);
  glow.addColorStop(0, 'rgba(255,190,100,.5)'); glow.addColorStop(1, 'rgba(255,140,60,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x + 62, groundY - 128 + bob, 130, 0, 7); ctx.fill();
  // Cloak: layered teal-ember folds.
  for (let layer = 0; layer < 3; layer++) {
    const sway = Math.sin(t * 1.6 + layer) * (4 + layer * 3);
    const g = ctx.createLinearGradient(x, groundY - 210, x, groundY);
    g.addColorStop(0, ['#14555c', '#0f4249', '#0a3038'][layer]);
    g.addColorStop(1, ['#0a2e33', '#072227', '#04161a'][layer]);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 14 + layer * 8, groundY - 196 + bob);
    ctx.quadraticCurveTo(x - 62 - layer * 6 + sway, groundY - 90, x - 54 - layer * 4 + sway, groundY);
    ctx.lineTo(x + 52 - layer * 4, groundY);
    ctx.quadraticCurveTo(x + 46 - layer * 6, groundY - 110, x + 16 - layer * 8, groundY - 196 + bob);
    ctx.closePath(); ctx.fill();
  }
  // Ember trim + belt of keys.
  ctx.strokeStyle = 'rgba(255,150,70,.85)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x - 50, groundY - 6); ctx.quadraticCurveTo(x, groundY + 4, x + 48, groundY - 6); ctx.stroke();
  ctx.fillStyle = '#3a2418'; ctx.fillRect(x - 34, groundY - 104 + bob, 68, 13);
  ctx.fillStyle = AMBER;
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(x - 24 + i * 16, groundY - 84 + bob, 4, 0, 7); ctx.fill(); }
  // Hood and shadowed face, two ember eyes.
  const hy = groundY - 216 + bob;
  const hg = ctx.createLinearGradient(x, hy - 46, x, hy + 40);
  hg.addColorStop(0, '#1a6a72'); hg.addColorStop(1, '#0a3038');
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.moveTo(x, hy - 52);
  ctx.quadraticCurveTo(x + 44, hy - 34, x + 38, hy + 26);
  ctx.quadraticCurveTo(x, hy + 44, x - 38, hy + 26);
  ctx.quadraticCurveTo(x - 44, hy - 34, x, hy - 52);
  ctx.fill();
  ctx.fillStyle = '#0b0d14';
  ctx.beginPath(); ctx.ellipse(x, hy - 2, 24, 30, 0, 0, 7); ctx.fill();
  for (const ex of [-9, 9]) {
    const eg = ctx.createRadialGradient(x + ex, hy - 6, 1, x + ex, hy - 6, 9);
    eg.addColorStop(0, '#ffe9b0'); eg.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(x + ex, hy - 6, 9, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(x + ex, hy - 6, 2.6, 0, 7); ctx.fill();
  }
  // Scarf, satchel of pages, lantern staff.
  ctx.fillStyle = '#a34a2c';
  ctx.beginPath(); ctx.moveTo(x - 28, hy + 28); ctx.quadraticCurveTo(x, hy + 40, x + 28, hy + 28);
  ctx.lineTo(x + 16, hy + 52 + Math.sin(t * 2.4) * 3); ctx.lineTo(x + 2, hy + 44);
  ctx.lineTo(x - 10, hy + 56); ctx.lineTo(x - 20, hy + 40); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,190,120,.6)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x - 24, hy + 33); ctx.quadraticCurveTo(x, hy + 44, x + 24, hy + 33); ctx.stroke();
  ctx.fillStyle = '#5a3a22'; rr(ctx, x - 66, groundY - 118 + bob, 40, 46, 7); ctx.fill();
  ctx.fillStyle = '#e8d9b8'; rr(ctx, x - 60, groundY - 128 + bob, 28, 20, 3); ctx.fill();
  ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + 52, groundY); ctx.lineTo(x + 60, groundY - 196 + bob); ctx.stroke();
  const lx = x + 62, ly = groundY - 128 + bob;
  ctx.strokeStyle = '#2a1a20'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x + 60, groundY - 196 + bob); ctx.lineTo(lx, ly - 26); ctx.stroke();
  ctx.fillStyle = '#241420'; rr(ctx, lx - 16, ly - 26, 32, 44, 7); ctx.fill();
  ctx.strokeStyle = AMBER; ctx.lineWidth = 2; rr(ctx, lx - 16, ly - 26, 32, 44, 7); ctx.stroke();
  const flame = 1 + Math.sin(t * 9) * .12;
  ctx.save(); ctx.translate(lx, ly - 4); ctx.scale(flame, flame);
  drawIcon(ctx, 'flame', 0, 0, 13, '#ffcf8a'); ctx.restore();
}
function drawEnemy(ctx, s, e) {
  const def = ENEMIES[e.kind], pos = enemyPos(s, e);
  const t = s.frozen ? 3.7 : s.time;
  const sc = def.scale;
  const x = pos.x - e.lunge * 46, groundY = pos.y;
  const bob = Math.sin(t * 2 + e.seed) * 4 * sc;
  const bodyH = 168 * sc;
  shadow(ctx, x, groundY, 74 * sc);
  const hue = def.hue;
  const body = ctx.createLinearGradient(x, groundY - bodyH, x, groundY);
  body.addColorStop(0, `hsl(${hue},42%,${e.flash > .3 ? 62 : 30}%)`);
  body.addColorStop(1, `hsl(${hue},48%,${e.flash > .3 ? 44 : 14}%)`);
  ctx.fillStyle = body;
  if (e.kind === 'hound') {
    ctx.beginPath(); ctx.ellipse(x, groundY - 62 * sc + bob, 78 * sc, 44 * sc, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x - 74 * sc, groundY - 96 * sc + bob, 34 * sc, 28 * sc, -.3, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 96 * sc, groundY - 84 * sc + bob);
    ctx.lineTo(x - 128 * sc, groundY - 66 * sc + bob); ctx.lineTo(x - 92 * sc, groundY - 58 * sc + bob); ctx.fill();
    for (const lx of [-52, -26, 34, 58]) ctx.fillRect(x + lx * sc - 7 * sc, groundY - 52 * sc, 14 * sc, 52 * sc);
    ctx.strokeStyle = body; ctx.lineWidth = 11 * sc; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x + 74 * sc, groundY - 78 * sc + bob);
    ctx.quadraticCurveTo(x + 112 * sc, groundY - 120 * sc + Math.sin(t * 6 + e.seed) * 8, x + 96 * sc, groundY - 140 * sc); ctx.stroke();
    // cracked ember hide
    ctx.strokeStyle = 'rgba(255,140,60,.8)'; ctx.lineWidth = 2.4;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      const cx = x - 50 * sc + i * 26 * sc, cy = groundY - (60 + hash(i + e.seed) * 40) * sc + bob;
      ctx.moveTo(cx, cy); ctx.lineTo(cx + 12 * sc, cy + 12 * sc); ctx.lineTo(cx + 4 * sc, cy + 24 * sc); ctx.stroke();
    }
  } else if (e.kind === 'wraith') {
    ctx.beginPath();
    ctx.moveTo(x, groundY - bodyH + bob);
    ctx.quadraticCurveTo(x + 62 * sc, groundY - bodyH * .72 + bob, x + 48 * sc, groundY - 30 * sc);
    for (let i = 0; i < 5; i++) {
      const wx = x + 48 * sc - i * 24 * sc;
      ctx.lineTo(wx - 12 * sc, groundY - (8 + (i % 2) * 22) * sc + Math.sin(t * 3 + i) * 4);
    }
    ctx.quadraticCurveTo(x - 62 * sc, groundY - bodyH * .72 + bob, x, groundY - bodyH + bob);
    ctx.fill();
    // mirror shards orbiting
    for (let i = 0; i < 4; i++) {
      const a = t * 1.3 + i * 1.57 + e.seed;
      const sx = x + Math.cos(a) * 76 * sc, sy = groundY - bodyH * .55 + Math.sin(a) * 34 * sc;
      ctx.fillStyle = 'rgba(160,240,230,.85)';
      ctx.beginPath(); ctx.moveTo(sx, sy - 16 * sc); ctx.lineTo(sx + 9 * sc, sy + 10 * sc);
      ctx.lineTo(sx - 9 * sc, sy + 10 * sc); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = body;
  } else {
    // Upright forms: imp, golem, knight, moth, saint share a robed silhouette
    // with kind-specific crowns, wings, armour and arms.
    const wdt = (e.kind === 'golem' || e.kind === 'saint' ? 84 : 58) * sc;
    ctx.beginPath();
    ctx.moveTo(x - wdt * .42, groundY - bodyH + bob);
    ctx.quadraticCurveTo(x - wdt, groundY - bodyH * .45, x - wdt * .82, groundY);
    ctx.lineTo(x + wdt * .82, groundY);
    ctx.quadraticCurveTo(x + wdt, groundY - bodyH * .45, x + wdt * .42, groundY - bodyH + bob);
    ctx.quadraticCurveTo(x, groundY - bodyH - 26 * sc + bob, x - wdt * .42, groundY - bodyH + bob);
    ctx.fill();
    // arms
    ctx.strokeStyle = `hsl(${hue},44%,20%)`; ctx.lineWidth = 20 * sc; ctx.lineCap = 'round';
    const reach = e.lunge * 34;
    ctx.beginPath(); ctx.moveTo(x - wdt * .7, groundY - bodyH * .72 + bob);
    ctx.quadraticCurveTo(x - wdt - 26 * sc, groundY - bodyH * .4, x - wdt - 16 * sc - reach, groundY - bodyH * .22); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + wdt * .7, groundY - bodyH * .72 + bob);
    ctx.quadraticCurveTo(x + wdt + 26 * sc, groundY - bodyH * .4, x + wdt + 16 * sc, groundY - bodyH * .22); ctx.stroke();
    if (e.kind === 'moth') {
      for (const dir of [-1, 1]) {
        const flap = Math.sin(t * 7 + e.seed) * .22;
        ctx.save(); ctx.translate(x + dir * 30 * sc, groundY - bodyH * .78 + bob);
        ctx.rotate(dir * (.5 + flap));
        const wg = ctx.createRadialGradient(0, 0, 4, dir * 70 * sc, 0, 90 * sc);
        wg.addColorStop(0, 'rgba(255,214,140,.92)'); wg.addColorStop(1, 'rgba(190,120,60,.55)');
        ctx.fillStyle = wg;
        ctx.beginPath(); ctx.ellipse(dir * 58 * sc, 0, 62 * sc, 30 * sc, 0, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.ellipse(dir * 44 * sc, 40 * sc, 44 * sc, 22 * sc, 0, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(90,50,30,.8)';
        ctx.beginPath(); ctx.arc(dir * 66 * sc, -4 * sc, 9 * sc, 0, 7); ctx.fill();
        ctx.restore();
      }
    }
    if (e.kind === 'knight' || e.kind === 'saint') {
      const plate = ctx.createLinearGradient(x, groundY - bodyH * .86, x, groundY - bodyH * .44);
      plate.addColorStop(0, `hsl(${hue},34%,${e.flash > .3 ? 70 : 46}%)`);
      plate.addColorStop(1, `hsl(${hue},40%,${e.flash > .3 ? 52 : 26}%)`);
      ctx.fillStyle = plate;
      rr(ctx, x - wdt * .55, groundY - bodyH * .86 + bob, wdt * 1.1, bodyH * .42, 16 * sc); ctx.fill();
      ctx.strokeStyle = 'rgba(255,190,110,.9)'; ctx.lineWidth = 3;
      rr(ctx, x - wdt * .55, groundY - bodyH * .86 + bob, wdt * 1.1, bodyH * .42, 16 * sc); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, groundY - bodyH * .86 + bob); ctx.lineTo(x, groundY - bodyH * .44 + bob); ctx.stroke();
      // robe trim + hanging page-stoles
      ctx.strokeStyle = 'rgba(255,170,80,.65)'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(x - wdt * .78, groundY - 8); ctx.quadraticCurveTo(x, groundY + 4, x + wdt * .78, groundY - 8); ctx.stroke();
      for (const dir of [-1, 1]) {
        ctx.fillStyle = '#e8d9b8';
        ctx.save(); ctx.translate(x + dir * wdt * .34, groundY - bodyH * .34 + bob); ctx.rotate(dir * .08);
        ctx.fillRect(-13 * sc, 0, 26 * sc, 58 * sc);
        ctx.fillStyle = 'rgba(140,70,40,.85)';
        for (let l = 0; l < 4; l++) ctx.fillRect(-8 * sc, (10 + l * 12) * sc, 16 * sc, 2.6 * sc);
        ctx.restore();
      }
      drawIcon(ctx, 'flame', x, groundY - bodyH * .64 + bob, 21 * sc, '#ffcf8a');
    }
    if (e.kind === 'golem') { // melting wax drips + embedded pages
      ctx.fillStyle = `hsla(${hue},60%,52%,.9)`;
      for (let i = 0; i < 6; i++) {
        const dx = x - wdt * .7 + i * wdt * .28;
        ctx.beginPath(); ctx.ellipse(dx, groundY - bodyH * .9 + bob + hash(i + e.seed) * 26, 9 * sc, 22 * sc, 0, 0, 7); ctx.fill();
      }
      ctx.fillStyle = '#e8d9b8';
      ctx.save(); ctx.translate(x - 30 * sc, groundY - bodyH * .5); ctx.rotate(-.3);
      ctx.fillRect(-18 * sc, -24 * sc, 36 * sc, 48 * sc); ctx.restore();
    }
  }
  // Head, horns/crown, glowing eyes (shared, scaled).
  const hy = groundY - bodyH - (e.kind === 'hound' ? -72 * sc : 6 * sc) + bob;
  const hx = e.kind === 'hound' ? x - 78 * sc : x;
  if (e.kind !== 'hound') {
    ctx.fillStyle = `hsl(${hue},40%,${e.flash > .3 ? 60 : 24}%)`;
    ctx.beginPath(); ctx.ellipse(hx, hy, 34 * sc, 38 * sc, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = `hsl(${hue},46%,16%)`; ctx.lineWidth = 9 * sc; ctx.lineCap = 'round';
    for (const dir of e.kind === 'wraith' ? [] : [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(hx + dir * 26 * sc, hy - 26 * sc);
      ctx.quadraticCurveTo(hx + dir * 52 * sc, hy - 58 * sc, hx + dir * (e.kind === 'saint' ? 30 : 58) * sc,
        hy - (e.kind === 'saint' ? 92 : 66) * sc); ctx.stroke();
    }
    if (e.kind === 'saint') { // halo of burning pages
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + t * .25;
        const px = hx + Math.cos(a) * 88 * sc, py = hy - 58 * sc + Math.sin(a) * 26 * sc;
        ctx.save(); ctx.translate(px, py); ctx.rotate(a + 1.2);
        ctx.fillStyle = i % 2 ? '#f0dcb2' : '#ffb877';
        ctx.fillRect(-11 * sc, -15 * sc, 22 * sc, 30 * sc);
        ctx.fillStyle = 'rgba(120,60,30,.8)';
        for (let l = 0; l < 3; l++) ctx.fillRect(-7 * sc, (-8 + l * 7) * sc, 14 * sc, 2.4 * sc);
        ctx.restore();
      }
      const hg2 = ctx.createRadialGradient(hx, hy - 58 * sc, 6, hx, hy - 58 * sc, 130 * sc);
      hg2.addColorStop(0, 'rgba(255,190,100,.4)'); hg2.addColorStop(1, 'rgba(255,140,60,0)');
      ctx.fillStyle = hg2; ctx.beginPath(); ctx.arc(hx, hy - 58 * sc, 130 * sc, 0, 7); ctx.fill();
    }
    if (e.kind === 'imp') drawIcon(ctx, 'flame', hx, hy - 52 * sc, 17 * sc, '#ff9d5c');
    if (e.kind === 'knight') { ctx.fillStyle = '#2a141c'; ctx.fillRect(hx - 26 * sc, hy - 8 * sc, 52 * sc, 9 * sc); }
  }
  const eyeY = e.kind === 'hound' ? hy - 6 * sc : hy - 4 * sc;
  for (const dir of [-1, 1]) {
    const ex = hx + dir * 13 * sc;
    const eg = ctx.createRadialGradient(ex, eyeY, 1, ex, eyeY, 13 * sc);
    eg.addColorStop(0, e.kind === 'wraith' ? 'rgba(160,255,240,.95)' : 'rgba(255,220,150,.95)');
    eg.addColorStop(1, 'rgba(255,140,60,0)');
    ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(ex, eyeY, 13 * sc, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff3d6'; ctx.beginPath(); ctx.arc(ex, eyeY, 3 * sc, 0, 7); ctx.fill();
  }
  // Burning status: flames licking the body.
  if (e.status.burn) {
    for (let i = 0; i < 6; i++) {
      const fx = x - 46 * Math.min(sc, 1.1) + i * 19 * Math.min(sc, 1.1) + Math.sin(t * 8 + i * 2) * 4;
      drawIcon(ctx, 'flame', fx, groundY - 30 - hash(i + e.seed) * 66,
        12 + Math.sin(t * 10 + i) * 3.5, i % 2 ? '#ff8a4c' : '#ffcf8a');
    }
  }
  return { x, groundY, topY: hy - 60 * sc, sc };
}
function statusChips(ctx, status, cx, y) {
  const entries = Object.entries(status || {}).filter(([, v]) => v > 0);
  if (!entries.length) return;
  const w = entries.length * 62;
  entries.forEach(([k, v], i) => {
    const meta = STATUS_META[k], x = cx - w / 2 + i * 62;
    ctx.fillStyle = 'rgba(16,8,18,.82)'; rr(ctx, x, y, 56, 26, 13); ctx.fill();
    ctx.strokeStyle = meta.color; ctx.lineWidth = 1.6; rr(ctx, x, y, 56, 26, 13); ctx.stroke();
    drawIcon(ctx, meta.icon, x + 15, y + 13, 9, meta.color);
    text(ctx, `${v}`, x + 38, y + 14, 16, INK);
  });
}
function hpBar(ctx, cx, y, w, hp, maxHp, block) {
  ctx.fillStyle = 'rgba(10,5,12,.85)'; rr(ctx, cx - w / 2, y, w, 24, 8); ctx.fill();
  const frac = Math.max(0, hp / maxHp);
  const g = ctx.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
  g.addColorStop(0, frac > .35 ? '#e04a3a' : '#ff2e4d'); g.addColorStop(1, '#ff8a5c');
  ctx.fillStyle = g; if (frac > 0) { rr(ctx, cx - w / 2 + 2, y + 2, (w - 4) * frac, 20, 6); ctx.fill(); }
  text(ctx, `${hp} / ${maxHp}`, cx, y + 13, 15, '#fff3e0');
  if (block > 0) {
    ctx.fillStyle = '#173a4d'; ctx.beginPath(); ctx.arc(cx - w / 2 - 4, y + 12, 19, 0, 7); ctx.fill();
    ctx.strokeStyle = '#7ec8ff'; ctx.lineWidth = 2; ctx.stroke();
    ctx.globalAlpha = .4;
    drawIcon(ctx, 'shield', cx - w / 2 - 4, y + 12, 13, '#bfe6ff');
    ctx.globalAlpha = 1;
    text(ctx, `${block}`, cx - w / 2 - 4, y + 13, 16, '#eaf7ff');
  }
}
function intentBubble(ctx, s, e, topY, x) {
  const mv = e.intent; if (!mv) return;
  const t = s.frozen ? 3.7 : s.time;
  const bobY = Math.sin(t * 2.6 + e.seed) * 4;
  let icon = 'sword', label = '', color = '#ff8a4c';
  if (mv.kind === 'attack') { icon = 'sword'; label = `${mv.shown}${mv.hits > 1 ? `×${mv.hits}` : ''}`; }
  else if (mv.kind === 'block') { icon = 'shield'; label = `${mv.n}`; color = '#7ec8ff'; }
  else if (mv.kind === 'buff') { icon = 'up'; label = `+${mv.n} Str`; color = '#ffd166'; }
  else { icon = 'eye'; label = mv.status === 'weak' ? `Weak ${mv.n}` : `Vuln ${mv.n}`; color = '#b79cff'; }
  const w = Math.max(92, label.length * 15 + 52);
  const bx = x - w / 2, by = Math.max(118, topY - 58 + bobY);
  ctx.fillStyle = 'rgba(18,8,20,.92)'; rr(ctx, bx, by, w, 46, 14); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 2.4; rr(ctx, bx, by, w, 46, 14); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 9, by + 46); ctx.lineTo(x + 9, by + 46); ctx.lineTo(x, by + 58);
  ctx.closePath(); ctx.fillStyle = 'rgba(18,8,20,.92)'; ctx.fill();
  drawIcon(ctx, icon, bx + 28, by + 23, 16, color);
  text(ctx, label, bx + w / 2 + 14, by + 24, 21, INK);
}

// ---- cards -------------------------------------------------------------------
function cardArt(ctx, art, x, y, w, h, seed) {
  ctx.save(); rr(ctx, x, y, w, h, 8); ctx.clip();
  const sky = ctx.createLinearGradient(x, y, x, y + h);
  const hues = { flame: 20, shield: 195, spark: 34, twin: 16, dagger: 265, wind: 170, shelf: 36,
    book: 8, wave: 200, coal: 24, wavefire: 12, shards: 190, quill: 46, seal: 350, pyre: 14,
    ward: 160, heart: 6, cataclysm: 280, phoenix: 28, skull: 260, vault: 42, wildfire: 18,
    coin: 44, wind2: 175 };
  const hue = hues[art] ?? 24;
  sky.addColorStop(0, `hsl(${hue},52%,26%)`); sky.addColorStop(.7, `hsl(${hue},58%,15%)`);
  sky.addColorStop(1, `hsl(${hue},64%,9%)`);
  ctx.fillStyle = sky; ctx.fillRect(x, y, w, h);
  // shelf silhouettes + moon in every vignette
  ctx.fillStyle = 'rgba(0,0,0,.4)';
  for (let i = 0; i < 4; i++) ctx.fillRect(x + 6 + i * (w / 4), y + h * .34, w / 5.4, h * .66);
  const mg = ctx.createRadialGradient(x + w * .78, y + h * .24, 2, x + w * .78, y + h * .24, w * .3);
  mg.addColorStop(0, 'rgba(255,226,180,.95)'); mg.addColorStop(1, 'rgba(255,160,80,0)');
  ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(x + w * .78, y + h * .24, w * .3, 0, 7); ctx.fill();
  const cx = x + w / 2, cy = y + h * .56, u = w / 100;
  const glow = (gx, gy, r, col) => {
    const g = ctx.createRadialGradient(gx, gy, 1, gx, gy, r);
    g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(gx, gy, r, 0, 7); ctx.fill();
  };
  switch (art) {
    case 'flame': case 'pyre': case 'wildfire': case 'wavefire': case 'coal':
    case 'spark': case 'twin':
      glow(cx, cy, 52 * u, 'rgba(255,150,60,.75)');
      drawIcon(ctx, 'flame', cx, cy, 40 * u, '#ffb347');
      drawIcon(ctx, 'flame', cx - 26 * u, cy + 14 * u, 24 * u, '#ff7a3c');
      drawIcon(ctx, 'flame', cx + 27 * u, cy + 16 * u, 20 * u, '#ffcf8a');
      if (art === 'wavefire' || art === 'wildfire') {
        ctx.strokeStyle = 'rgba(255,170,80,.9)'; ctx.lineWidth = 4 * u;
        ctx.beginPath(); ctx.moveTo(x + 4, y + h - 12 * u);
        for (let i = 0; i <= 6; i++) ctx.lineTo(x + 4 + i * w / 6, y + h - (12 + (i % 2) * 16) * u);
        ctx.stroke();
      }
      break;
    case 'shield': case 'ward': case 'vault':
      glow(cx, cy, 50 * u, 'rgba(110,220,255,.55)');
      drawIcon(ctx, 'shield', cx, cy, 42 * u, '#9fd8ff');
      drawIcon(ctx, 'flame', cx, cy, 18 * u, '#ffb347'); break;
    case 'dagger': case 'shards':
      glow(cx, cy, 48 * u, 'rgba(190,150,255,.5)');
      for (const [dx, rot] of [[-24, -.5], [0, 0], [24, .5]]) {
        ctx.save(); ctx.translate(cx + dx * u, cy); ctx.rotate(rot);
        drawIcon(ctx, 'sword', 0, 0, 36 * u, '#e6dcff'); ctx.restore();
      } break;
    case 'book': case 'shelf': case 'seal': case 'quill': {
      ctx.fillStyle = '#e8d9b8';
      ctx.beginPath(); ctx.moveTo(cx, cy - 26 * u);
      ctx.quadraticCurveTo(cx - 38 * u, cy - 40 * u, cx - 40 * u, cy + 26 * u);
      ctx.quadraticCurveTo(cx - 18 * u, cy + 14 * u, cx, cy + 28 * u);
      ctx.quadraticCurveTo(cx + 18 * u, cy + 14 * u, cx + 40 * u, cy + 26 * u);
      ctx.quadraticCurveTo(cx + 38 * u, cy - 40 * u, cx, cy - 26 * u); ctx.fill();
      ctx.strokeStyle = 'rgba(120,80,50,.8)'; ctx.lineWidth = 2 * u;
      for (let l = 0; l < 4; l++) {
        ctx.beginPath(); ctx.moveTo(cx - 32 * u, cy - 16 * u + l * 12 * u);
        ctx.lineTo(cx - 7 * u, cy - 10 * u + l * 12 * u);
        ctx.moveTo(cx + 7 * u, cy - 10 * u + l * 12 * u);
        ctx.lineTo(cx + 32 * u, cy - 16 * u + l * 12 * u); ctx.stroke();
      }
      if (art === 'seal') drawIcon(ctx, 'heart', cx, cy + 22 * u, 15 * u, '#e04a5a');
      if (art === 'quill') drawIcon(ctx, 'quill', cx + 24 * u, cy - 8 * u, 26 * u, '#ffd166');
      if (art === 'book') drawIcon(ctx, 'crack', cx, cy, 26 * u, '#ff8a4c');
      break; }
    case 'heart': glow(cx, cy, 54 * u, 'rgba(255,110,80,.8)');
      drawIcon(ctx, 'heart', cx, cy, 40 * u, '#ff6b5c');
      drawIcon(ctx, 'flame', cx, cy - 26 * u, 20 * u, '#ffcf8a'); break;
    case 'phoenix': glow(cx, cy, 54 * u, 'rgba(255,170,70,.8)');
      for (const dir of [-1, 1]) {
        ctx.fillStyle = '#ff9d5c';
        ctx.beginPath(); ctx.moveTo(cx, cy + 8 * u);
        ctx.quadraticCurveTo(cx + dir * 52 * u, cy - 38 * u, cx + dir * 44 * u, cy + 16 * u);
        ctx.quadraticCurveTo(cx + dir * 20 * u, cy + 2 * u, cx, cy + 8 * u); ctx.fill();
      }
      drawIcon(ctx, 'flame', cx, cy, 30 * u, '#ffcf8a'); break;
    case 'skull': glow(cx, cy, 50 * u, 'rgba(183,156,255,.55)');
      drawIcon(ctx, 'skull', cx, cy, 42 * u, '#e9e2ff');
      drawIcon(ctx, 'flame', cx - 13 * u, cy - 6 * u, 10 * u, '#ff9d5c');
      drawIcon(ctx, 'flame', cx + 13 * u, cy - 6 * u, 10 * u, '#ff9d5c'); break;
    case 'cataclysm': glow(cx, cy, 58 * u, 'rgba(200,120,255,.7)');
      drawIcon(ctx, 'eye', cx, cy - 8 * u, 40 * u, '#d9c6ff');
      drawIcon(ctx, 'flame', cx, cy + 30 * u, 26 * u, '#ff8a4c'); break;
    case 'coin': glow(cx, cy, 50 * u, 'rgba(255,209,102,.7)');
      drawIcon(ctx, 'coin', cx - 18 * u, cy + 8 * u, 28 * u, '#ffd166');
      drawIcon(ctx, 'coin', cx + 20 * u, cy - 8 * u, 34 * u, '#ffdf8a'); break;
    case 'wave': case 'wind': case 'wind2':
      ctx.strokeStyle = art === 'wave' ? 'rgba(140,220,255,.95)' : 'rgba(160,255,240,.9)';
      ctx.lineWidth = 5 * u; ctx.lineCap = 'round';
      for (let r = 0; r < 3; r++) {
        ctx.beginPath();
        for (let i = 0; i <= 20; i++) {
          const px = x + 8 + (w - 16) * i / 20;
          const py = cy - 22 * u + r * 22 * u + Math.sin(i * .9 + r * 2 + seed) * 8 * u;
          i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
        ctx.stroke();
      }
      break;
    default: drawIcon(ctx, 'flame', cx, cy, 36 * u, AMBER);
  }
  // embers in the vignette
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = `rgba(255,190,110,${.35 + hash(i + seed) * .6})`;
    ctx.beginPath();
    ctx.arc(x + hash(i * 3 + seed) * w, y + hash(i * 7 + seed) * h, 1.6 * u, 0, 7); ctx.fill();
  }
  ctx.restore();
}
export function drawCard(ctx, inst, cx, cy, w, opts = {}) {
  const def = CARD_BY_ID[inst.id], st = cardStats(inst);
  const h = w * 1.42, x = cx - w / 2, y = cy - h / 2;
  const rar = RARITY[def.rarity];
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(opts.rot || 0); ctx.translate(-cx, -cy);
  ctx.shadowColor = opts.selected || opts.hover ? rar.glow : 'rgba(0,0,0,.65)';
  ctx.shadowBlur = opts.selected || opts.hover ? 34 : 16;
  ctx.shadowOffsetY = 8;
  const body = ctx.createLinearGradient(x, y, x, y + h);
  body.addColorStop(0, '#3d2733'); body.addColorStop(.5, '#2b1a28'); body.addColorStop(1, '#1d111e');
  ctx.fillStyle = body; rr(ctx, x, y, w, h, w * .07); ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = rar.edge; ctx.lineWidth = opts.selected ? 4.5 : 3;
  rr(ctx, x, y, w, h, w * .07); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,220,170,.28)'; ctx.lineWidth = 1.2;
  rr(ctx, x + 5, y + 5, w - 10, h - 10, w * .055); ctx.stroke();
  // name plate
  ctx.fillStyle = 'rgba(12,6,14,.72)'; rr(ctx, x + 8, y + 8, w - 16, w * .21, 7); ctx.fill();
  const nameSize = Math.min(w * .108, (w - 52) / Math.max(6, def.name.length) * 1.58);
  text(ctx, def.name + (inst.up ? '+' : ''), cx + w * .05, y + 8 + w * .105, Math.max(10.5, nameSize),
    inst.up ? '#ffd166' : INK);
  // art window
  cardArt(ctx, def.art, x + 10, y + w * .30, w - 20, h * .40, inst.uid || 3);
  ctx.strokeStyle = 'rgba(255,220,170,.4)'; ctx.lineWidth = 1.4;
  rr(ctx, x + 10, y + w * .30, w - 20, h * .40, 8); ctx.stroke();
  // type ribbon
  const ribY = y + w * .30 + h * .40 + 4;
  ctx.fillStyle = def.type === 'Attack' ? '#7a2c22' : def.type === 'Power' ? '#5a3a7a' : '#14555c';
  rr(ctx, cx - w * .30, ribY, w * .60, w * .15, w * .07); ctx.fill();
  text(ctx, `${def.type} · ${rar.label}`, cx, ribY + w * .075, w * .082, '#ffe9c4');
  // rules text
  wrap(ctx, cardText(inst), cx, ribY + w * .24, w - 26, w * .115, Math.max(11, w * .093), '#f0dfc2');
  // cost orb
  const orbR = w * .145, ox = x + orbR * .82, oy = y + orbR * .82;
  const og = ctx.createRadialGradient(ox - orbR * .3, oy - orbR * .3, 2, ox, oy, orbR);
  const affordable = opts.affordable !== false;
  og.addColorStop(0, affordable ? '#b8fff2' : '#8a8a96');
  og.addColorStop(.55, affordable ? TEAL : '#55555f');
  og.addColorStop(1, affordable ? '#0b6a60' : '#2c2c34');
  ctx.fillStyle = og; ctx.beginPath(); ctx.arc(ox, oy, orbR, 0, 7); ctx.fill();
  ctx.strokeStyle = '#ffe9c4'; ctx.lineWidth = 2.4; ctx.stroke();
  text(ctx, `${st.cost}`, ox, oy + 1, orbR * 1.15, '#08222b');
  if (opts.dim) { ctx.fillStyle = 'rgba(8,4,10,.55)'; rr(ctx, x, y, w, h, w * .07); ctx.fill(); }
  ctx.restore();
  return { x, y, w, h };
}
export function handLayout(n, hoverIdx, selectedIdx) {
  const out = [];
  const w = n <= 5 ? 152 : Math.max(114, 740 / n);
  for (let i = 0; i < n; i++) {
    const mid = (n - 1) / 2, off = i - mid;
    const lift = i === selectedIdx ? 74 : i === hoverIdx ? 44 : 0;
    out.push({
      cx: 640 + off * (w * .82), cy: 600 + Math.abs(off) * 7 - lift,
      w, rot: off * .055 * (i === hoverIdx || i === selectedIdx ? .25 : 1),
    });
  }
  return out;
}

// ---- HUD & shared panels -----------------------------------------------------
function hud(ctx, s) {
  ctx.fillStyle = 'rgba(14,7,16,.88)'; ctx.fillRect(0, 0, W, 54);
  ctx.strokeStyle = 'rgba(255,179,71,.4)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, 54); ctx.lineTo(W, 54); ctx.stroke();
  text(ctx, 'EMBERFALL RELIQUARY', 24, 28, 19, AMBER, 'left', 800);
  drawIcon(ctx, 'heart', 332, 27, 14, '#ff6b6b');
  text(ctx, `${s.hp} / ${s.maxHp}`, 352, 28, 19, INK, 'left');
  ctx.fillStyle = 'rgba(255,255,255,.14)'; rr(ctx, 442, 18, 130, 17, 8); ctx.fill();
  ctx.fillStyle = s.hp / s.maxHp > .3 ? '#e04a3a' : '#ff2e4d';
  rr(ctx, 442, 18, 130 * Math.max(0, s.hp / s.maxHp), 17, 8); ctx.fill();
  drawIcon(ctx, 'coin', 606, 27, 14, '#ffd166');
  text(ctx, `${s.gold}`, 626, 28, 19, INK, 'left');
  // deck counter
  ctx.fillStyle = '#3d2733'; rr(ctx, 700, 12, 26, 32, 4); ctx.fill();
  ctx.strokeStyle = AMBER; ctx.lineWidth = 1.8; rr(ctx, 700, 12, 26, 32, 4); ctx.stroke();
  drawIcon(ctx, 'flame', 713, 28, 9, AMBER);
  text(ctx, `Deck ${s.deck.length}`, 736, 28, 18, INK, 'left');
  text(ctx, s.at ? `Floor ${s.stats.floors} / 8` : 'The Ascent', 856, 28, 18, DIM, 'left');
  // relics row
  s.relics.forEach((id, i) => {
    const rx = 990 + i * 40;
    ctx.fillStyle = 'rgba(61,39,51,.95)'; ctx.beginPath(); ctx.arc(rx, 27, 17, 0, 7); ctx.fill();
    ctx.strokeStyle = AMBER; ctx.lineWidth = 1.8; ctx.stroke();
    drawIcon(ctx, RELIC_BY_ID[id].icon, rx, 27, 11, AMBER);
  });
  text(ctx, s.muted ? 'M · muted' : 'M · sound', 1256, 28, 14, DIM, 'right');
}
function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(20,11,22,.94)'; rr(ctx, x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(255,179,71,.65)'; ctx.lineWidth = 2.4; rr(ctx, x, y, w, h, 18); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,220,170,.2)'; ctx.lineWidth = 1.2; rr(ctx, x + 7, y + 7, w - 14, h - 14, 13); ctx.stroke();
  if (title) text(ctx, title, x + w / 2, y + 40, 30, AMBER, 'center', 800);
}
function button(ctx, s, x, y, w, h, label, action, color = AMBER, sub = '') {
  const hov = s.hover && s.hover.x >= x && s.hover.x <= x + w && s.hover.y >= y && s.hover.y <= y + h;
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, hov ? '#5a3428' : '#40242c'); g.addColorStop(1, hov ? '#40242c' : '#2a1620');
  ctx.fillStyle = g; rr(ctx, x, y, w, h, 13); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = hov ? 3.4 : 2.2; rr(ctx, x, y, w, h, 13); ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 - (sub ? 11 : 0), 21, INK);
  if (sub) text(ctx, sub, x + w / 2, y + h / 2 + 17, 14, DIM, 'center', 600);
  s.hits.push({ x, y, w, h, ...action });
  return hov;
}
function messageBar(ctx, s, y = 82, cx = 640) {
  if (!s.message) return;
  ctx.font = 'italic 600 19px Georgia, serif';
  const w = Math.min(980, ctx.measureText(s.message).width + 56);
  ctx.fillStyle = 'rgba(14,7,16,.8)'; rr(ctx, cx - w / 2, y - 21, w, 42, 21); ctx.fill();
  ctx.strokeStyle = 'rgba(255,179,71,.35)'; ctx.lineWidth = 1.4; rr(ctx, cx - w / 2, y - 21, w, 42, 21); ctx.stroke();
  text(ctx, s.message, cx, y + 1, 19, '#ffe9c4', 'center', 600, 'Georgia, serif');
}

// ---- screens -----------------------------------------------------------------
function drawStart(ctx, s) {
  backdrop(ctx, s);
  drawKeeper(ctx, s, 300, 560);
  const saintLike = { kind: 'saint', slot: 0, status: {}, flash: 0, lunge: 0, seed: 5, intent: null };
  s.combat = s.combat || { enemies: [saintLike] };
  // (boss silhouette painted via a temporary slot position override below)
  ctx.save(); ctx.globalAlpha = .9;
  const keep = s.combat; s.combat = { enemies: [{ ...saintLike }] };
  // enemyPos uses slot spread; single enemy lands at x=880 — perfect for the cover.
  drawEnemy(ctx, s, s.combat.enemies[0]);
  s.combat = keep; ctx.restore();
  const vg = ctx.createLinearGradient(0, 0, 0, H);
  vg.addColorStop(0, 'rgba(10,4,12,.55)'); vg.addColorStop(.5, 'rgba(10,4,12,.12)');
  vg.addColorStop(1, 'rgba(10,4,12,.72)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  text(ctx, 'EMBERFALL', 640, 128, 92, '#ffe9c4', 'center', 900);
  text(ctx, 'R E L I Q U A R Y', 640, 196, 44, AMBER, 'center', 800);
  ctx.strokeStyle = AMBER; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(360, 232); ctx.lineTo(920, 232); ctx.stroke();
  drawIcon(ctx, 'flame', 640, 232, 15, AMBER);
  wrap(ctx, 'A roguelike deckbuilder in a burning library. Draft pages, read enemy intents, ' +
    'climb the branching stacks — and face the Furnace Saint on the eighth floor.',
    640, 272, 760, 28, 20, '#f0dfc2');
  panel(ctx, 392, 322, 496, 196, '');
  const lines = [
    ['sword', 'Click a card, then a foe. Keys 1–5 play cards.'],
    ['flame', '3 Energy per turn. Space / Enter ends the turn.'],
    ['eye', 'Intent bubbles show what each foe will do next.'],
    ['gem', 'Choose your path: elites, rests, shops, relics.'],
  ];
  lines.forEach(([icon, line], i) => {
    drawIcon(ctx, icon, 448, 356 + i * 42, 13, AMBER);
    text(ctx, line, 486, 357 + i * 42, 18.5, INK, 'left', 600);
  });
  button(ctx, s, 500, 544, 280, 68, '▶  BEGIN THE ASCENT', { a: 'begin' }, AMBER, `seed ${s.seed} · ?seed= to share a run`);
  text(ctx, 'Mouse + keyboard · sound on first click · M to mute', 640, 652, 15, DIM, 'center', 600);
}
function drawMap(ctx, s) {
  backdrop(ctx, s, .55);
  ctx.fillStyle = 'rgba(12,6,14,.55)'; ctx.fillRect(0, 54, W, H - 54);
  panel(ctx, 84, 84, 1012, 572, '');
  text(ctx, 'THE BURNING STACKS', 590, 124, 32, AMBER, 'center', 800);
  text(ctx, s.at ? 'Choose the next room — every path ends at the Saint.' :
    'Choose your first room. Eight floors. One deck. No way down.', 590, 158, 18, DIM, 'center', 600);
  const open = reachable(s);
  // paths
  for (const n of s.map.nodes) for (const toId of n.edges) {
    const m = s.map.byId[toId];
    const live = (s.at === n.id || (s.at === null && false)) && open.includes(toId);
    const walked = n.visited && m.visited;
    ctx.strokeStyle = live ? 'rgba(255,200,110,.95)' : walked ? 'rgba(63,216,194,.75)' : 'rgba(220,190,150,.34)';
    ctx.lineWidth = live ? 4 : 2.6;
    ctx.setLineDash(live ? [] : [7, 8]);
    ctx.beginPath(); ctx.moveTo(n.x, n.y);
    ctx.quadraticCurveTo((n.x + m.x) / 2, (n.y + m.y) / 2 + (hash(n.row * 9 + n.col) - .5) * 44, m.x, m.y);
    ctx.stroke(); ctx.setLineDash([]);
  }
  const t = s.frozen ? 3.7 : s.time;
  for (const n of s.map.nodes) {
    const meta = NODE_TYPES[n.type];
    const isOpen = open.includes(n.id), isHere = s.at === n.id;
    const r = n.type === 'boss' ? 46 : 31;
    if (isOpen) {
      const pulse = 1 + Math.sin(t * 3.4) * .14;
      const g = ctx.createRadialGradient(n.x, n.y, 4, n.x, n.y, r * 2.1 * pulse);
      g.addColorStop(0, meta.color + 'cc'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = .55; ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(n.x, n.y, r * 2.1 * pulse, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    }
    ctx.fillStyle = n.visited && !isHere ? '#241722' : '#33202e';
    ctx.beginPath(); ctx.arc(n.x, n.y, r, 0, 7); ctx.fill();
    ctx.strokeStyle = isHere ? TEAL : isOpen ? meta.color : 'rgba(220,190,150,.5)';
    ctx.lineWidth = isOpen || isHere ? 4 : 2.2; ctx.stroke();
    ctx.globalAlpha = n.visited && !isHere ? .45 : 1;
    drawIcon(ctx, meta.icon, n.x, n.y, r * .58, meta.color);
    ctx.globalAlpha = 1;
    if (n.visited && !isHere) text(ctx, '✓', n.x + r * .72, n.y - r * .72, 20, TEAL);
    if (isHere) text(ctx, 'YOU', n.x, n.y - r - 16, 14, TEAL, 'center', 800);
    if (n.type === 'boss') text(ctx, 'FURNACE SAINT', n.x, n.y + r + 20, 15, '#ff8a7a', 'center', 800);
    if (isOpen) s.hits.push({ x: n.x - r - 6, y: n.y - r - 6, w: (r + 6) * 2, h: (r + 6) * 2, a: 'node', id: n.id });
  }
  // floor labels
  for (let row = 0; row < 8; row++)
    text(ctx, `${row + 1}`, 142 + row * 122, 630, 15, DIM, 'center', 700);
  // legend
  panel(ctx, 1116, 84, 140, 330, '');
  text(ctx, 'ROOMS', 1186, 112, 17, AMBER, 'center', 800);
  Object.values(NODE_TYPES).slice(0, 6).forEach((meta, i) => {
    drawIcon(ctx, meta.icon, 1144, 148 + i * 42, 13, meta.color);
    text(ctx, meta.label.replace('Strange ', '').replace('Curio ', ''), 1166, 149 + i * 42, 15.5, INK, 'left', 600);
  });
  messageBar(ctx, s, 688);
}
function pile(ctx, x, y, count, label, faceUp) {
  for (let i = 2; i >= 0; i--) {
    ctx.fillStyle = faceUp ? '#4a3040' : '#2e1c30';
    rr(ctx, x - i * 3, y - i * 3, 74, 104, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(255,179,71,.75)'; ctx.lineWidth = 2;
    rr(ctx, x - i * 3, y - i * 3, 74, 104, 8); ctx.stroke();
  }
  if (!faceUp) drawIcon(ctx, 'flame', x + 37, y + 46, 22, AMBER);
  else drawIcon(ctx, 'eye', x + 37, y + 46, 20, DIM);
  ctx.fillStyle = 'rgba(14,7,16,.92)'; ctx.beginPath(); ctx.arc(x + 66, y + 96, 19, 0, 7); ctx.fill();
  ctx.strokeStyle = AMBER; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, `${count}`, x + 66, y + 97, 18, INK);
  text(ctx, label, x + 37, y + 126, 14, DIM, 'center', 700);
}
function drawCombat(ctx, s) {
  backdrop(ctx, s);
  const c = s.combat;
  // keeper
  drawKeeper(ctx, s, 238, 512);
  text(ctx, 'THE KEEPER', 238, 104, 16, TEAL, 'center', 800);
  hpBar(ctx, 238, 524, 196, s.hp, s.maxHp, c.block);
  statusChips(ctx, c.status, 238, 556);
  // foes
  for (const e of c.enemies) {
    if (e.dead) continue;
    const drawn = drawEnemy(ctx, s, e);
    const def = ENEMIES[e.kind];
    const nameY = Math.max(90, drawn.topY - 114);
    ctx.font = `800 ${def.boss ? 24 : 17}px Georgia, serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(10,4,10,.85)';
    ctx.strokeText(def.name.toUpperCase(), drawn.x, nameY);
    text(ctx, def.name.toUpperCase(), drawn.x, nameY, def.boss ? 24 : 17,
      def.boss || def.elite ? '#ff9d8a' : INK, 'center', 800);
    intentBubble(ctx, s, e, drawn.topY - 34, drawn.x);
    hpBar(ctx, drawn.x, drawn.groundY + 18, def.boss ? 300 : 196, e.hp, e.maxHp, e.block);
    statusChips(ctx, e.status, drawn.x, drawn.groundY + 50);
    const r = 96 * def.scale;
    s.hits.push({ x: drawn.x - r, y: drawn.topY - 40, w: r * 2, h: drawn.groundY - drawn.topY + 60,
      a: 'enemy', slot: e.slot });
    if (s.selected >= 0) { // target reticle
      const t = s.frozen ? 3.7 : s.time;
      ctx.strokeStyle = `rgba(255,90,70,${.65 + Math.sin(t * 6) * .3})`; ctx.lineWidth = 3.4;
      ctx.setLineDash([12, 9]);
      ctx.beginPath(); ctx.ellipse(drawn.x, drawn.groundY - 92 * def.scale, r, 118 * def.scale, 0, 0, 7); ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  // piles + energy + end turn
  pile(ctx, 34, 348, c.drawPile.length, 'DRAW', false);
  pile(ctx, 1172, 348, c.discard.length, 'DISCARD', true);
  if (c.exhaust.length) text(ctx, `Exhausted ${c.exhaust.length}`, 1209, 508, 13.5, DIM);
  const ex = 118, ey = 612;
  const eg = ctx.createRadialGradient(ex - 14, ey - 16, 4, ex, ey, 52);
  eg.addColorStop(0, '#c8fff4'); eg.addColorStop(.5, TEAL); eg.addColorStop(1, '#0a5a52');
  ctx.shadowColor = 'rgba(63,216,194,.7)'; ctx.shadowBlur = 26;
  ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(ex, ey, 50, 0, 7); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#ffe9c4'; ctx.lineWidth = 3.4; ctx.stroke();
  text(ctx, `${c.energy}/${c.maxEnergy}`, ex, ey - 4, 34, '#06302b', 'center', 900);
  text(ctx, 'ENERGY', ex, ey + 24, 12.5, '#06302b', 'center', 800);
  // energy pips
  for (let i = 0; i < Math.max(c.maxEnergy, c.energy); i++) {
    ctx.fillStyle = i < c.energy ? TEAL : 'rgba(255,255,255,.18)';
    ctx.beginPath(); ctx.arc(ex - 30 + i * 20, ey + 66, 7, 0, 7); ctx.fill();
  }
  text(ctx, `TURN ${c.turn}`, 118, 96, 18, AMBER, 'center', 800);
  button(ctx, s, 1086, 596, 168, 62, 'END TURN ▸', { a: 'endturn' }, AMBER, 'Space / Enter');
  // hand
  const layout = handLayout(c.hand.length, s.hoverCard, s.selected);
  layout.forEach((pos, i) => {
    const inst = c.hand[i], st = cardStats(inst);
    drawCard(ctx, inst, pos.cx, pos.cy, pos.w, {
      rot: pos.rot, hover: i === s.hoverCard, selected: i === s.selected,
      affordable: st.cost <= c.energy, dim: st.cost > c.energy,
    });
    text(ctx, `${i + 1}`, pos.cx - pos.w / 2 + 14, pos.cy + pos.w * .71 - 14, 15, DIM, 'center', 800);
    s.hits.push({ x: pos.cx - pos.w / 2, y: pos.cy - pos.w * .71, w: pos.w, h: pos.w * 1.42, a: 'card', i });
  });
  if (s.selected >= 0) {
    const inst = c.hand[s.selected];
    if (inst) text(ctx, `Choose a target for ${CARD_BY_ID[inst.id].name} — or Esc to cancel`,
      640, 470, 20, '#ffd166', 'center', 800);
  }
  messageBar(ctx, s, 82, 498);
}
function drawDraft(ctx, s) {
  backdrop(ctx, s, .6);
  ctx.fillStyle = 'rgba(10,4,12,.62)'; ctx.fillRect(0, 54, W, H - 54);
  const d = s.draft;
  text(ctx, d.elite ? 'ELITE FELLED!' : 'VICTORY', 640, 116, 46, AMBER, 'center', 900);
  text(ctx, `+${d.gold} gold claimed · choose 1 card for your deck (${s.deck.length} cards)`,
    640, 163, 20, INK, 'center', 700);
  if (d.relic) {
    const r = RELIC_BY_ID[d.relic];
    panel(ctx, 440, 192, 400, 74, '');
    drawIcon(ctx, r.icon, 492, 229, 24, AMBER);
    text(ctx, `RELIC: ${r.name}`, 660, 216, 20, AMBER, 'center', 800);
    text(ctx, r.text, 660, 244, 15.5, DIM, 'center', 600);
  }
  const y = d.relic ? 468 : 420;
  d.choices.forEach((id, i) => {
    const cx = 340 + i * 300;
    const hov = s.hover && Math.abs(s.hover.x - cx) < 105 && Math.abs(s.hover.y - y) < 150;
    drawCard(ctx, { id, up: false, uid: i + 7 }, cx, y - (hov ? 16 : 0), 196, { hover: hov });
    s.hits.push({ x: cx - 98, y: y - 140, w: 196, h: 280, a: 'draft', i });
    text(ctx, `press ${i + 1}`, cx, y + 158, 14, DIM, 'center', 600);
  });
  button(ctx, s, 556, 640, 168, 52, 'Skip card', { a: 'skip' }, DIM);
}
function drawRest(ctx, s) {
  backdrop(ctx, s, .5);
  ctx.fillStyle = 'rgba(10,4,12,.55)'; ctx.fillRect(0, 54, W, H - 54);
  if (s.rest.mode === 'upgrade') {
    text(ctx, 'REFORGE A CARD', 640, 108, 38, AMBER, 'center', 900);
    text(ctx, 'Choose one card to upgrade permanently (+).', 640, 146, 19, DIM, 'center', 600);
    const perRow = 7, w = 128;
    s.deck.forEach((inst, i) => {
      const cx = 640 + ((i % perRow) - (perRow - 1) / 2) * (w + 14);
      const cy = 300 + Math.floor(i / perRow) * 210;
      drawCard(ctx, inst, cx, cy, w, { dim: inst.up });
      if (!inst.up) s.hits.push({ x: cx - w / 2, y: cy - w * .71, w, h: w * 1.42, a: 'upgrade-card', i });
    });
    button(ctx, s, 556, 648, 168, 50, '← Back', { a: 'back' }, DIM);
    return;
  }
  drawKeeper(ctx, s, 300, 540);
  panel(ctx, 520, 150, 560, 420, 'A QUIET ALCOVE');
  wrap(ctx, 'The shelves stop smouldering here. Rest, or reforge a page in the brazier.',
    800, 226, 470, 27, 19, DIM);
  drawIcon(ctx, 'flame', 800, 292, 34, '#ffb347');
  button(ctx, s, 590, 340, 420, 76, `Rest — heal ${Math.ceil(s.maxHp * .35)} HP`,
    { a: 'rest-heal' }, '#7ee08a', `now ${s.hp} / ${s.maxHp} HP`);
  button(ctx, s, 590, 440, 420, 76, 'Reforge — upgrade a card',
    { a: 'rest-upgrade' }, AMBER, 'permanent + to one card');
}
function drawShop(ctx, s) {
  backdrop(ctx, s, .55);
  ctx.fillStyle = 'rgba(10,4,12,.58)'; ctx.fillRect(0, 54, W, H - 54);
  text(ctx, 'THE CURIO STALL', 640, 112, 40, TEAL, 'center', 900);
  text(ctx, '"Pages rescued from the fire, keeper. Fair prices, mostly."', 640, 150, 18, DIM, 'center', 600);
  s.shop.cards.forEach((item, i) => {
    const cx = 320 + i * 320, cy = 380;
    drawCard(ctx, { id: item.id, up: false, uid: i + 21 }, cx, cy, 196,
      { dim: item.sold || s.gold < item.cost });
    if (item.sold) text(ctx, 'SOLD', cx, cy, 34, '#ff8a7a', 'center', 900);
    else {
      ctx.fillStyle = 'rgba(14,7,16,.92)'; rr(ctx, cx - 62, cy + 152, 124, 42, 21); ctx.fill();
      ctx.strokeStyle = s.gold >= item.cost ? '#ffd166' : '#ff6b6b'; ctx.lineWidth = 2.2;
      rr(ctx, cx - 62, cy + 152, 124, 42, 21); ctx.stroke();
      drawIcon(ctx, 'coin', cx - 34, cy + 173, 13, '#ffd166');
      text(ctx, `${item.cost}`, cx + 12, cy + 174, 21, INK);
      s.hits.push({ x: cx - 98, y: cy - 140, w: 196, h: 336, a: 'buy', i });
    }
  });
  button(ctx, s, 300, 624, 300, 58, s.shop.healed ? 'Tonic drunk' : `Ember tonic — heal 25 (${s.shop.healCost}g)`,
    { a: 'buy-heal' }, '#7ee08a');
  button(ctx, s, 680, 624, 300, 58, 'Leave the stall ▸', { a: 'leave-shop' }, AMBER);
  messageBar(ctx, s, 196);
}
function drawEvent(ctx, s) {
  backdrop(ctx, s, .5);
  ctx.fillStyle = 'rgba(10,4,12,.6)'; ctx.fillRect(0, 54, W, H - 54);
  panel(ctx, 340, 140, 600, 440, '');
  drawIcon(ctx, 'eye', 640, 216, 38, '#b79cff');
  text(ctx, s.event.title.toUpperCase(), 640, 282, 32, AMBER, 'center', 900);
  wrap(ctx, s.event.body, 640, 332, 500, 28, 19, INK);
  button(ctx, s, 420, 400, 440, 72, s.event.a.label, { a: 'event', which: 'a' }, '#b79cff', s.event.a.hint);
  button(ctx, s, 420, 490, 440, 72, s.event.b.label, { a: 'event', which: 'b' }, TEAL, s.event.b.hint);
}
function drawTreasure(ctx, s) {
  backdrop(ctx, s, .6);
  ctx.fillStyle = 'rgba(10,4,12,.55)'; ctx.fillRect(0, 54, W, H - 54);
  text(ctx, 'A SURVIVING RELIQUARY', 640, 124, 40, '#7ee0ff', 'center', 900);
  // chest
  const cx = 640, cy = 400;
  const glow = ctx.createRadialGradient(cx, cy - 40, 6, cx, cy - 40, 260);
  glow.addColorStop(0, 'rgba(255,209,102,.65)'); glow.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy - 40, 260, 0, 7); ctx.fill();
  ctx.fillStyle = '#4a2c1c'; rr(ctx, cx - 150, cy - 30, 300, 130, 14); ctx.fill();
  ctx.strokeStyle = AMBER; ctx.lineWidth = 3; rr(ctx, cx - 150, cy - 30, 300, 130, 14); ctx.stroke();
  ctx.save(); ctx.translate(cx - 150, cy - 30); ctx.rotate(-.5);
  ctx.fillStyle = '#5a3620'; rr(ctx, 0, -64, 300, 66, 30); ctx.fill();
  ctx.strokeStyle = AMBER; rr(ctx, 0, -64, 300, 66, 30); ctx.stroke(); ctx.restore();
  for (const bx of [-96, 0, 96]) { ctx.fillStyle = '#c9963c'; ctx.fillRect(cx + bx - 13, cy - 30, 26, 130); }
  drawIcon(ctx, 'gem', cx, cy + 34, 30, '#7ee0ff');
  if (s.treasure.relic) {
    const r = RELIC_BY_ID[s.treasure.relic];
    panel(ctx, 420, 520, 440, 84, '');
    drawIcon(ctx, r.icon, 478, 562, 26, AMBER);
    text(ctx, r.name, 680, 548, 23, AMBER, 'center', 800);
    text(ctx, r.text, 680, 578, 16, DIM, 'center', 600);
  }
  button(ctx, s, 500, 626, 280, 60, `Claim relic + ${s.treasure.gold} gold`, { a: 'claim' }, '#7ee0ff');
}
function drawEnd(ctx, s) {
  backdrop(ctx, s, s.screen === 'win' ? 1 : .35);
  ctx.fillStyle = s.screen === 'win' ? 'rgba(20,10,6,.45)' : 'rgba(8,3,10,.72)';
  ctx.fillRect(0, 54, W, H - 54);
  if (s.screen === 'win') drawKeeper(ctx, s, 300, 560);
  const won = s.screen === 'win', r = s.result;
  text(ctx, won ? 'THE LIBRARY COOLS' : 'ASHES REMAIN', 640, 150, 58,
    won ? '#ffd166' : '#ff8a7a', 'center', 900);
  wrap(ctx, won ? 'The Furnace Saint kneels among the cooling stacks. You keep the last page — ' +
      'and every story it can still tell.'
    : 'Your story ends mid-sentence, in ash. The stacks rearrange themselves for the next keeper.',
    640, 212, 720, 29, 20, INK);
  panel(ctx, 440, 268, 400, 252, 'RUN CHRONICLE');
  const mm = Math.floor(r.seconds / 60), ss = String(r.seconds % 60).padStart(2, '0');
  const rows = [
    ['Floors climbed', `${r.floors} / 8`],
    ['Foes slain', `${r.slain}`],
    ['Final deck', `${r.deckSize} cards`],
    ['Relics gathered', `${r.relics}`],
    ['Time in the stacks', `${mm}:${ss}`],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, 486, 356 + i * 38, 18, DIM, 'left', 600);
    text(ctx, v, 794, 356 + i * 38, 19, INK, 'right', 800);
  });
  button(ctx, s, 500, 556, 280, 64, '↻  NEW RUN', { a: 'again' }, AMBER, 'a fresh seed, a fresh deck');
}
function drawFx(ctx, s) {
  for (const f of s.fx) {
    const k = f.t / f.life;
    if (f.kind === 'spark') {
      ctx.globalAlpha = 1 - k; ctx.fillStyle = f.color;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 7); ctx.fill();
    } else {
      ctx.globalAlpha = Math.min(1, (1 - k) * 2.4);
      const rise = s.frozen ? 0 : k * 64;
      ctx.font = `900 ${f.big ? 40 : 27}px Georgia, serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(10,4,10,.85)';
      ctx.strokeText(f.text, f.x, f.y - rise);
      ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y - rise);
    }
  }
  ctx.globalAlpha = 1;
}
export function render(ctx, s) {
  s.hits = [];
  ctx.save();
  if (s.shake > 0 && !s.frozen) {
    const m = s.shake * 13;
    ctx.translate((Math.random() - .5) * m, (Math.random() - .5) * m);
  }
  if (s.screen === 'start') drawStart(ctx, s);
  else if (s.screen === 'map') drawMap(ctx, s);
  else if (s.screen === 'combat') drawCombat(ctx, s);
  else if (s.screen === 'draft') drawDraft(ctx, s);
  else if (s.screen === 'rest') drawRest(ctx, s);
  else if (s.screen === 'shop') drawShop(ctx, s);
  else if (s.screen === 'event') drawEvent(ctx, s);
  else if (s.screen === 'treasure') drawTreasure(ctx, s);
  else drawEnd(ctx, s);
  if (s.screen !== 'start') hud(ctx, s);
  drawFx(ctx, s);
  ctx.restore();
  finish(ctx, s);
}
