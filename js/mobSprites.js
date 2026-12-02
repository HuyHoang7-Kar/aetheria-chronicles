/* ============================================================================
   AETHERIA CHRONICLES — PROCEDURAL 2D DARK FANTASY ANIME CHIBI MOB SPRITES
   Dedicated 128x128px (256x256px Boss) OffscreenCanvas Cel-Shaded Sprite Baker
   Style: 3px #14101f dark ink outline, 2-3 layer Cel-shading, ZERO shadowBlur.
   Covers all 17 chapter monsters + Ch.IV Vampire Lord Boss with distinct forms.
   ============================================================================ */

const MOB_INK = '#14101f';

function _createMobCanvas(size) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(size, size);
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    return c;
  }
  return null;
}

function _setupInk(g, lw = 3) {
  g.strokeStyle = MOB_INK;
  g.lineWidth = lw;
  g.lineJoin = 'round';
  g.lineCap = 'round';
}

/* ---------------- CH. I — THẢO NGUYÊN ---------------- */

/** 1. Slime Cỏ (`slime_grass`) — Translucent green jelly + 2 mischievous eyes + 2-branch grass sprout */
function drawSlimeGrass(g, sz) {
  const cx = sz / 2, cy = sz * 0.62;
  _setupInk(g, 3);

  // 2-branch grass sprout on crown
  g.fillStyle = '#15803d';
  g.beginPath();
  g.moveTo(cx - 2, cy - 30);
  g.quadraticCurveTo(cx - 18, cy - 52, cx - 28, cy - 42);
  g.quadraticCurveTo(cx - 18, cy - 30, cx - 1, cy - 26);
  g.closePath(); g.fill(); g.stroke();

  g.fillStyle = '#4ade80';
  g.beginPath();
  g.moveTo(cx + 2, cy - 30);
  g.quadraticCurveTo(cx + 10, cy - 58, cx + 28, cy - 48);
  g.quadraticCurveTo(cx + 20, cy - 31, cx + 2, cy - 26);
  g.closePath(); g.fill(); g.stroke();

  // Stem & leaf veins
  g.beginPath(); g.moveTo(cx, cy - 24); g.lineTo(cx, cy - 34); g.stroke();

  // Main gelatinous dome (Base layer)
  g.fillStyle = '#22c55e';
  g.beginPath();
  g.moveTo(cx - 38, cy + 20);
  g.quadraticCurveTo(cx - 42, cy - 28, cx, cy - 28);
  g.quadraticCurveTo(cx + 42, cy - 28, cx + 38, cy + 20);
  g.quadraticCurveTo(cx + 32, cy + 30, cx, cy + 30);
  g.quadraticCurveTo(cx - 32, cy + 30, cx - 38, cy + 20);
  g.closePath(); g.fill();

  // Cel-shade Layer 2: Deep bottom shadow crescent
  g.fillStyle = '#15803d';
  g.beginPath();
  g.moveTo(cx - 35, cy + 12);
  g.quadraticCurveTo(cx - 10, cy + 22, cx + 35, cy + 10);
  g.quadraticCurveTo(cx + 34, cy + 29, cx, cy + 29);
  g.quadraticCurveTo(cx - 32, cy + 29, cx - 35, cy + 12);
  g.closePath(); g.fill();

  // Cel-shade Layer 3: Upper translucent lime inner glow & specular oval
  g.fillStyle = '#86efac';
  g.beginPath(); g.ellipse(cx - 13, cy - 12, 13, 8, -0.45, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffffff';
  g.beginPath(); g.ellipse(cx - 18, cy - 15, 6, 3.5, -0.45, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(cx - 8, cy - 20, 2.5, 0, Math.PI * 2); g.fill();

  // Outer 3px dark ink contour
  g.beginPath();
  g.moveTo(cx - 38, cy + 20);
  g.quadraticCurveTo(cx - 42, cy - 28, cx, cy - 28);
  g.quadraticCurveTo(cx + 42, cy - 28, cx + 38, cy + 20);
  g.quadraticCurveTo(cx + 32, cy + 30, cx, cy + 30);
  g.quadraticCurveTo(cx - 32, cy + 30, cx - 38, cy + 20);
  g.closePath(); g.stroke();

  // Mischievous anime eyes & cute grin
  g.fillStyle = MOB_INK;
  g.beginPath(); g.ellipse(cx - 13, cy + 2, 5.5, 6.8, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(cx + 13, cy + 2, 5.5, 6.8, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffffff';
  g.beginPath(); g.arc(cx - 15, cy - 1, 2.3, 0, Math.PI * 2); g.arc(cx + 11, cy - 1, 2.3, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#f472b6';
  g.beginPath(); g.ellipse(cx - 22, cy + 9, 4, 2.2, 0, 0, Math.PI * 2); g.ellipse(cx + 22, cy + 9, 4, 2.2, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(cx, cy + 7, 5, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
}

/** 2. Goblin Cầm Gậy (`goblin_club`) — Moss-green skin, long ears, loincloth, iron-spiked wooden club */
function drawGoblinClub(g, sz) {
  const cx = sz / 2, cy = sz * 0.58;
  _setupInk(g, 3);

  // Feet
  g.fillStyle = '#4d7c0f';
  g.beginPath(); g.ellipse(cx - 11, cy + 30, 8, 5, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(cx + 11, cy + 30, 8, 5, 0, 0, Math.PI * 2); g.fill(); g.stroke();

  // Torso (green skin + brown leather loincloth)
  g.fillStyle = '#65a30d';
  g.beginPath(); g.roundRect(cx - 18, cy - 2, 36, 30, 10); g.fill(); g.stroke();
  g.fillStyle = '#4d7c0f';
  g.beginPath(); g.roundRect(cx + 2, cy, 15, 25, 6); g.fill();
  g.fillStyle = '#78350f';
  g.beginPath(); g.moveTo(cx - 18, cy + 12); g.lineTo(cx + 18, cy + 12); g.lineTo(cx + 14, cy + 28); g.lineTo(cx, cy + 24); g.lineTo(cx - 14, cy + 28); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#b45309'; g.fillRect(cx - 18, cy + 11, 36, 5); g.strokeRect(cx - 18, cy + 11, 36, 5);

  // Spiked wooden club held high on right
  g.save();
  g.translate(cx + 27, cy + 8);
  g.rotate(0.28);
  g.fillStyle = '#92400e';
  g.beginPath();
  g.moveTo(-4, 14); g.lineTo(-9, -32); g.quadraticCurveTo(0, -40, 10, -32); g.lineTo(5, 14);
  g.closePath(); g.fill();
  g.fillStyle = '#78350f';
  g.beginPath(); g.moveTo(0, 14); g.lineTo(2, -35); g.lineTo(10, -32); g.lineTo(5, 14); g.closePath(); g.fill();
  g.beginPath();
  g.moveTo(-4, 14); g.lineTo(-9, -32); g.quadraticCurveTo(0, -40, 10, -32); g.lineTo(5, 14);
  g.closePath(); g.stroke();
  // Iron spikes on club
  g.fillStyle = '#cbd5e1';
  const spikes = [[-9, -24, -18, -28, -8, -16], [9, -27, 19, -31, 9, -18], [-8, -10, -16, -12, -7, -4], [7, -11, 16, -12, 6, -4]];
  for (const [x1, y1, x2, y2, x3, y3] of spikes) {
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.lineTo(x3, y3); g.closePath(); g.fill(); g.stroke();
  }
  g.restore();

  // Long horizontal pointed ears
  g.fillStyle = '#65a30d';
  g.beginPath(); g.moveTo(cx - 21, cy - 22); g.lineTo(cx - 48, cy - 32); g.lineTo(cx - 20, cy - 10); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(cx + 21, cy - 22); g.lineTo(cx + 48, cy - 32); g.lineTo(cx + 20, cy - 10); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#4d7c0f';
  g.beginPath(); g.moveTo(cx - 23, cy - 20); g.lineTo(cx - 40, cy - 26); g.lineTo(cx - 22, cy - 15); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(cx + 23, cy - 20); g.lineTo(cx + 40, cy - 26); g.lineTo(cx + 22, cy - 15); g.closePath(); g.fill();

  // Chibi head (3-layer cel shading)
  g.fillStyle = '#84cc16';
  g.beginPath(); g.arc(cx, cy - 18, 23, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#4d7c0f';
  g.beginPath(); g.arc(cx, cy - 18, 23, 0.25, Math.PI * 0.92); g.closePath(); g.fill();
  g.fillStyle = '#bef264';
  g.beginPath(); g.ellipse(cx - 9, cy - 30, 8, 4.5, -0.3, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(cx, cy - 18, 23, 0, Math.PI * 2); g.stroke();

  // Fierce yellow eyes + furrowed brows + tusk grin
  g.fillStyle = '#facc15';
  g.beginPath(); g.ellipse(cx - 9, cy - 18, 5, 5.5, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(cx + 9, cy - 18, 5, 5.5, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = MOB_INK;
  g.beginPath(); g.arc(cx - 8, cy - 18, 2.2, 0, Math.PI * 2); g.arc(cx + 10, cy - 18, 2.2, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(cx - 16, cy - 26); g.lineTo(cx - 4, cy - 22); g.moveTo(cx + 16, cy - 26); g.lineTo(cx + 4, cy - 22); g.stroke();
  g.fillStyle = '#7f1d1d';
  g.beginPath(); g.roundRect(cx - 9, cy - 9, 18, 7, 3); g.fill(); g.stroke();
  g.fillStyle = '#ffffff';
  g.beginPath(); g.moveTo(cx - 7, cy - 3); g.lineTo(cx - 4, cy - 8); g.lineTo(cx - 1, cy - 3); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(cx + 7, cy - 3); g.lineTo(cx + 4, cy - 8); g.lineTo(cx + 1, cy - 3); g.closePath(); g.fill();
}

/** 3. Goblin Cầm Cung (`goblin_archer`) — Red hood/headband, arrow quiver on back, curved wooden bow */
function drawGoblinArcher(g, sz) {
  const cx = sz / 2, cy = sz * 0.58;
  _setupInk(g, 3);

  // Quiver with fletched arrows on back (left shoulder)
  g.save();
  g.translate(cx - 18, cy - 8);
  g.rotate(-0.42);
  g.fillStyle = '#78350f';
  g.beginPath(); g.roundRect(-7, -14, 14, 28, 4); g.fill(); g.stroke();
  g.fillStyle = '#ef4444';
  for (let i = -4; i <= 4; i += 4) {
    g.beginPath(); g.moveTo(i, -14); g.lineTo(i - 3, -24); g.lineTo(i + 3, -24); g.closePath(); g.fill(); g.stroke();
  }
  g.restore();

  // Legs & Ranger Tunic
  g.fillStyle = '#4d7c0f';
  g.beginPath(); g.ellipse(cx - 10, cy + 30, 7, 4.5, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(cx + 10, cy + 30, 7, 4.5, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = '#991b1b';
  g.beginPath(); g.roundRect(cx - 16, cy - 1, 32, 28, 9); g.fill(); g.stroke();
  g.fillStyle = '#7f1d1d';
  g.fillRect(cx + 1, cy, 14, 25);
  g.fillStyle = '#fbbf24'; g.fillRect(cx - 16, cy + 13, 32, 4.5); g.strokeRect(cx - 16, cy + 13, 32, 4.5);

  // Pointed ears poking from red hood
  g.fillStyle = '#65a30d';
  g.beginPath(); g.moveTo(cx - 20, cy - 19); g.lineTo(cx - 46, cy - 26); g.lineTo(cx - 19, cy - 9); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(cx + 20, cy - 19); g.lineTo(cx + 46, cy - 26); g.lineTo(cx + 19, cy - 9); g.closePath(); g.fill(); g.stroke();

  // Head
  g.fillStyle = '#84cc16';
  g.beginPath(); g.arc(cx, cy - 18, 22, 0, Math.PI * 2); g.fill(); g.stroke();

  // Distinct Red Hood & Trailing Bandana Tails
  g.fillStyle = '#dc2626';
  g.beginPath();
  g.moveTo(cx - 24, cy - 20);
  g.quadraticCurveTo(cx - 22, cy - 46, cx, cy - 46);
  g.quadraticCurveTo(cx + 22, cy - 46, cx + 24, cy - 20);
  g.quadraticCurveTo(cx, cy - 26, cx - 24, cy - 20);
  g.closePath(); g.fill();
  g.fillStyle = '#ef4444';
  g.beginPath(); g.ellipse(cx - 7, cy - 35, 9, 4.5, -0.25, 0, Math.PI * 2); g.fill();
  g.beginPath();
  g.moveTo(cx - 24, cy - 20);
  g.quadraticCurveTo(cx - 22, cy - 46, cx, cy - 46);
  g.quadraticCurveTo(cx + 22, cy - 46, cx + 24, cy - 20);
  g.quadraticCurveTo(cx, cy - 26, cx - 24, cy - 20);
  g.closePath(); g.stroke();
  // Headband tail fluttering left
  g.fillStyle = '#b91c1c';
  g.beginPath(); g.moveTo(cx - 23, cy - 25); g.lineTo(cx - 42, cy - 36); g.lineTo(cx - 38, cy - 26); g.closePath(); g.fill(); g.stroke();

  // Focused sniper eyes
  g.fillStyle = '#fef08a';
  g.beginPath(); g.ellipse(cx - 8, cy - 15, 4.5, 4.8, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(cx + 9, cy - 15, 4.5, 4.8, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = MOB_INK;
  g.beginPath(); g.arc(cx - 6.5, cy - 15, 2, 0, Math.PI * 2); g.arc(cx + 10.5, cy - 15, 2, 0, Math.PI * 2); g.fill();

  // Curved Wooden Bow + Nocked Arrow held forward on right
  g.save();
  g.translate(cx + 26, cy - 2);
  g.strokeStyle = MOB_INK; g.lineWidth = 9;
  g.beginPath(); g.arc(-6, 0, 26, -Math.PI * 0.52, Math.PI * 0.52); g.stroke();
  g.strokeStyle = '#b45309'; g.lineWidth = 4.5;
  g.beginPath(); g.arc(-6, 0, 26, -Math.PI * 0.52, Math.PI * 0.52); g.stroke();
  // Bowstring pulled back
  g.strokeStyle = '#e2e8f0'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(-6, -26); g.lineTo(-14, 0); g.lineTo(-6, 26); g.stroke();
  // Wooden arrow + gleaming arrowhead
  g.strokeStyle = '#fde68a'; g.lineWidth = 2.8;
  g.beginPath(); g.moveTo(-14, 0); g.lineTo(25, 0); g.stroke();
  g.fillStyle = '#e2e8f0'; _setupInk(g, 2.2);
  g.beginPath(); g.moveTo(30, 0); g.lineTo(20, -6); g.lineTo(22, 0); g.lineTo(20, 6); g.closePath(); g.fill(); g.stroke();
  g.restore();
}

/* ---------------- CH. II — ĐẦM LẦY ĐỘC ---------------- */

/** 4. Slime Độc (`slime_toxic`) — Acid purple-green bubbling slime, scowling face */
function drawSlimeToxic(g, sz) {
  const cx = sz / 2, cy = sz * 0.62;
  _setupInk(g, 3);

  // Floating toxic gas bubbles above head
  const bubbles = [[cx - 22, cy - 36, 7], [cx + 20, cy - 42, 8.5], [cx + 2, cy - 46, 5.5]];
  for (const [bx, by, br] of bubbles) {
    g.fillStyle = '#a3e635';
    g.beginPath(); g.arc(bx, by, br, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#ecfccb';
    g.beginPath(); g.arc(bx - br * 0.3, by - br * 0.3, br * 0.32, 0, Math.PI * 2); g.fill();
  }

  // Main toxic purple-green lumpy gelatinous body
  g.fillStyle = '#7e22ce';
  g.beginPath();
  g.moveTo(cx - 40, cy + 22);
  g.quadraticCurveTo(cx - 44, cy - 28, cx, cy - 28);
  g.quadraticCurveTo(cx + 44, cy - 28, cx + 40, cy + 22);
  g.quadraticCurveTo(cx + 26, cy + 31, cx, cy + 30);
  g.quadraticCurveTo(cx - 26, cy + 31, cx - 40, cy + 22);
  g.closePath(); g.fill();

  // Cel Layer 2: Acid green oozing swirl bands & bottom shadow
  g.fillStyle = '#84cc16';
  g.beginPath();
  g.moveTo(cx - 34, cy - 8);
  g.quadraticCurveTo(cx - 12, cy - 24, cx + 8, cy - 12);
  g.quadraticCurveTo(cx + 26, cy - 4, cx + 36, cy - 12);
  g.quadraticCurveTo(cx + 30, cy - 26, cx, cy - 26);
  g.quadraticCurveTo(cx - 32, cy - 26, cx - 34, cy - 8);
  g.closePath(); g.fill();

  g.fillStyle = '#4c1d95';
  g.beginPath();
  g.moveTo(cx - 37, cy + 12);
  g.quadraticCurveTo(cx, cy + 23, cx + 37, cy + 12);
  g.quadraticCurveTo(cx + 34, cy + 30, cx, cy + 30);
  g.quadraticCurveTo(cx - 34, cy + 30, cx - 37, cy + 12);
  g.closePath(); g.fill();

  // Inner toxic bubbles inside jelly
  g.fillStyle = '#bef264';
  g.beginPath(); g.arc(cx - 21, cy + 13, 5, 0, Math.PI * 2); g.arc(cx + 24, cy + 10, 4, 0, Math.PI * 2); g.fill();

  // Thick 3px outline
  g.beginPath();
  g.moveTo(cx - 40, cy + 22);
  g.quadraticCurveTo(cx - 44, cy - 28, cx, cy - 28);
  g.quadraticCurveTo(cx + 44, cy - 28, cx + 40, cy + 22);
  g.quadraticCurveTo(cx + 26, cy + 31, cx, cy + 30);
  g.quadraticCurveTo(cx - 26, cy + 31, cx - 40, cy + 22);
  g.closePath(); g.stroke();

  // Scowling angry glowing acid eyes + jagged scowl
  g.fillStyle = '#bef264';
  g.beginPath(); g.moveTo(cx - 22, cy - 4); g.lineTo(cx - 6, cy + 3); g.lineTo(cx - 19, cy + 8); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(cx + 22, cy - 4); g.lineTo(cx + 6, cy + 3); g.lineTo(cx + 19, cy + 8); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(cx - 10, cy + 17); g.lineTo(cx - 4, cy + 13); g.lineTo(cx, cy + 17); g.lineTo(cx + 4, cy + 13); g.lineTo(cx + 10, cy + 17); g.stroke();
}

/** 5. Quái Vật Cua (`swamp_crab`) — Wide spiky red-brown shell, 2 stalk eyes, 2 giant front pincers */
function drawSwampCrab(g, sz, curled = false) {
  const cx = sz / 2, cy = sz * 0.56;
  _setupInk(g, 3);

  // 6 Jointed Crab Legs (tucked if curled)
  g.strokeStyle = MOB_INK; g.lineWidth = 7;
  const legSpread = curled ? 0.55 : 1.0;
  for (let side of [-1, 1]) {
    for (let li = 0; li < 3; li++) {
      const ly = cy + 6 + li * 8;
      g.beginPath();
      g.moveTo(cx + side * 24, ly);
      g.lineTo(cx + side * (38 * legSpread), ly + 8);
      g.lineTo(cx + side * (44 * legSpread), ly + 18);
      g.stroke();
      g.strokeStyle = '#9a3412'; g.lineWidth = 3.2;
      g.stroke();
      g.strokeStyle = MOB_INK; g.lineWidth = 7;
    }
  }
  _setupInk(g, 3);

  // Raised Eye Stalks
  if (!curled) {
    g.strokeStyle = MOB_INK; g.lineWidth = 5.5;
    g.beginPath(); g.moveTo(cx - 12, cy - 18); g.lineTo(cx - 16, cy - 36); g.moveTo(cx + 12, cy - 18); g.lineTo(cx + 16, cy - 36); g.stroke();
    g.strokeStyle = '#ea580c'; g.lineWidth = 2.6;
    g.stroke();
    _setupInk(g, 3);
    g.fillStyle = '#fef08a';
    g.beginPath(); g.arc(cx - 16, cy - 39, 6.5, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.arc(cx + 16, cy - 39, 6.5, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = MOB_INK;
    g.beginPath(); g.arc(cx - 15, cy - 39, 2.5, 0, Math.PI * 2); g.arc(cx + 17, cy - 39, 2.5, 0, Math.PI * 2); g.fill();
  }

  // Wide Spiky Red-Brown Armored Carapace
  g.fillStyle = curled ? '#7c2d12' : '#b91c1c';
  g.beginPath();
  g.moveTo(cx - 42, cy + 4);
  g.lineTo(cx - 48, cy - 8); g.lineTo(cx - 34, cy - 14);
  g.lineTo(cx - 24, cy - 28); g.lineTo(cx - 10, cy - 22);
  g.lineTo(cx, cy - 32); g.lineTo(cx + 10, cy - 22);
  g.lineTo(cx + 24, cy - 28); g.lineTo(cx + 34, cy - 14);
  g.lineTo(cx + 48, cy - 8); g.lineTo(cx + 42, cy + 4);
  g.quadraticCurveTo(cx, cy + 24, cx - 42, cy + 4);
  g.closePath(); g.fill();

  // Cel-shading Layer 2 & 3 on carapace
  g.fillStyle = '#7f1d1d';
  g.beginPath(); g.ellipse(cx, cy + 7, 34, 11, 0, 0, Math.PI); g.fill();
  g.fillStyle = '#f97316';
  g.beginPath(); g.ellipse(cx - 10, cy - 12, 16, 7, -0.15, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fed7aa';
  g.beginPath(); g.ellipse(cx - 15, cy - 14, 7, 3, -0.15, 0, Math.PI * 2); g.fill();

  // Re-stroke carapace outline
  g.beginPath();
  g.moveTo(cx - 42, cy + 4);
  g.lineTo(cx - 48, cy - 8); g.lineTo(cx - 34, cy - 14);
  g.lineTo(cx - 24, cy - 28); g.lineTo(cx - 10, cy - 22);
  g.lineTo(cx, cy - 32); g.lineTo(cx + 10, cy - 22);
  g.lineTo(cx + 24, cy - 28); g.lineTo(cx + 34, cy - 14);
  g.lineTo(cx + 48, cy - 8); g.lineTo(cx + 42, cy + 4);
  g.quadraticCurveTo(cx, cy + 24, cx - 42, cy + 4);
  g.closePath(); g.stroke();

  // 2 Giant Front Pincers (wide open when normal, clamped shut in front when curled!)
  for (let side of [-1, 1]) {
    g.save();
    const px = curled ? cx + side * 20 : cx + side * 38;
    const py = curled ? cy + 12 : cy - 10;
    g.translate(px, py);
    g.scale(side, 1);
    g.fillStyle = '#dc2626';
    g.beginPath();
    g.arc(0, 0, curled ? 16 : 19, 0.35, Math.PI * 1.72);
    g.lineTo(4, -2);
    g.closePath(); g.fill();
    g.fillStyle = '#fca5a5';
    g.beginPath(); g.ellipse(-6, -8, 6, 3.5, -0.4, 0, Math.PI * 2); g.fill();
    g.beginPath();
    g.arc(0, 0, curled ? 16 : 19, 0.35, Math.PI * 1.72);
    g.lineTo(4, -2);
    g.closePath(); g.stroke();
    g.restore();
  }
}

/** 6. Người Thằn Lằn (`lizardman`) — Muscular moss-green scaly warrior, snout, long tail, bone spear */
function drawLizardman(g, sz) {
  const cx = sz / 2, cy = sz * 0.56;
  _setupInk(g, 3);

  // Long scaled reptilian tail curving behind left
  g.fillStyle = '#15803d';
  g.beginPath();
  g.moveTo(cx - 12, cy + 16);
  g.quadraticCurveTo(cx - 46, cy + 26, cx - 50, cy + 2);
  g.quadraticCurveTo(cx - 38, cy + 12, cx - 12, cy + 6);
  g.closePath(); g.fill(); g.stroke();

  // Muscular torso & scaled belly
  g.fillStyle = '#166534';
  g.beginPath(); g.roundRect(cx - 18, cy - 8, 36, 34, 11); g.fill(); g.stroke();
  g.fillStyle = '#a3e635';
  g.beginPath(); g.roundRect(cx - 10, cy - 4, 20, 26, 7); g.fill();
  g.strokeStyle = '#3f6212'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(cx - 8, cy + 4); g.lineTo(cx + 8, cy + 4); g.moveTo(cx - 8, cy + 12); g.lineTo(cx + 8, cy + 12); g.stroke();
  _setupInk(g, 3);

  // Feet with sharp claws
  g.fillStyle = '#15803d';
  g.beginPath(); g.ellipse(cx - 12, cy + 31, 9, 5, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(cx + 12, cy + 31, 9, 5, 0, 0, Math.PI * 2); g.fill(); g.stroke();

  // Sharp Bone Spear held upright on right
  g.save();
  g.translate(cx + 28, cy + 2);
  g.rotate(0.14);
  g.fillStyle = '#78350f'; g.fillRect(-3.5, -24, 7, 56); g.strokeRect(-3.5, -24, 7, 56);
  // Bone blade tip + leather wrap
  g.fillStyle = '#f5f5f4';
  g.beginPath(); g.moveTo(0, -52); g.lineTo(10, -24); g.lineTo(0, -18); g.lineTo(-10, -24); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#d6d3d1';
  g.beginPath(); g.moveTo(0, -50); g.lineTo(9, -24); g.lineTo(0, -19); g.closePath(); g.fill();
  g.fillStyle = '#b91c1c'; g.fillRect(-5, -24, 10, 6); g.strokeRect(-5, -24, 10, 6);
  g.restore();

  // Reptilian dorsal crest spikes on head
  g.fillStyle = '#84cc16';
  g.beginPath(); g.moveTo(cx - 12, cy - 32); g.lineTo(cx - 22, cy - 44); g.lineTo(cx - 4, cy - 37); g.lineTo(cx - 8, cy - 48); g.lineTo(cx + 5, cy - 38); g.closePath(); g.fill(); g.stroke();

  // Reptilian head with projecting snout
  g.fillStyle = '#22c55e';
  g.beginPath();
  g.arc(cx - 2, cy - 22, 19, Math.PI * 0.5, Math.PI * 1.75);
  g.lineTo(cx + 25, cy - 24);
  g.quadraticCurveTo(cx + 30, cy - 16, cx + 22, cy - 10);
  g.lineTo(cx - 2, cy - 6);
  g.closePath(); g.fill();
  g.fillStyle = '#15803d';
  g.beginPath(); g.ellipse(cx + 4, cy - 11, 18, 6, 0, 0, Math.PI); g.fill();
  g.beginPath();
  g.arc(cx - 2, cy - 22, 19, Math.PI * 0.5, Math.PI * 1.75);
  g.lineTo(cx + 25, cy - 24);
  g.quadraticCurveTo(cx + 30, cy - 16, cx + 22, cy - 10);
  g.lineTo(cx - 2, cy - 6);
  g.closePath(); g.stroke();

  // Slitted amber reptilian eye & fangs
  g.fillStyle = '#facc15';
  g.beginPath(); g.ellipse(cx + 5, cy - 24, 5.5, 5, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = MOB_INK; g.fillRect(cx + 4.5, cy - 28, 2.2, 8);
  g.fillStyle = '#ffffff';
  g.beginPath(); g.moveTo(cx + 14, cy - 11); g.lineTo(cx + 17, cy - 5); g.lineTo(cx + 20, cy - 11); g.closePath(); g.fill();
}

/* ---------------- CH. III — SA MẠC PHARAOH ---------------- */

/** 7. Bọ Cạp (`scorpion`) — Multi-segmented sand-brown armor, 2 front pincers, high arched purple stinger tail */
function drawScorpion(g, sz) {
  const cx = sz / 2, cy = sz * 0.62;
  _setupInk(g, 3);

  // Arched segmented tail rising high behind & curving over head!
  const segs = [[cx - 24, cy + 4, 11], [cx - 34, cy - 12, 10], [cx - 30, cy - 29, 9.5], [cx - 14, cy - 40, 9], [cx + 4, cy - 42, 8.5]];
  for (const [sx, sy, sr] of segs) {
    g.fillStyle = '#b45309';
    g.beginPath(); g.arc(sx, sy, sr, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#f59e0b';
    g.beginPath(); g.arc(sx - 2.5, sy - 2.5, sr * 0.45, 0, Math.PI * 2); g.fill();
  }
  // Glowing purple venom stinger bulb & sharp needle
  g.fillStyle = '#a855f7';
  g.beginPath();
  g.moveTo(cx + 8, cy - 48);
  g.quadraticCurveTo(cx + 24, cy - 50, cx + 30, cy - 30);
  g.quadraticCurveTo(cx + 18, cy - 35, cx + 8, cy - 36);
  g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#f0abfc';
  g.beginPath(); g.arc(cx + 17, cy - 42, 3.5, 0, Math.PI * 2); g.fill();

  // Legs
  g.strokeStyle = MOB_INK; g.lineWidth = 6;
  for (let i = 0; i < 3; i++) {
    const lx = cx - 14 + i * 12;
    g.beginPath(); g.moveTo(lx, cy + 10); g.lineTo(lx - 4, cy + 24); g.lineTo(lx + 4, cy + 30); g.stroke();
    g.strokeStyle = '#92400e'; g.lineWidth = 2.6; g.stroke();
    g.strokeStyle = MOB_INK; g.lineWidth = 6;
  }
  _setupInk(g, 3);

  // Segmented armored abdomen + cephalothorax
  g.fillStyle = '#d97706';
  g.beginPath(); g.ellipse(cx - 2, cy + 6, 26, 15, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#92400e';
  g.beginPath(); g.ellipse(cx - 2, cy + 12, 23, 8, 0, 0, Math.PI); g.fill();
  g.fillStyle = '#fbbf24';
  g.beginPath(); g.ellipse(cx + 2, cy - 1, 14, 5, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(cx - 2, cy + 6, 26, 15, 0, 0, Math.PI * 2); g.stroke();
  // Chitin armor segments
  g.beginPath(); g.moveTo(cx - 12, cy - 7); g.lineTo(cx - 12, cy + 19); g.moveTo(cx + 2, cy - 8); g.lineTo(cx + 2, cy + 20); g.stroke();

  // 2 Front Pincers reaching forward-right
  for (const [px, py, rot] of [[cx + 28, cy - 5, -0.35], [cx + 31, cy + 14, 0.25]]) {
    g.save(); g.translate(px, py); g.rotate(rot);
    g.fillStyle = '#b45309';
    g.beginPath(); g.arc(0, 0, 12, 0.45, Math.PI * 1.65); g.lineTo(2, -1); g.closePath(); g.fill(); g.stroke();
    g.restore();
  }
  // Glowing purple eyes
  g.fillStyle = '#e879f9';
  g.beginPath(); g.arc(cx + 15, cy + 1, 3.2, 0, Math.PI * 2); g.arc(cx + 17, cy + 8, 3.2, 0, Math.PI * 2); g.fill();
}

/** 8. Sát Thủ Sa Mạc (`desert_assassin`) — Yellow-red keffiyeh covering lower face, glowing eyes, short cloak, 2 curved daggers */
function drawDesertAssassin(g, sz) {
  const cx = sz / 2, cy = sz * 0.57;
  _setupInk(g, 3);

  // Flowing desert sand cloak behind
  g.fillStyle = '#b45309';
  g.beginPath();
  g.moveTo(cx - 22, cy - 6); g.lineTo(cx - 34, cy + 26); g.lineTo(cx + 32, cy + 24); g.lineTo(cx + 20, cy - 6);
  g.closePath(); g.fill(); g.stroke();

  // Agile dark-crimson ninja tunic & gold sash
  g.fillStyle = '#7f1d1d';
  g.beginPath(); g.roundRect(cx - 16, cy - 2, 32, 28, 9); g.fill(); g.stroke();
  g.fillStyle = '#facc15'; g.fillRect(cx - 16, cy + 11, 32, 6); g.strokeRect(cx - 16, cy + 11, 32, 6);

  // Dual Curved Desert Daggers (left & right hands)
  for (const side of [-1, 1]) {
    g.save();
    g.translate(cx + side * 24, cy + 6);
    g.scale(side, 1);
    g.rotate(0.32);
    g.fillStyle = '#78350f'; g.fillRect(-3, 0, 6, 12); g.strokeRect(-3, 0, 6, 12);
    g.fillStyle = '#e2e8f0';
    g.beginPath(); g.moveTo(-2, 0); g.quadraticCurveTo(18, -12, 16, -32); g.quadraticCurveTo(5, -18, 4, 0); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(4, -4); g.quadraticCurveTo(13, -14, 14, -26); g.lineTo(10, -14); g.closePath(); g.fill();
    g.restore();
  }

  // Keffiyeh Head Wrap (Yellow-Gold + Crimson Trim)
  g.fillStyle = '#f59e0b';
  g.beginPath(); g.arc(cx, cy - 19, 23, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#d97706';
  g.beginPath(); g.arc(cx, cy - 19, 23, 0.2, Math.PI * 0.9); g.closePath(); g.fill();
  g.beginPath(); g.arc(cx, cy - 19, 23, 0, Math.PI * 2); g.stroke();
  // Headband rope (Agal)
  g.fillStyle = '#dc2626';
  g.beginPath(); g.roundRect(cx - 23, cy - 33, 46, 8, 4); g.fill(); g.stroke();
  // Lower face scarf covering mouth & nose
  g.fillStyle = '#b91c1c';
  g.beginPath(); g.roundRect(cx - 21, cy - 15, 42, 17, 7); g.fill(); g.stroke();
  // Dark eye slit + piercing glowing golden eyes
  g.fillStyle = '#14101f';
  g.beginPath(); g.roundRect(cx - 17, cy - 24, 34, 10, 4); g.fill();
  g.fillStyle = '#fef08a';
  g.beginPath(); g.moveTo(cx - 13, cy - 21); g.lineTo(cx - 3, cy - 18); g.lineTo(cx - 12, cy - 16); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(cx + 13, cy - 21); g.lineTo(cx + 3, cy - 18); g.lineTo(cx + 12, cy - 16); g.closePath(); g.fill();
}

/** 9. Pháp Sư Sa Mạc (`desert_mage`) — Purple-gold Egyptian robe, pointed hood, glowing Sun Staff */
function drawDesertMage(g, sz) {
  const cx = sz / 2, cy = sz * 0.58;
  _setupInk(g, 3);

  // Flowing Egyptian Purple-Gold Robe
  g.fillStyle = '#581c87';
  g.beginPath();
  g.moveTo(cx - 16, cy - 6); g.lineTo(cx - 28, cy + 34); g.lineTo(cx + 28, cy + 34); g.lineTo(cx + 16, cy - 6);
  g.closePath(); g.fill();
  g.fillStyle = '#3b0764';
  g.beginPath(); g.moveTo(cx + 2, cy - 6); g.lineTo(cx + 28, cy + 34); g.lineTo(cx + 8, cy + 34); g.closePath(); g.fill();
  g.beginPath();
  g.moveTo(cx - 16, cy - 6); g.lineTo(cx - 28, cy + 34); g.lineTo(cx + 28, cy + 34); g.lineTo(cx + 16, cy - 6);
  g.closePath(); g.stroke();
  // Egyptian Gold collar & vertical stole
  g.fillStyle = '#facc15';
  g.fillRect(cx - 6, cy - 4, 12, 37); g.strokeRect(cx - 6, cy - 4, 12, 37);
  g.beginPath(); g.ellipse(cx, cy - 2, 22, 8, 0, 0, Math.PI); g.fill(); g.stroke();

  // Glowing Sun Staff held on right
  g.save();
  g.translate(cx + 31, cy - 4);
  g.fillStyle = '#d97706'; g.fillRect(-3.5, -24, 7, 62); g.strokeRect(-3.5, -24, 7, 62);
  // Golden Sun Ring & Radiant Disk
  g.strokeStyle = '#facc15'; g.lineWidth = 4;
  g.beginPath(); g.arc(0, -34, 13, 0, Math.PI * 2); g.stroke();
  _setupInk(g, 2.6);
  g.fillStyle = '#fef08a';
  g.beginPath(); g.arc(0, -34, 9, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = '#f97316';
  g.beginPath(); g.arc(0, -34, 4.5, 0, Math.PI * 2); g.fill();
  g.restore();

  // Pointed Egyptian Mystic Hood
  g.fillStyle = '#6b21a8';
  g.beginPath();
  g.moveTo(cx - 25, cy - 8);
  g.quadraticCurveTo(cx - 26, cy - 36, cx, cy - 50);
  g.quadraticCurveTo(cx + 26, cy - 36, cx + 25, cy - 8);
  g.closePath(); g.fill(); g.stroke();
  // Gold brow band
  g.fillStyle = '#facc15'; g.fillRect(cx - 20, cy - 29, 40, 5); g.strokeRect(cx - 20, cy - 29, 40, 5);
  // Shadowed interior face + glowing arcane eyes
  g.fillStyle = '#0f0720';
  g.beginPath(); g.ellipse(cx, cy - 17, 15, 11, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fde047';
  g.beginPath(); g.arc(cx - 6, cy - 17, 3.6, 0, Math.PI * 2); g.arc(cx + 6, cy - 17, 3.6, 0, Math.PI * 2); g.fill();
}

/** 10. Quái Vật Bọ Hung (`scarab`) — Glossy gold-black armored beetle, rhino horn pair, dorsal wing split */
function drawScarab(g, sz) {
  const cx = sz / 2, cy = sz * 0.56;
  _setupInk(g, 3);

  // 6 armored beetle legs
  g.strokeStyle = MOB_INK; g.lineWidth = 6.5;
  for (const side of [-1, 1]) {
    for (let li = 0; li < 3; li++) {
      const ly = cy - 6 + li * 13;
      g.beginPath(); g.moveTo(cx + side * 24, ly); g.lineTo(cx + side * 42, ly + (li - 1) * 8); g.stroke();
      g.strokeStyle = '#ca8a04'; g.lineWidth = 2.8; g.stroke();
      g.strokeStyle = MOB_INK; g.lineWidth = 6.5;
    }
  }
  _setupInk(g, 3);

  // Pair of Curved Golden Rhino Horns on top of head
  g.fillStyle = '#facc15';
  g.beginPath();
  g.moveTo(cx - 12, cy - 24); g.quadraticCurveTo(cx - 26, cy - 48, cx - 8, cy - 52); g.quadraticCurveTo(cx - 14, cy - 38, cx - 4, cy - 26);
  g.closePath(); g.fill(); g.stroke();
  g.beginPath();
  g.moveTo(cx + 12, cy - 24); g.quadraticCurveTo(cx + 26, cy - 48, cx + 8, cy - 52); g.quadraticCurveTo(cx + 14, cy - 38, cx + 4, cy - 26);
  g.closePath(); g.fill(); g.stroke();

  // Head shield (Pronotum)
  g.fillStyle = '#1e1b2e';
  g.beginPath(); g.ellipse(cx, cy - 20, 21, 13, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = '#f59e0b';
  g.beginPath(); g.arc(cx - 9, cy - 22, 3.5, 0, Math.PI * 2); g.arc(cx + 9, cy - 22, 3.5, 0, Math.PI * 2); g.fill();

  // Plump Glossy Black-Gold Wing Carapace
  g.fillStyle = '#1c1917';
  g.beginPath(); g.ellipse(cx, cy + 8, 32, 26, 0, 0, Math.PI * 2); g.fill();
  // Gold metallic outer rim & inner sun sheen
  g.fillStyle = '#eab308';
  g.beginPath(); g.ellipse(cx, cy + 8, 28, 22, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#292524';
  g.beginPath(); g.ellipse(cx, cy + 10, 23, 18, 0, 0, Math.PI * 2); g.fill();
  // Glossy specular shine on both wing halves
  g.fillStyle = '#fef08a';
  g.beginPath(); g.ellipse(cx - 11, cy + 1, 7, 11, -0.25, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ca8a04';
  g.beginPath(); g.ellipse(cx + 11, cy + 3, 6, 10, 0.25, 0, Math.PI * 2); g.fill();

  // Crisp wing-split center seam & outer 3px ink
  g.beginPath(); g.ellipse(cx, cy + 8, 32, 26, 0, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.moveTo(cx, cy - 16); g.lineTo(cx, cy + 34); g.stroke();
  g.fillStyle = '#2dd4bf';
  g.beginPath(); g.arc(cx, cy - 6, 4.5, 0, Math.PI * 2); g.fill(); g.stroke();
}

/* ---------------- CH. IV — BOSS BÁ TƯỚC HUYẾT ẢNH (256x256px) ---------------- */

/** 11. Boss Bá Tước Huyết Ảnh (`vampire_lord`) — 256x256px Gothic Boss: slicked hair, high-collar crimson-lined black cloak, red eyes, crimson blade */
function drawVampireLord(g, sz) {
  const cx = sz / 2, cy = sz * 0.54;
  const sc = sz / 256;
  g.save();
  g.scale(sc, sc);
  _setupInk(g, 4.5);

  // Sweeping Bat-Winged High-Collar Gothic Cloak (Obsidian outside, Deep Crimson lining)
  g.fillStyle = '#0f172a';
  g.beginPath();
  g.moveTo(128, 38);
  g.lineTo(54, 48);
  g.quadraticCurveTo(22, 118, 36, 214);
  g.lineTo(74, 198); g.lineTo(98, 224); g.lineTo(128, 206); g.lineTo(158, 224); g.lineTo(182, 198); g.lineTo(220, 214);
  g.quadraticCurveTo(234, 118, 202, 48);
  g.closePath(); g.fill(); g.stroke();

  // Deep Crimson Inner Cloak Lining
  g.fillStyle = '#991b1b';
  g.beginPath();
  g.moveTo(128, 52);
  g.lineTo(68, 60);
  g.quadraticCurveTo(46, 126, 58, 202);
  g.lineTo(128, 192);
  g.lineTo(198, 202);
  g.quadraticCurveTo(210, 126, 188, 60);
  g.closePath(); g.fill();
  g.fillStyle = '#7f1d1d';
  g.beginPath(); g.moveTo(128, 52); g.lineTo(188, 60); g.quadraticCurveTo(208, 126, 196, 200); g.lineTo(128, 192); g.closePath(); g.fill();

  // High Standing Vampire Collar Points framing head
  g.fillStyle = '#1e1b2e';
  g.beginPath();
  g.moveTo(86, 112); g.lineTo(58, 42); g.lineTo(106, 86); g.closePath(); g.fill(); g.stroke();
  g.beginPath();
  g.moveTo(170, 112); g.lineTo(198, 42); g.lineTo(150, 86); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#be123c';
  g.beginPath(); g.moveTo(88, 106); g.lineTo(66, 54); g.lineTo(100, 90); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(168, 106); g.lineTo(190, 54); g.lineTo(156, 90); g.closePath(); g.fill();

  // Aristocratic Crimson-Trimmed Coat & Gold Shoulder Pauldrons
  g.fillStyle = '#18181b';
  g.beginPath(); g.roundRect(88, 108, 80, 92, 16); g.fill(); g.stroke();
  g.fillStyle = '#b91c1c';
  g.beginPath(); g.moveTo(128, 112); g.lineTo(106, 198); g.lineTo(150, 198); g.closePath(); g.fill(); g.stroke();
  // Cravat & Ruby Brooch
  g.fillStyle = '#f8fafc';
  g.beginPath(); g.moveTo(116, 112); g.lineTo(140, 112); g.lineTo(132, 146); g.lineTo(124, 146); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#f43f5e';
  g.beginPath(); g.arc(128, 122, 8, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = '#fbbf24';
  g.beginPath(); g.ellipse(88, 118, 18, 11, -0.25, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(168, 118, 18, 11, 0.25, 0, Math.PI * 2); g.fill(); g.stroke();

  // Crimson Blood Greatsword held on right
  g.save();
  g.translate(198, 152);
  g.rotate(0.24);
  g.fillStyle = '#fbbf24'; g.fillRect(-16, -6, 32, 9); g.strokeRect(-16, -6, 32, 9);
  g.fillStyle = '#450a0a'; g.fillRect(-5, 3, 10, 26); g.strokeRect(-5, 3, 10, 26);
  g.fillStyle = '#e11d48';
  g.beginPath(); g.moveTo(-10, -6); g.lineTo(-7, -96); g.lineTo(0, -116); g.lineTo(7, -96); g.lineTo(10, -6); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#fda4af';
  g.beginPath(); g.moveTo(-4, -10); g.lineTo(-2, -94); g.lineTo(0, -108); g.lineTo(2, -10); g.closePath(); g.fill();
  g.restore();

  // Pale Aristocratic Head
  g.fillStyle = '#f1f5f9';
  g.beginPath(); g.arc(128, 86, 34, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#cbd5e1';
  g.beginPath(); g.arc(128, 86, 34, 0.25, Math.PI * 0.92); g.closePath(); g.fill();
  g.beginPath(); g.arc(128, 86, 34, 0, Math.PI * 2); g.stroke();

  // Slicked-Back Black-Silver Vampire Hair with widow's peak
  g.fillStyle = '#0f172a';
  g.beginPath();
  g.moveTo(92, 82);
  g.quadraticCurveTo(88, 38, 128, 36);
  g.quadraticCurveTo(168, 38, 164, 82);
  g.lineTo(154, 62); g.lineTo(128, 76); g.lineTo(102, 62);
  g.closePath(); g.fill(); g.stroke();
  // Silver slicked hair highlights
  g.strokeStyle = '#64748b'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(104, 52); g.quadraticCurveTo(128, 42, 152, 52); g.stroke();
  _setupInk(g, 4);

  // Glowing Crimson Eyes + Vampire Fangs
  g.fillStyle = '#ff1e56';
  g.beginPath(); g.moveTo(104, 82); g.lineTo(120, 87); g.lineTo(108, 92); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(152, 82); g.lineTo(136, 87); g.lineTo(148, 92); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#ffffff';
  g.beginPath(); g.arc(112, 86, 2.5, 0, Math.PI * 2); g.arc(144, 86, 2.5, 0, Math.PI * 2); g.fill();
  // Smirk & twin sharp fangs
  g.beginPath(); g.moveTo(116, 102); g.quadraticCurveTo(128, 107, 140, 102); g.stroke();
  g.fillStyle = '#ffffff';
  g.beginPath(); g.moveTo(118, 103); g.lineTo(121, 111); g.lineTo(124, 103); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(132, 103); g.lineTo(135, 111); g.lineTo(138, 103); g.closePath(); g.fill();

  g.restore();
}

/* ---------------- CH. V — NÚI HỎA ---------------- */

/** 12. Golem Hỏa (`fire_golem`) — Blocky obsidian rock cracked w/ blazing orange magma veins, 2 flaming fists */
function drawFireGolem(g, sz) {
  const cx = sz / 2, cy = sz * 0.56;
  _setupInk(g, 3);

  // Stubby basalt legs
  g.fillStyle = '#1c1917';
  g.beginPath(); g.roundRect(cx - 22, cy + 16, 17, 18, 4); g.fill(); g.stroke();
  g.beginPath(); g.roundRect(cx + 5, cy + 16, 17, 18, 4); g.fill(); g.stroke();

  // Hulking blocky obsidian chest
  g.fillStyle = '#292524';
  g.beginPath(); g.roundRect(cx - 28, cy - 20, 56, 40, 9); g.fill();
  g.fillStyle = '#1c1917';
  g.beginPath(); g.roundRect(cx, cy - 18, 27, 36, 6); g.fill();
  g.beginPath(); g.roundRect(cx - 28, cy - 20, 56, 40, 9); g.stroke();

  // Blazing orange magma cracks glowing across chest!
  g.strokeStyle = '#f97316'; g.lineWidth = 4;
  g.beginPath();
  g.moveTo(cx - 18, cy - 14); g.lineTo(cx - 4, cy); g.lineTo(cx + 14, cy - 12);
  g.moveTo(cx - 4, cy); g.lineTo(cx + 4, cy + 16); g.lineTo(cx + 18, cy + 10);
  g.stroke();
  g.strokeStyle = '#fef08a'; g.lineWidth = 1.8;
  g.stroke();
  _setupInk(g, 3);

  // Obsidian Head embedded between rocky shoulders
  g.fillStyle = '#292524';
  g.beginPath(); g.roundRect(cx - 17, cy - 40, 34, 24, 6); g.fill(); g.stroke();
  g.fillStyle = '#facc15';
  g.fillRect(cx - 11, cy - 31, 8, 5); g.fillRect(cx + 3, cy - 31, 8, 5);
  g.fillStyle = '#f97316';
  g.beginPath(); g.moveTo(cx - 6, cy - 40); g.lineTo(cx, cy - 52); g.lineTo(cx + 6, cy - 40); g.closePath(); g.fill(); g.stroke();

  // 2 Giant Flaming Stone Fists (left & right)
  for (const side of [-1, 1]) {
    const fx = cx + side * 38, fy = cy + 6;
    // Flames erupting around fist
    g.fillStyle = '#ef4444';
    g.beginPath(); g.moveTo(fx - 14, fy); g.quadraticCurveTo(fx - 16, fy - 24, fx, fy - 28); g.quadraticCurveTo(fx + 16, fy - 24, fx + 14, fy); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#facc15';
    g.beginPath(); g.moveTo(fx - 8, fy - 4); g.quadraticCurveTo(fx, fy - 22, fx + 8, fy - 4); g.closePath(); g.fill();
    // Obsidian stone fist block
    g.fillStyle = '#1c1917';
    g.beginPath(); g.roundRect(fx - 13, fy - 10, 26, 24, 6); g.fill(); g.stroke();
    g.strokeStyle = '#fb923c'; g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(fx - 7, fy - 2); g.lineTo(fx + 7, fy + 4); g.stroke();
    _setupInk(g, 3);
  }
}

/** 13. Thằn Lằn Lửa (`fire_lizard`) — Red-orange scales, flaming dorsal spines & blazing tail */
function drawFireLizard(g, sz) {
  const cx = sz / 2, cy = sz * 0.58;
  _setupInk(g, 3);

  // Blazing Flame Tail curving left
  g.fillStyle = '#dc2626';
  g.beginPath();
  g.moveTo(cx - 12, cy + 16); g.quadraticCurveTo(cx - 42, cy + 24, cx - 44, cy - 2); g.quadraticCurveTo(cx - 34, cy + 10, cx - 10, cy + 6);
  g.closePath(); g.fill(); g.stroke();
  // Fire plume at tail tip
  g.fillStyle = '#f97316';
  g.beginPath(); g.moveTo(cx - 49, cy + 2); g.quadraticCurveTo(cx - 56, cy - 22, cx - 41, cy - 26); g.quadraticCurveTo(cx - 32, cy - 14, cx - 38, cy + 2); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#fef08a';
  g.beginPath(); g.arc(cx - 43, cy - 8, 5.5, 0, Math.PI * 2); g.fill();

  // Dorsal Flame Spines along back
  g.fillStyle = '#fb923c';
  g.beginPath();
  g.moveTo(cx - 16, cy - 24); g.lineTo(cx - 28, cy - 38); g.lineTo(cx - 10, cy - 30);
  g.lineTo(cx - 18, cy - 46); g.lineTo(cx - 2, cy - 34);
  g.lineTo(cx - 2, cy - 48); g.lineTo(cx + 10, cy - 34);
  g.closePath(); g.fill(); g.stroke();

  // Agile red-orange scaled torso & yellow belly
  g.fillStyle = '#ea580c';
  g.beginPath(); g.roundRect(cx - 17, cy - 6, 34, 32, 11); g.fill(); g.stroke();
  g.fillStyle = '#fde047';
  g.beginPath(); g.roundRect(cx - 8, cy - 2, 18, 24, 7); g.fill();
  g.fillStyle = '#c2410c';
  g.beginPath(); g.ellipse(cx - 11, cy + 30, 8, 5, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(cx + 11, cy + 30, 8, 5, 0, 0, Math.PI * 2); g.fill(); g.stroke();

  // Fierce fiery reptile head & open snout
  g.fillStyle = '#ef4444';
  g.beginPath();
  g.arc(cx - 1, cy - 20, 19, Math.PI * 0.5, Math.PI * 1.78);
  g.lineTo(cx + 27, cy - 22); g.quadraticCurveTo(cx + 32, cy - 14, cx + 23, cy - 8); g.lineTo(cx, cy - 5);
  g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#fca5a5';
  g.beginPath(); g.ellipse(cx - 7, cy - 30, 7, 3.5, -0.3, 0, Math.PI * 2); g.fill();

  // Blazing yellow eye + ember spark at mouth
  g.fillStyle = '#fef08a';
  g.beginPath(); g.ellipse(cx + 6, cy - 22, 5.5, 4.8, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = MOB_INK; g.fillRect(cx + 5.5, cy - 26, 2.2, 8);
  g.fillStyle = '#fb923c'; g.beginPath(); g.arc(cx + 30, cy - 14, 5, 0, Math.PI * 2); g.fill(); g.stroke();
}

/** 14. Slime Hỏa (`slime_fire`) — Orange-red jelly topped with burning flame tuft */
function drawSlimeFire(g, sz) {
  const cx = sz / 2, cy = sz * 0.63;
  _setupInk(g, 3);

  // Burning Flame Tuft on crown
  g.fillStyle = '#ef4444';
  g.beginPath();
  g.moveTo(cx - 18, cy - 22);
  g.quadraticCurveTo(cx - 24, cy - 42, cx - 8, cy - 44);
  g.quadraticCurveTo(cx - 4, cy - 58, cx + 4, cy - 56);
  g.quadraticCurveTo(cx + 12, cy - 44, cx + 20, cy - 44);
  g.quadraticCurveTo(cx + 24, cy - 30, cx + 16, cy - 22);
  g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#fde047';
  g.beginPath();
  g.moveTo(cx - 9, cy - 24); g.quadraticCurveTo(cx, cy - 48, cx + 9, cy - 24);
  g.closePath(); g.fill();

  // Main molten orange-red jelly dome
  g.fillStyle = '#f97316';
  g.beginPath();
  g.moveTo(cx - 38, cy + 20);
  g.quadraticCurveTo(cx - 42, cy - 26, cx, cy - 26);
  g.quadraticCurveTo(cx + 42, cy - 26, cx + 38, cy + 20);
  g.quadraticCurveTo(cx + 30, cy + 30, cx, cy + 30);
  g.quadraticCurveTo(cx - 30, cy + 30, cx - 38, cy + 20);
  g.closePath(); g.fill();

  // Cel Layer 2 & 3
  g.fillStyle = '#dc2626';
  g.beginPath();
  g.moveTo(cx - 35, cy + 12); g.quadraticCurveTo(cx, cy + 22, cx + 35, cy + 12);
  g.quadraticCurveTo(cx + 30, cy + 29, cx, cy + 29); g.quadraticCurveTo(cx - 30, cy + 29, cx - 35, cy + 12);
  g.closePath(); g.fill();
  g.fillStyle = '#fde047';
  g.beginPath(); g.ellipse(cx - 14, cy - 11, 11, 6.5, -0.4, 0, Math.PI * 2); g.fill();
  g.beginPath();
  g.moveTo(cx - 38, cy + 20);
  g.quadraticCurveTo(cx - 42, cy - 26, cx, cy - 26);
  g.quadraticCurveTo(cx + 42, cy - 26, cx + 38, cy + 20);
  g.quadraticCurveTo(cx + 30, cy + 30, cx, cy + 30);
  g.quadraticCurveTo(cx - 30, cy + 30, cx - 38, cy + 20);
  g.closePath(); g.stroke();

  // Fierce fiery yellow eyes
  g.fillStyle = '#fef08a';
  g.beginPath(); g.ellipse(cx - 13, cy + 2, 5.5, 6.5, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(cx + 13, cy + 2, 5.5, 6.5, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = '#b91c1c';
  g.beginPath(); g.arc(cx - 13, cy + 2, 2.5, 0, Math.PI * 2); g.arc(cx + 13, cy + 2, 2.5, 0, Math.PI * 2); g.fill();
}

/* ---------------- CH. VI — ĐỈNH TUYẾT ---------------- */

/** 15. Slime Băng (`slime_ice`) — Faceted angular cyan ice jelly w/ jutting crystal spikes */
function drawSlimeIce(g, sz) {
  const cx = sz / 2, cy = sz * 0.62;
  _setupInk(g, 3);

  // Jutting ice crystal spikes on crown
  g.fillStyle = '#bae6fd';
  g.beginPath(); g.moveTo(cx - 24, cy - 18); g.lineTo(cx - 32, cy - 42); g.lineTo(cx - 12, cy - 24); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(cx + 24, cy - 18); g.lineTo(cx + 32, cy - 42); g.lineTo(cx + 12, cy - 24); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#e0f2fe';
  g.beginPath(); g.moveTo(cx - 11, cy - 24); g.lineTo(cx, cy - 52); g.lineTo(cx + 11, cy - 24); g.closePath(); g.fill(); g.stroke();

  // Faceted angular ice slime body
  g.fillStyle = '#38bdf8';
  g.beginPath();
  g.moveTo(cx - 38, cy + 16);
  g.lineTo(cx - 34, cy - 14);
  g.lineTo(cx - 14, cy - 26);
  g.lineTo(cx + 14, cy - 26);
  g.lineTo(cx + 34, cy - 14);
  g.lineTo(cx + 38, cy + 16);
  g.lineTo(cx + 24, cy + 30);
  g.lineTo(cx - 24, cy + 30);
  g.closePath(); g.fill();

  // Cel crystal facets (light left facet, deep blue right/bottom facet)
  g.fillStyle = '#bae6fd';
  g.beginPath(); g.moveTo(cx - 34, cy - 14); g.lineTo(cx - 14, cy - 26); g.lineTo(cx, cy - 8); g.lineTo(cx - 24, cy + 6); g.closePath(); g.fill();
  g.fillStyle = '#0284c7';
  g.beginPath(); g.moveTo(cx + 34, cy - 14); g.lineTo(cx + 38, cy + 16); g.lineTo(cx + 24, cy + 30); g.lineTo(cx - 24, cy + 30); g.lineTo(cx + 10, cy + 12); g.closePath(); g.fill();

  // Outer 3px dark outline
  g.beginPath();
  g.moveTo(cx - 38, cy + 16); g.lineTo(cx - 34, cy - 14); g.lineTo(cx - 14, cy - 26);
  g.lineTo(cx + 14, cy - 26); g.lineTo(cx + 34, cy - 14); g.lineTo(cx + 38, cy + 16);
  g.lineTo(cx + 24, cy + 30); g.lineTo(cx - 24, cy + 30); g.closePath(); g.stroke();

  // Chilly diamond eyes
  g.fillStyle = '#0c4a6e';
  g.beginPath(); g.arc(cx - 13, cy + 2, 5.2, 0, Math.PI * 2); g.arc(cx + 13, cy + 2, 5.2, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffffff';
  g.beginPath(); g.arc(cx - 15, cy, 2.2, 0, Math.PI * 2); g.arc(cx + 11, cy, 2.2, 0, Math.PI * 2); g.fill();
}

/** 16. Pháp Sư Băng (`ice_mage`) — Blue-white fur-trimmed frost cloak, Ice Crystal Staff */
function drawIceMage(g, sz) {
  const cx = sz / 2, cy = sz * 0.58;
  _setupInk(g, 3);

  // Flowing blue frost robe
  g.fillStyle = '#0284c7';
  g.beginPath();
  g.moveTo(cx - 17, cy - 4); g.lineTo(cx - 28, cy + 34); g.lineTo(cx + 28, cy + 34); g.lineTo(cx + 17, cy - 4);
  g.closePath(); g.fill();
  g.fillStyle = '#0369a1';
  g.beginPath(); g.moveTo(cx + 2, cy - 4); g.lineTo(cx + 28, cy + 34); g.lineTo(cx + 8, cy + 34); g.closePath(); g.fill();
  g.beginPath();
  g.moveTo(cx - 17, cy - 4); g.lineTo(cx - 28, cy + 34); g.lineTo(cx + 28, cy + 34); g.lineTo(cx + 17, cy - 4);
  g.closePath(); g.stroke();

  // Fluffy white snow-fur trim at hem & shoulders!
  g.fillStyle = '#f8fafc';
  g.beginPath(); g.roundRect(cx - 30, cy + 26, 60, 10, 5); g.fill(); g.stroke();
  g.beginPath(); g.roundRect(cx - 23, cy - 8, 46, 11, 6); g.fill(); g.stroke();

  // Ice Crystal Staff held on right
  g.save();
  g.translate(cx + 31, cy - 2);
  g.fillStyle = '#94a3b8'; g.fillRect(-3.5, -24, 7, 60); g.strokeRect(-3.5, -24, 7, 60);
  g.fillStyle = '#38bdf8';
  g.beginPath(); g.moveTo(0, -52); g.lineTo(13, -34); g.lineTo(0, -18); g.lineTo(-13, -34); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#e0f2fe';
  g.beginPath(); g.moveTo(0, -50); g.lineTo(-4, -34); g.lineTo(0, -20); g.lineTo(-12, -34); g.closePath(); g.fill();
  g.restore();

  // Fur-trimmed frost hood
  g.fillStyle = '#0ea5e9';
  g.beginPath();
  g.moveTo(cx - 25, cy - 8);
  g.quadraticCurveTo(cx - 26, cy - 38, cx, cy - 48);
  g.quadraticCurveTo(cx + 26, cy - 38, cx + 25, cy - 8);
  g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#ffffff';
  g.beginPath(); g.ellipse(cx, cy - 17, 19, 15, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = '#0f172a';
  g.beginPath(); g.ellipse(cx, cy - 17, 14, 10, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#7dd3fc';
  g.beginPath(); g.arc(cx - 5.5, cy - 17, 3.6, 0, Math.PI * 2); g.arc(cx + 5.5, cy - 17, 3.6, 0, Math.PI * 2); g.fill();
}

/** 17. Golem Băng (`ice_golem`) — Giant jagged cyan crystal colossus, glowing bright blue eyes */
function drawIceGolem(g, sz) {
  const cx = sz / 2, cy = sz * 0.56;
  _setupInk(g, 3);

  // Crystal legs
  g.fillStyle = '#0369a1';
  g.beginPath(); g.moveTo(cx - 22, cy + 16); g.lineTo(cx - 24, cy + 36); g.lineTo(cx - 6, cy + 36); g.lineTo(cx - 5, cy + 16); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(cx + 5, cy + 16); g.lineTo(cx + 6, cy + 36); g.lineTo(cx + 24, cy + 36); g.lineTo(cx + 22, cy + 16); g.closePath(); g.fill(); g.stroke();

  // Jagged glacier shoulder crystals jutting outward
  g.fillStyle = '#7dd3fc';
  g.beginPath(); g.moveTo(cx - 24, cy - 12); g.lineTo(cx - 46, cy - 38); g.lineTo(cx - 12, cy - 28); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(cx + 24, cy - 12); g.lineTo(cx + 46, cy - 38); g.lineTo(cx + 12, cy - 28); g.closePath(); g.fill(); g.stroke();

  // Faceted Ice Crystal Torso
  g.fillStyle = '#0ea5e9';
  g.beginPath();
  g.moveTo(cx - 28, cy - 22); g.lineTo(cx, cy - 30); g.lineTo(cx + 28, cy - 22);
  g.lineTo(cx + 24, cy + 20); g.lineTo(cx, cy + 26); g.lineTo(cx - 24, cy + 20);
  g.closePath(); g.fill();
  g.fillStyle = '#bae6fd';
  g.beginPath(); g.moveTo(cx - 28, cy - 22); g.lineTo(cx, cy - 30); g.lineTo(cx, cy + 4); g.lineTo(cx - 24, cy + 12); g.closePath(); g.fill();
  g.fillStyle = '#0369a1';
  g.beginPath(); g.moveTo(cx, cy - 4); g.lineTo(cx + 27, cy - 16); g.lineTo(cx + 24, cy + 20); g.lineTo(cx, cy + 26); g.closePath(); g.fill();
  g.beginPath();
  g.moveTo(cx - 28, cy - 22); g.lineTo(cx, cy - 30); g.lineTo(cx + 28, cy - 22);
  g.lineTo(cx + 24, cy + 20); g.lineTo(cx, cy + 26); g.lineTo(cx - 24, cy + 20);
  g.closePath(); g.stroke();

  // Angular Crystal Head + Glowing Bright Cyan Eyes
  g.fillStyle = '#38bdf8';
  g.beginPath(); g.moveTo(cx - 14, cy - 24); g.lineTo(cx - 18, cy - 42); g.lineTo(cx, cy - 50); g.lineTo(cx + 18, cy - 42); g.lineTo(cx + 14, cy - 24); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#ffffff';
  g.fillRect(cx - 10, cy - 38, 7, 5); g.fillRect(cx + 3, cy - 38, 7, 5);

  // Massive jagged crystal fists
  for (const side of [-1, 1]) {
    const fx = cx + side * 38, fy = cy + 6;
    g.fillStyle = '#38bdf8';
    g.beginPath(); g.moveTo(fx - 13, fy - 12); g.lineTo(fx + 13, fy - 12); g.lineTo(fx + 15, fy + 10); g.lineTo(fx, fy + 18); g.lineTo(fx - 15, fy + 10); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#e0f2fe';
    g.beginPath(); g.moveTo(fx - 11, fy - 10); g.lineTo(fx, fy - 10); g.lineTo(fx - 4, fy + 10); g.closePath(); g.fill();
  }
}

/** 18. Troll Băng (`ice_troll`) — Massive hunched pale-blue beast, white fur shoulder mane, 2 long tusks, huge spiked ice club */
function drawIceTroll(g, sz) {
  const cx = sz / 2, cy = sz * 0.56;
  _setupInk(g, 3);

  // Huge Spiked Ice Club hoisted over right shoulder
  g.save();
  g.translate(cx + 34, cy - 4);
  g.rotate(0.22);
  g.fillStyle = '#7dd3fc';
  g.beginPath(); g.moveTo(-6, 22); g.lineTo(-14, -36); g.lineTo(0, -48); g.lineTo(14, -36); g.lineTo(6, 22); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#e0f2fe';
  g.beginPath(); g.moveTo(-11, -34); g.lineTo(-22, -38); g.lineTo(-10, -22); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(11, -34); g.lineTo(22, -38); g.lineTo(10, -22); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(-10, -14); g.lineTo(-20, -14); g.lineTo(-9, -4); g.closePath(); g.fill(); g.stroke();
  g.restore();

  // Thick stocky pale-blue legs & hunched muscular body
  g.fillStyle = '#60a5fa';
  g.beginPath(); g.roundRect(cx - 24, cy + 16, 18, 20, 6); g.fill(); g.stroke();
  g.beginPath(); g.roundRect(cx + 6, cy + 16, 18, 20, 6); g.fill(); g.stroke();
  g.fillStyle = '#93c5fd';
  g.beginPath(); g.ellipse(cx - 2, cy + 2, 30, 26, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#3b82f6';
  g.beginPath(); g.ellipse(cx + 6, cy + 8, 22, 18, 0, 0, Math.PI); g.fill();
  g.beginPath(); g.ellipse(cx - 2, cy + 2, 30, 26, 0, 0, Math.PI * 2); g.stroke();

  // Thick White Fur Mane across broad hunched shoulders!
  g.fillStyle = '#f8fafc';
  g.beginPath();
  g.moveTo(cx - 34, cy - 10);
  g.quadraticCurveTo(cx - 34, cy - 36, cx - 12, cy - 38);
  g.quadraticCurveTo(cx, cy - 46, cx + 14, cy - 38);
  g.quadraticCurveTo(cx + 34, cy - 34, cx + 30, cy - 8);
  g.lineTo(cx + 18, cy - 2); g.lineTo(cx + 8, cy - 10); g.lineTo(cx - 4, cy - 1); g.lineTo(cx - 18, cy - 9);
  g.closePath(); g.fill(); g.stroke();

  // Low-set hunched Troll Head + Heavy Brow
  g.fillStyle = '#93c5fd';
  g.beginPath(); g.arc(cx - 2, cy - 14, 19, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = '#fef08a';
  g.beginPath(); g.ellipse(cx - 10, cy - 16, 4.5, 4, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(cx + 6, cy - 16, 4.5, 4, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(cx - 16, cy - 22); g.lineTo(cx - 4, cy - 19); g.moveTo(cx + 12, cy - 22); g.lineTo(cx, cy - 19); g.stroke();

  // 2 Long Ivory Tusks jutting upward from jaw!
  g.fillStyle = '#fef9c3';
  g.beginPath(); g.moveTo(cx - 14, cy - 4); g.lineTo(cx - 19, cy - 18); g.lineTo(cx - 7, cy - 5); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(cx + 10, cy - 4); g.lineTo(cx + 15, cy - 18); g.lineTo(cx + 3, cy - 5); g.closePath(); g.fill(); g.stroke();
}

/* ==================== REGISTRY, BAKE CACHE & LIVE DRAWER ==================== */
const MOB_SPRITE_DRAWERS = {
  slime_grass:     drawSlimeGrass,
  goblin_club:     drawGoblinClub,
  goblin_archer:   drawGoblinArcher,
  slime_toxic:     drawSlimeToxic,
  swamp_crab:      (g, sz) => drawSwampCrab(g, sz, false),
  swamp_crab_shell:(g, sz) => drawSwampCrab(g, sz, true),
  lizardman:       drawLizardman,
  scorpion:        drawScorpion,
  desert_assassin: drawDesertAssassin,
  desert_mage:     drawDesertMage,
  scarab:          drawScarab,
  vampire_lord:    drawVampireLord,
  fire_golem:      drawFireGolem,
  fire_lizard:     drawFireLizard,
  slime_fire:      drawSlimeFire,
  slime_ice:       drawSlimeIce,
  ice_mage:        drawIceMage,
  ice_golem:       drawIceGolem,
  ice_troll:       drawIceTroll
};

const MobSpriteLib = {
  _cache: new Map(),

  has(id) {
    return !!(id && MOB_SPRITE_DRAWERS[id]);
  },

  /** Bake & return cached OffscreenCanvas (128x128px mob, 256x256px Boss) */
  renderMobSprite(id) {
    if (!MOB_SPRITE_DRAWERS[id]) return null;
    let c = this._cache.get(id);
    if (c) return c;
    const size = id === 'vampire_lord' ? 256 : 128;
    c = _createMobCanvas(size);
    if (!c) return null;
    const g = c.getContext('2d');
    if (!g) return null;
    g.clearRect(0, 0, size, size);
    MOB_SPRITE_DRAWERS[id](g, size);
    this._cache.set(id, c);
    return c;
  },

  /** Render baked sprite + dynamic animation overlays (flapping vampire bats, shell shield, scarab charge glow, flash/freeze) */
  draw(ctx, e, time) {
    const baseId = e.mType;
    const spriteKey = (baseId === 'swamp_crab' && (e.shellTimer || 0) > 0) ? 'swamp_crab_shell' : baseId;
    const canvas = this.renderMobSprite(spriteKey);
    if (!canvas) return false;

    const isBoss = baseId === 'vampire_lord';
    const drawSz = isBoss ? 68 : (baseId === 'ice_troll' || baseId === 'fire_golem' || baseId === 'ice_golem') ? 62 : 54;
    const flip = e.facing || 1;

    ctx.save();
    ctx.scale(flip, 1);
    ctx.drawImage(canvas, -drawSz / 2, -drawSz * 0.72, drawSz, drawSz);

    // Hit flash or Frost tint overlay (pre-baked mask, ZERO ctx.filter / ZERO shadowBlur!)
    if ((e.hitFlash > 0 || e.freeze > 0) && typeof SpriteTintCache !== 'undefined') {
      const mask = SpriteTintCache.getMask('ps_' + spriteKey, canvas, e.hitFlash > 0 ? '#ffffff' : '#38bdf8');
      if (mask) {
        ctx.globalAlpha = e.hitFlash > 0 ? 0.68 : 0.42;
        ctx.drawImage(mask, -drawSz / 2, -drawSz * 0.72, drawSz, drawSz);
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();

    // Dynamic animated accents per creature
    if (isBoss) {
      // Orbiting mini vampire bats fluttering around shoulders!
      for (let b = 0; b < 3; b++) {
        const ba = time * 3.1 + b * ((Math.PI * 2) / 3);
        const bx = Math.cos(ba) * 26;
        const by = -22 + Math.sin(ba * 1.4) * 9;
        const flap = Math.sin(time * 16 + b * 2) * 3.5;
        ctx.fillStyle = b === 0 ? '#f43f5e' : '#18181b';
        ctx.strokeStyle = MOB_INK; ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(bx - 7, by - 2 + flap);
        ctx.lineTo(bx, by + 2.5);
        ctx.lineTo(bx + 7, by - 2 + flap);
        ctx.lineTo(bx, by - 1);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    } else if (baseId === 'swamp_crab' && (e.shellTimer || 0) > 0) {
      // Defensive shell cyan-iron shield ring
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2.6; ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.arc(0, -4, 24, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    } else if (baseId === 'scarab' && (e.scarabWindup || 0) > 0) {
      // Scarab 0.5s charge wind-up golden telegraph aura!
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, -4, 22 + Math.sin(time * 28) * 3, 0, Math.PI * 2); ctx.stroke();
    }
    return true;
  }
};

function renderMobSprite(id) {
  return MobSpriteLib.renderMobSprite(id);
}
