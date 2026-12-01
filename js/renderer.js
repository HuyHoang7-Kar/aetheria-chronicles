/* ============================================================================
   2D CARTOON RENDERER v5 — 7 INSTANCED MAPS, NATURAL BORDERS, PORTALS, 5 NPCS & 5 EVENTS
   ============================================================================ */
const MapPatterns = {};
let _mapPatternCtx = null;

function applyTilePattern(mapId, img) {
  if (!_mapPatternCtx || !img || !img.complete || !img.naturalWidth) return;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0, 256, 256);
  MapPatterns[mapId] = _mapPatternCtx.createPattern(c, 'repeat');
}

function buildMapPatterns(mainCtx) {
  _mapPatternCtx = mainCtx;
  MAPS.forEach(m => {
    const preTile = typeof SpriteMgr !== 'undefined' && SpriteMgr.tileSprites ? SpriteMgr.tileSprites[m.id] : null;
    if (preTile && preTile.complete && preTile.naturalWidth > 0) {
      applyTilePattern(m.id, preTile);
      return;
    }
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = m.ground;
    g.fillRect(0, 0, 256, 256);

    if (m.id === 0) {
      // Sanctuary Marble Courtyard Tiles
      g.strokeStyle = 'rgba(251, 191, 36, 0.14)';
      g.lineWidth = 2;
      g.strokeRect(4, 4, 120, 120); g.strokeRect(132, 4, 120, 120);
      g.strokeRect(4, 132, 120, 120); g.strokeRect(132, 132, 120, 120);
      g.fillStyle = 'rgba(255,255,255,0.03)';
      g.fillRect(8, 8, 112, 112); g.fillRect(136, 136, 112, 112);
    } else {
      for (let i = 0; i < 16; i++) {
        g.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
        g.beginPath();
        g.ellipse((i * 73) % 256, (i * 139) % 256, 24 + (i % 14), 10 + (i % 7), 0, 0, Math.PI * 2);
        g.fill();
      }
      g.lineWidth = 2;
      if (m.id === 1) {
        for (let i = 0; i < 12; i++) {
          const x = (i * 61 + 18) % 240, y = (i * 97 + 16) % 240;
          g.strokeStyle = '#2f6f34';
          g.beginPath(); g.moveTo(x, y); g.lineTo(x - 4, y - 8); g.moveTo(x, y); g.lineTo(x + 4, y - 7); g.stroke();
          if (i % 4 === 0) { g.fillStyle = i % 8 === 0 ? '#fde047' : '#f472b6'; g.beginPath(); g.arc(x + 6, y - 4, 3, 0, Math.PI * 2); g.fill(); }
        }
      } else if (m.id === 2) {
        for (let i = 0; i < 12; i++) {
          g.fillStyle = i % 2 === 0 ? '#84cc1644' : '#c084fc38';
          g.beginPath(); g.arc((i * 67 + 14) % 240, (i * 89 + 18) % 240, 5, 0, Math.PI * 2); g.fill();
        }
      } else if (m.id === 3) {
        g.strokeStyle = 'rgba(130,78,28,0.32)';
        for (let i = 0; i < 8; i++) {
          const x = (i * 71) % 210, y = (i * 43 + 12) % 240;
          g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 18, y - 6, x + 36, y); g.stroke();
        }
      } else if (m.id === 4) {
        g.strokeStyle = '#f9731688';
        for (let i = 0; i < 7; i++) {
          const x = (i * 91) % 210, y = (i * 53) % 210;
          g.beginPath(); g.moveTo(x, y); g.lineTo(x + 16, y + 10); g.lineTo(x + 30, y + 4); g.stroke();
        }
      } else if (m.id === 5) {
        g.strokeStyle = 'rgba(224,242,254,0.28)';
        for (let i = 0; i < 10; i++) {
          const x = (i * 83 + 16) % 230, y = (i * 57 + 14) % 230;
          g.beginPath(); g.moveTo(x - 6, y); g.lineTo(x + 6, y); g.moveTo(x, y - 6); g.lineTo(x, y + 6); g.stroke();
        }
      } else {
        g.strokeStyle = 'rgba(192,132,252,0.18)';
        g.strokeRect(4, 4, 120, 120); g.strokeRect(132, 132, 120, 120);
      }
    }
    MapPatterns[m.id] = mainCtx.createPattern(c, 'repeat');
  });
}

/* ==================== NATURAL IMPASSABLE MAP BORDERS ==================== */
function drawMapBorders(ctx, m, time) {
  const b = m.border, W = m.w, H = m.h;
  const styles = {
    sanctuary: { fill: '#1a142d', edge: '#fbbf24', node: '#4c3f73' },
    cliff:     { fill: '#2a3b2e', edge: '#14101f', node: '#475569' },
    moss:      { fill: '#182c22', edge: '#65a30d', node: '#2e4d34' },
    canyon:    { fill: '#6e3f1c', edge: '#451a03', node: '#9a5b28' },
    lava:      { fill: '#230b09', edge: '#f97316', node: '#dc2626' },
    ice:       { fill: '#163147', edge: '#bae6fd', node: '#38bdf8' },
    void:      { fill: '#0b0616', edge: '#c084fc', node: '#6b21a8' }
  };
  const st = styles[m.borderType] || styles.cliff;

  ctx.save();
  // Outer dark abyss outside map bounds
  ctx.fillStyle = st.fill;
  ctx.fillRect(-600, -600, W + 1200, 600 + b);
  ctx.fillRect(-600, H - b, W + 1200, 600 + b);
  ctx.fillRect(-600, b, 600 + b, H - b * 2);
  ctx.fillRect(W - b, b, 600 + b, H - b * 2);

  // Glowing / Solid Natural Rim Line
  ctx.strokeStyle = st.edge;
  ctx.lineWidth = (m.borderType === 'lava' || m.borderType === 'void' || m.borderType === 'sanctuary') ? 7 : 5;
  if (m.borderType === 'lava' || m.borderType === 'void') {
    ctx.shadowColor = st.edge;
    ctx.shadowBlur = 14 + Math.sin(time * 4) * 5;
  }
  ctx.strokeRect(b, b, W - b * 2, H - b * 2);
  ctx.shadowBlur = 0;

  // Repeating natural wall boulders / pillars / ice spikes / lava vents along inner perimeter
  ctx.lineWidth = 2.4; ctx.strokeStyle = INK;
  const step = 110;
  const drawWallNode = (wx, wy, seed) => {
    ctx.fillStyle = st.node;
    if (m.borderType === 'sanctuary') {
      ctx.fillRect(wx - 18, wy - 24, 36, 40); ctx.strokeRect(wx - 18, wy - 24, 36, 40);
      ctx.fillStyle = '#fbbf24'; ctx.fillRect(wx - 22, wy - 28, 44, 7); ctx.strokeRect(wx - 22, wy - 28, 44, 7);
    } else if (m.borderType === 'ice') {
      ctx.beginPath(); ctx.moveTo(wx - 24, wy + 18); ctx.lineTo(wx, wy - 34); ctx.lineTo(wx + 24, wy + 18); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (m.borderType === 'lava') {
      ctx.fillStyle = '#331515';
      ctx.beginPath(); ctx.arc(wx, wy, 30, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f97316';
      ctx.beginPath(); ctx.arc(wx, wy, 12 + Math.sin(time * 5 + seed) * 3, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(wx, wy, 30 + (seed % 9), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  };
  for (let x = b; x <= W - b; x += step) {
    drawWallNode(x, b - 18, x);
    drawWallNode(x, H - b + 18, x + 7);
  }
  for (let y = b + step; y < H - b; y += step) {
    drawWallNode(b - 18, y, y);
    drawWallNode(W - b + 18, y, y + 13);
  }
  ctx.restore();
}

/* ==================== RUNE PORTALS (WITH LOCK CHAINS) & HUB WAYSTONE ==================== */
function drawPortal(ctx, x, y, label, unlocked, color, time, lockReason = '') {
  ctx.save();
  ctx.translate(x, y);

  const pImg = typeof SpriteMgr !== 'undefined' && SpriteMgr.propSprites
    ? (unlocked ? SpriteMgr.propSprites.portal_open : SpriteMgr.propSprites.portal_locked)
    : null;

  if (pImg && pImg.complete && pImg.naturalWidth > 0) {
    const pulse = Math.sin(time * 4) * 5;
    // Glowing ground runic halo beneath archway
    ctx.fillStyle = unlocked ? (color + '33') : 'rgba(127, 29, 29, 0.36)';
    ctx.beginPath(); ctx.ellipse(0, 22, 58 + pulse * 0.6, 20 + pulse * 0.25, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = unlocked ? color : '#ef4444';
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.55 + Math.sin(time * 5) * 0.2;
    ctx.beginPath(); ctx.ellipse(0, 22, 54, 18, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;

    const targetH = 118;
    const targetW = targetH * (pImg.naturalWidth / pImg.naturalHeight);
    ctx.save();
    if (unlocked) { ctx.shadowColor = color; ctx.shadowBlur = 14 + pulse; }
    else { ctx.shadowColor = '#dc2626'; ctx.shadowBlur = 10; }
    ctx.drawImage(pImg, -targetW / 2, -targetH + 34, targetW, targetH);
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.font = '800 13px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
    ctx.strokeText(label, 0, -targetH + 22);
    ctx.fillStyle = unlocked ? '#fef08a' : '#fca5a5';
    ctx.fillText(label, 0, -targetH + 22);

    if (!unlocked && lockReason) {
      ctx.font = '700 11px Nunito';
      ctx.strokeText(lockReason, 0, 52);
      ctx.fillStyle = '#f87171';
      ctx.fillText(lockReason, 0, 52);
    }
    ctx.restore();
    return;
  }

  // Fallback procedural portal
  const pulse = Math.sin(time * 4) * 5;
  ctx.fillStyle = unlocked ? (color + '33') : 'rgba(127, 29, 29, 0.32)';
  ctx.beginPath(); ctx.arc(0, 0, 48 + pulse * 0.5, 0, Math.PI * 2); ctx.fill();

  ctx.strokeStyle = unlocked ? color : '#ef4444';
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 8]);
  ctx.save(); ctx.rotate(time * (unlocked ? 1.4 : 0.25));
  ctx.beginPath(); ctx.arc(0, 0, 46, 0, Math.PI * 2); ctx.stroke();
  ctx.restore(); ctx.setLineDash([]);

  const grd = ctx.createRadialGradient(0, 0, 4, 0, 0, 38);
  if (unlocked) {
    grd.addColorStop(0, '#ffffff'); grd.addColorStop(0.5, color); grd.addColorStop(1, 'rgba(0,0,0,0)');
  } else {
    grd.addColorStop(0, '#450a0a'); grd.addColorStop(0.6, '#991b1b'); grd.addColorStop(1, 'rgba(0,0,0,0)');
  }
  ctx.fillStyle = grd;
  ctx.beginPath(); ctx.arc(0, 0, 36, 0, Math.PI * 2); ctx.fill();

  if (!unlocked) {
    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-36, -36); ctx.lineTo(36, 36); ctx.moveTo(36, -36); ctx.lineTo(-36, 36); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-36, -36); ctx.lineTo(36, 36); ctx.moveTo(36, -36); ctx.lineTo(-36, 36); ctx.stroke();
    ctx.fillStyle = '#ef4444'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.roundRect(-14, -10, 28, 22, 5); ctx.fill(); ctx.stroke();
    ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
    ctx.fillText('🔒', 0, 6);
  }

  ctx.textAlign = 'center';
  ctx.font = '800 13px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
  ctx.strokeText(label, 0, -58);
  ctx.fillStyle = unlocked ? '#fef08a' : '#fca5a5';
  ctx.fillText(label, 0, -58);

  if (!unlocked && lockReason) {
    ctx.font = '700 11px Nunito';
    ctx.strokeText(lockReason, 0, 66);
    ctx.fillStyle = '#f87171';
    ctx.fillText(lockReason, 0, 66);
  }
  ctx.restore();
}

function drawWaystone(ctx, x, y, time) {
  ctx.save();
  ctx.translate(x, y);

  const wImg = typeof SpriteMgr !== 'undefined' && SpriteMgr.propSprites ? SpriteMgr.propSprites.waypoint_hub : null;
  if (wImg && wImg.complete && wImg.naturalWidth > 0) {
    const pulse = Math.sin(time * 3.5) * 4;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.2)';
    ctx.beginPath(); ctx.ellipse(0, 18, 72 + pulse, 28 + pulse * 0.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.6;
    ctx.globalAlpha = 0.6 + Math.sin(time * 4) * 0.25;
    ctx.beginPath(); ctx.ellipse(0, 18, 64, 24, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;

    const targetH = 122;
    const targetW = targetH * (wImg.naturalWidth / wImg.naturalHeight);
    ctx.save();
    ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 14 + pulse;
    ctx.drawImage(wImg, -targetW / 2, -targetH + 46, targetW, targetH);
    ctx.restore();

    // Subtle orbiting rune motes around crystal
    for (let i = 0; i < 4; i++) {
      const a = time * 1.8 + i * Math.PI * 0.5;
      ctx.fillStyle = '#bae6fd';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 34, -34 + Math.sin(a) * 10 + Math.sin(time * 5 + i) * 3, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.textAlign = 'center'; ctx.font = '800 13px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
    ctx.strokeText('🌀 Bàn Đá Dịch Chuyển (7 Vùng Đất)', 0, -targetH + 34);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText('🌀 Bàn Đá Dịch Chuyển (7 Vùng Đất)', 0, -targetH + 34);
    ctx.restore();
    return;
  }

  ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.beginPath(); ctx.arc(0, 0, 64, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, 56, 0, Math.PI * 2); ctx.stroke();

  const floatY = Math.sin(time * 3) * 6;
  ctx.fillStyle = '#1e293b'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(0, 14, 34, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  ctx.fillStyle = '#38bdf8'; ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 16;
  ctx.beginPath(); ctx.moveTo(0, -48 + floatY); ctx.lineTo(18, -12 + floatY); ctx.lineTo(0, 10 + floatY); ctx.lineTo(-18, -12 + floatY); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.textAlign = 'center'; ctx.font = '800 13px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
  ctx.strokeText('🌀 Bàn Đá Dịch Chuyển (7 Vùng Đất)', 0, -64);
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText('🌀 Bàn Đá Dịch Chuyển (7 Vùng Đất)', 0, -64);
  ctx.restore();
}

/* ==================== 5 DISTINCT CARTOON NPCS (WORLD & PORTRAIT) ==================== */
function drawNPCVisual(ctx, npcId, x, y, time, scale = 1, marker = null, inRange = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  const nImg = typeof SpriteMgr !== 'undefined' && SpriteMgr.npcSprites ? SpriteMgr.npcSprites[npcId] : null;
  if (nImg && nImg.complete && nImg.naturalWidth > 0) {
    // Portrait Mode (RPG Dialogue Box): sharp cropped half-body bust!
    if (scale > 1.2) {
      const npcCol = (typeof NPCS !== 'undefined' && NPCS[npcId] && NPCS[npcId].color) || '#fbbf24';
      const grd = ctx.createRadialGradient(0, -14, 4, 0, -14, 34);
      grd.addColorStop(0, npcCol + '44');
      grd.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = grd;
      ctx.beginPath(); ctx.arc(0, -14, 34, 0, Math.PI * 2); ctx.fill();

      const cropH = Math.round(nImg.naturalHeight * 0.58);
      const drawH = 52;
      const drawW = drawH * (nImg.naturalWidth / Math.max(1, cropH));
      ctx.drawImage(nImg, 0, 0, nImg.naturalWidth, cropH, -drawW / 2, -42, drawW, drawH);
      ctx.restore();
      return;
    }

    const bob = Math.sin(time * 3 + x * 0.01) * 2;
    const breathe = 1 + Math.sin(time * 3) * 0.018;
    const npcDef = (typeof NPCS !== 'undefined' && NPCS[npcId]) ? NPCS[npcId] : null;
    const npcCol = npcDef ? npcDef.color : '#fde047';

    // Interactive [F] proximity glow ring beneath NPC feet
    if (inRange) {
      const pulse = 1 + Math.sin(time * 8) * 0.07;
      ctx.save();
      ctx.strokeStyle = '#fde047';
      ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, 22, 34 * pulse, 12 * pulse, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    // Soft ground shadow
    ctx.fillStyle = 'rgba(10,7,20,0.44)';
    ctx.beginPath(); ctx.ellipse(0, 22, 23, 8, 0, 0, Math.PI * 2); ctx.fill();

    // Environmental details per NPC
    if (npcId === 'borin') {
      // Glowing 2.5D Stone Forge + flickering embers & Iron Anvil beside Borin
      ctx.save();
      ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.lineJoin = 'round';
      ctx.fillStyle = '#334155'; ctx.beginPath(); ctx.roundRect(24, -22, 32, 36, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#475569'; ctx.fillRect(22, -26, 36, 8); ctx.strokeRect(22, -26, 36, 8);
      ctx.fillStyle = '#1c1917'; ctx.beginPath(); ctx.arc(40, 0, 10, Math.PI, 0); ctx.lineTo(50, 10); ctx.lineTo(30, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f97316';
      ctx.beginPath(); ctx.arc(40, 4, 8 + Math.sin(time * 12) * 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(40, 5, 4.2 + Math.cos(time * 16) * 1.1, 0, Math.PI * 2); ctx.fill();
      // Iron anvil on left side
      ctx.fillStyle = '#475569';
      ctx.beginPath(); ctx.moveTo(-40, 2); ctx.lineTo(-18, 2); ctx.lineTo(-22, 11); ctx.lineTo(-36, 11); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillRect(-35, 11, 12, 8); ctx.strokeRect(-35, 11, 12, 8);
      ctx.restore();
    } else if (npcId === 'eldrin') {
      // Orbiting ancient Bestiary tome beside Eldrin
      ctx.save();
      const bx = 30, by = -32 + Math.sin(time * 3.8) * 4;
      ctx.fillStyle = 'rgba(96, 165, 250, 0.25)'; ctx.beginPath(); ctx.arc(bx, by, 14, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.fillStyle = '#b45309'; ctx.fillRect(bx - 9, by - 7, 18, 14); ctx.strokeRect(bx - 9, by - 7, 18, 14);
      ctx.fillStyle = '#fef3c7'; ctx.fillRect(bx - 7, by - 5, 6, 10); ctx.fillRect(bx + 1, by - 5, 6, 10);
      ctx.restore();
    } else if (npcId === 'seraphina') {
      ctx.save();
      ctx.fillStyle = 'rgba(244, 114, 182, 0.20)';
      ctx.beginPath(); ctx.ellipse(0, 22, 28 + Math.sin(time * 4) * 2, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (npcId === 'shade') {
      ctx.save();
      ctx.fillStyle = 'rgba(192, 132, 252, 0.24)';
      ctx.beginPath(); ctx.arc(22, -16, 16 + Math.sin(time * 6) * 3, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    const targetH = 82;
    const targetW = targetH * (nImg.naturalWidth / nImg.naturalHeight);
    ctx.save();
    ctx.translate(0, -bob);
    ctx.scale(1 / breathe, breathe);
    if (inRange) { ctx.shadowColor = npcCol; ctx.shadowBlur = 12; }
    ctx.drawImage(nImg, -targetW / 2, -targetH + 24, targetW, targetH);
    ctx.shadowBlur = 0;
    ctx.restore();

    if (marker && scale <= 1.05) {
      const my = -targetH + 4 + Math.sin(time * 6) * 4.5;
      ctx.fillStyle = marker === '?' ? '#22c55e' : '#facc15';
      ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
      ctx.shadowColor = marker === '?' ? '#4ade80' : '#fde047'; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.arc(0, my, 12.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = INK; ctx.font = '900 16px "Baloo 2"'; ctx.textAlign = 'center';
      ctx.fillText(marker, 0, my + 5.5);
    }
    ctx.restore();
    return;
  }

  ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.lineJoin = 'round';

  // Ground shadow
  ctx.fillStyle = 'rgba(10,7,20,0.38)';
  ctx.beginPath(); ctx.ellipse(0, 22, 18, 6.5, 0, 0, Math.PI * 2); ctx.fill();

  const bob = Math.sin(time * 3 + x * 0.01) * 2;
  ctx.translate(0, -bob);

  if (npcId === 'eldrin') {
    // Blue scholar robe + white beard + floating book
    ctx.fillStyle = '#1d4ed8'; ctx.beginPath(); ctx.roundRect(-13, -4, 26, 25, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fbbf24'; ctx.fillRect(-3, -4, 6, 25);
    ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(0, -16, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.moveTo(-11, -11); ctx.quadraticCurveTo(0, 7, 11, -11); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3b82f6'; ctx.beginPath(); ctx.arc(0, -22, 14, Math.PI, 0); ctx.fill(); ctx.stroke();
    // Floating magic book
    ctx.fillStyle = '#f59e0b'; ctx.fillRect(16, -18 + Math.sin(time * 5) * 4, 12, 14); ctx.strokeRect(16, -18 + Math.sin(time * 5) * 4, 12, 14);
  } else if (npcId === 'borin') {
    // Glowing forge furnace behind Borin in world
    if (scale === 1) {
      ctx.fillStyle = '#475569'; ctx.fillRect(24, -12, 26, 28); ctx.strokeRect(24, -12, 26, 28);
      ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.arc(37, 2, 9 + Math.sin(time * 10) * 2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#7c2d12'; ctx.beginPath(); ctx.roundRect(-15, -4, 30, 24, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f5cba7'; ctx.beginPath(); ctx.arc(0, -16, 13.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c2410c'; ctx.beginPath(); ctx.moveTo(-12, -12); ctx.quadraticCurveTo(0, 8, 12, -12); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Hammer
    ctx.fillStyle = '#94a3b8'; ctx.fillRect(-24, -18, 12, 8); ctx.strokeRect(-24, -18, 12, 8);
    ctx.fillStyle = '#78350f'; ctx.fillRect(-20, -10, 4, 18); ctx.strokeRect(-20, -10, 4, 18);
  } else if (npcId === 'seraphina') {
    // Luminous white & pink priestess + golden halo
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(0, -34, 13, 4, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    ctx.fillStyle = '#fce7f3'; ctx.beginPath(); ctx.roundRect(-13, -4, 26, 25, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f472b6'; ctx.fillRect(-4, -4, 8, 24);
    ctx.fillStyle = '#ffe0c8'; ctx.beginPath(); ctx.arc(0, -16, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(0, -19, 13.5, Math.PI * 0.9, Math.PI * 2.1); ctx.fill(); ctx.stroke();
  } else if (npcId === 'shade') {
    // Shrouded purple dark merchant + glowing lantern
    ctx.fillStyle = '#1e1b4b'; ctx.beginPath(); ctx.roundRect(-14, -6, 28, 28, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#312e81'; ctx.beginPath(); ctx.arc(0, -17, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#090514'; ctx.beginPath(); ctx.arc(0, -15, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e879f9'; ctx.beginPath(); ctx.arc(-4, -15, 2.5, 0, Math.PI * 2); ctx.arc(4, -15, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c084fc'; ctx.shadowColor = '#c084fc'; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(19, -4, 6, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
  } else {
    // Lost Knight
    ctx.fillStyle = '#94a3b8'; ctx.beginPath(); ctx.roundRect(-12, -4, 24, 24, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(0, -16, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#14101f'; ctx.fillRect(-7, -18, 14, 4);
  }

  // Quest / Action Marker (! yellow or ? green)
  if (marker && scale === 1) {
    const my = -48 + Math.sin(time * 6) * 4;
    ctx.fillStyle = marker === '?' ? '#22c55e' : '#facc15';
    ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, my, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = INK; ctx.font = '900 16px "Baloo 2"'; ctx.textAlign = 'center';
    ctx.fillText(marker, 0, my + 6);
  }
  ctx.restore();
}

/* ==================== 19 WEAPON PROPS IN HAND ==================== */
function drawWeaponProp(ctx, type, rarityId, angle, customSprite = null) {
  const col = RARITIES[rarityId || 0].color;
  ctx.save();
  ctx.rotate(angle);

  const wMap = typeof WEAPON_SPRITE_MAP !== 'undefined' ? WEAPON_SPRITE_MAP : {};
  const wKey = (customSprite && SpriteMgr.weaponSprites[customSprite]) ? customSprite : (wMap[type] && SpriteMgr.weaponSprites[wMap[type]] ? wMap[type] : null);
  if (wKey && SpriteMgr.weaponSprites[wKey]) {
    const img = SpriteMgr.weaponSprites[wKey];
    if (img.complete && img.naturalWidth > 0) {
      ctx.shadowColor = wKey === 'inferno_blade' ? '#f97316' : (rarityId >= 3 ? col : 'transparent');
      ctx.shadowBlur = wKey === 'inferno_blade' ? 16 : (rarityId >= 3 ? 10 + rarityId * 2 : 0);
      ctx.rotate(-Math.PI * 0.25);
      const sz = wKey === 'inferno_blade' ? 58 : 46;
      ctx.drawImage(img, -sz * 0.48, -sz * 0.96, sz, sz);
      ctx.restore();
      return;
    }
  }

  ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.lineJoin = 'round';
  if (rarityId >= 3) { ctx.shadowColor = col; ctx.shadowBlur = 9 + rarityId * 2; }

  if (type === 'Kiếm Đơn' || type === 'Đại Kiếm' || type === 'Song Đao' || type === 'Katana') {
    const len = type === 'Song Đao' ? 28 : type === 'Đại Kiếm' ? 48 : type === 'Katana' ? 44 : 38;
    const w = type === 'Song Đao' ? 5 : type === 'Đại Kiếm' ? 11 : type === 'Katana' ? 5.5 : 7.5;
    ctx.fillStyle = '#78350f'; ctx.fillRect(-2.5, -5, 5, 9); ctx.strokeRect(-2.5, -5, 5, 9);
    ctx.fillStyle = '#fbbf24'; ctx.fillRect(-8, -7, 16, 3.5); ctx.strokeRect(-8, -7, 16, 3.5);
    ctx.fillStyle = rarityId >= 2 ? col : '#e2e8f0';
    ctx.beginPath(); ctx.moveTo(-w/2, -7); ctx.lineTo(-w/2, -len); ctx.lineTo(0, -len - 8); ctx.lineTo(w/2, -len); ctx.lineTo(w/2, -7); ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (type === 'Thương') {
    ctx.fillStyle = '#78350f'; ctx.fillRect(-2, -46, 4, 54); ctx.strokeRect(-2, -46, 4, 54);
    ctx.fillStyle = rarityId >= 2 ? col : '#e2e8f0';
    ctx.beginPath(); ctx.moveTo(0, -60); ctx.lineTo(7, -42); ctx.lineTo(0, -36); ctx.lineTo(-7, -42); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (type === 'Phi Tiêu') {
    ctx.fillStyle = rarityId >= 2 ? col : '#cbd5e1';
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2;
      ctx.lineTo(Math.cos(a) * 14, -18 + Math.sin(a) * 14);
      ctx.lineTo(Math.cos(a + 0.78) * 4, -18 + Math.sin(a + 0.78) * 4);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (type === 'Quyền Thủ') {
    ctx.fillStyle = rarityId >= 2 ? col : '#fb923c';
    ctx.beginPath(); ctx.roundRect(-8, -14, 16, 16, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fde047'; ctx.fillRect(-6, -12, 12, 4);
  } else if (type === 'Súng Lục' || type === 'Súng Plasma') {
    ctx.fillStyle = type === 'Súng Plasma' ? '#0284c7' : '#78350f';
    ctx.fillRect(-4, -8, 8, 12); ctx.strokeRect(-4, -8, 8, 12);
    ctx.fillStyle = type === 'Súng Plasma' ? '#38bdf8' : '#cbd5e1';
    ctx.fillRect(-4, -22, 18, 9); ctx.strokeRect(-4, -22, 18, 9);
  } else if (type === 'Rìu Chiến' || type === 'Chùy Khổng Lồ') {
    ctx.fillStyle = '#78350f'; ctx.fillRect(-2.5, -36, 5, 44); ctx.strokeRect(-2.5, -36, 5, 44);
    ctx.fillStyle = rarityId >= 2 ? col : '#cbd5e1';
    if (type === 'Chùy Khổng Lồ') {
      ctx.beginPath(); ctx.roundRect(-15, -42, 30, 18, 4); ctx.fill(); ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(-2, -32); ctx.quadraticCurveTo(-18, -38, -16, -18); ctx.quadraticCurveTo(-7, -22, -2, -20);
      ctx.moveTo(2, -32); ctx.quadraticCurveTo(18, -38, 16, -18); ctx.quadraticCurveTo(7, -22, 2, -20);
      ctx.fill(); ctx.stroke();
    }
  } else if (type === 'Cung Trường' || type === 'Nỏ Liên Thanh') {
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 3.8;
    ctx.beginPath(); ctx.arc(0, -4, 17, -Math.PI * 0.65, Math.PI * 0.65); ctx.stroke();
    ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-7, -19); ctx.lineTo(-7, 11); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-7, -4); ctx.lineTo(18, -4); ctx.stroke();
  } else if (type === 'Sách Ma Thuật' || type === 'Cầu Pha Lê' || type === 'Lư Hương Linh Hồn') {
    if (type === 'Sách Ma Thuật') {
      ctx.fillStyle = col; ctx.fillRect(-9, -22, 18, 22); ctx.strokeRect(-9, -22, 18, 22);
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(0, -11, 4, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = rarityId >= 1 ? col : '#38bdf8';
      ctx.beginPath(); ctx.arc(0, -18, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  } else if (type === 'Trượng Phép' || type === 'Trượng Xương') {
    ctx.fillStyle = type === 'Trượng Xương' ? '#e7e5e4' : '#78350f';
    ctx.fillRect(-2.5, -34, 5, 42); ctx.strokeRect(-2.5, -34, 5, 42);
    ctx.fillStyle = rarityId >= 1 ? col : '#c084fc';
    ctx.beginPath(); ctx.moveTo(0, -48); ctx.lineTo(8, -38); ctx.lineTo(0, -28); ctx.lineTo(-8, -38); ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else { // Lưỡi Hái
    ctx.fillStyle = '#334155'; ctx.fillRect(-2.5, -38, 5, 46); ctx.strokeRect(-2.5, -38, 5, 46);
    ctx.fillStyle = rarityId >= 2 ? col : '#84cc16';
    ctx.beginPath(); ctx.moveTo(0, -38); ctx.quadraticCurveTo(24, -38, 21, -14); ctx.quadraticCurveTo(11, -26, 0, -28); ctx.closePath();
    ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

function drawHeroVisual(ctx, heroId, opts) {
  const {
    x, y, time = 0, moving = false, facing = 1,
    swingProgress = 0, weaponType = null, weaponRarity = 0, weaponSprite = null,
    scale = 1, iFrame = 0, hitFlash = 0, showWeapon = true, fever = false, mist = false
  } = opts;
  const hDef = getHeroDef(heroId);
  const customImg = SpriteMgr.sprites[heroId];

  const bob = moving ? Math.abs(Math.sin(time * 13)) * 5 : Math.sin(time * 3.4) * 1.8;
  const tilt = moving ? Math.sin(time * 13) * 0.065 : 0;
  const breathe = 1 + Math.sin(time * 3.4) * 0.022;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  if (fever) {
    ctx.save(); ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3;
    ctx.globalAlpha = 0.55 + Math.sin(time * 10) * 0.2;
    ctx.beginPath(); ctx.ellipse(0, 22, 28, 10, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  ctx.fillStyle = 'rgba(10, 7, 20, 0.42)';
  ctx.beginPath(); ctx.ellipse(0, 22, 20, 7, 0, 0, Math.PI * 2); ctx.fill();

  if (mist) {
    ctx.fillStyle = 'rgba(244, 63, 94, 0.42)';
    ctx.beginPath(); ctx.arc(0, -6, 28 + Math.sin(time * 18) * 4, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.52;
  } else if (iFrame > 0 && Math.floor(time * 28) % 2 === 0) {
    ctx.globalAlpha = 0.55;
  }

  if (customImg && customImg.complete && customImg.naturalWidth > 0) {
    const targetH = 70;
    const targetW = targetH * (customImg.naturalWidth / customImg.naturalHeight);
    ctx.save();
    ctx.translate(0, -bob);
    ctx.scale(facing, 1);
    ctx.rotate(tilt);
    ctx.scale(1 / breathe, breathe);
    if (hitFlash > 0) ctx.filter = 'brightness(2.2) saturate(0.2)';
    ctx.drawImage(customImg, -targetW / 2, -targetH + 22, targetW, targetH);
    ctx.filter = 'none';

    if (showWeapon && weaponType) {
      ctx.save();
      ctx.translate(targetW * 0.34, -14);
      const sw = swingProgress > 0 ? -1.45 + swingProgress * 2.9 : 0.42 + Math.sin(time * 4) * 0.08;
      drawWeaponProp(ctx, weaponType, weaponRarity, sw, weaponSprite);
      ctx.restore();
    }
    ctx.restore();
    ctx.restore();
    return;
  }

  ctx.save(); ctx.translate(0, -bob);
  ctx.fillStyle = hDef.accent; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(0, -16, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.roundRect(-11, -4, 22, 18, 6); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
}

function drawTurret(ctx, sm, time) {
  ctx.save(); ctx.translate(sm.x, sm.y);
  const aimA = sm.aim || 0;
  const ovCol = sm.overdrive ? '#facc15' : '#38bdf8';

  if (sm.isDrone) {
    // Floating tactical Nova Guard Drone (Branch B)
    const bob = Math.sin(time * 8 + sm.id * 5) * 4;
    ctx.fillStyle = 'rgba(10,7,20,0.36)'; ctx.beginPath(); ctx.ellipse(0, 14, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.translate(0, -10 + bob);
    ctx.strokeStyle = ovCol; ctx.lineWidth = 2; ctx.globalAlpha = 0.55;
    ctx.beginPath(); ctx.arc(0, 0, 20 + Math.sin(time * 10) * 2, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 2.4; ctx.strokeStyle = INK;
    ctx.fillStyle = '#334155'; ctx.beginPath(); ctx.arc(-11, 2, 5, 0, Math.PI * 2); ctx.arc(11, 2, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.ellipse(0, 0, 14, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#22d3ee'; ctx.beginPath(); ctx.arc(Math.cos(aimA) * 5, Math.sin(aimA) * 3, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  } else {
    const tImg = typeof SpriteMgr !== 'undefined' && SpriteMgr.mobSprites ? SpriteMgr.mobSprites.turret : null;
    ctx.fillStyle = 'rgba(10,7,20,0.44)'; ctx.beginPath(); ctx.ellipse(0, 16, 22, 7.5, 0, 0, Math.PI * 2); ctx.fill();
    // Base targeting tech ring
    ctx.save();
    ctx.translate(0, 14); ctx.scale(1, 0.36); ctx.rotate(time * 2.2);
    ctx.strokeStyle = ovCol; ctx.lineWidth = 2.6; ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.arc(0, 0, 28, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    if (tImg && tImg.complete && tImg.naturalWidth > 0) {
      const targetH = 58;
      const targetW = targetH * (tImg.naturalWidth / tImg.naturalHeight);
      ctx.scale(Math.cos(aimA) >= 0 ? 1 : -1, 1);
      if (sm.overdrive) { ctx.shadowColor = '#facc15'; ctx.shadowBlur = 10; }
      ctx.drawImage(tImg, -targetW / 2, -targetH + 20, targetW, targetH);
      ctx.shadowBlur = 0;
      ctx.restore();
    } else {
      ctx.lineWidth = 2.4; ctx.strokeStyle = INK;
      ctx.fillStyle = '#475569'; ctx.beginPath(); ctx.roundRect(-14, -4, 28, 16, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(0, -10, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      const pulse = 4 + Math.sin(time * 12) * 1.2;
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath(); ctx.arc(Math.cos(aimA) * 5, -10 + Math.sin(aimA) * 5, pulse, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
  const bw = 34;
  ctx.fillStyle = INK; ctx.fillRect(sm.x - bw / 2 - 1, sm.y - 42, bw + 2, 6);
  ctx.fillStyle = '#38bdf8'; ctx.fillRect(sm.x - bw / 2, sm.y - 41, bw * clamp(sm.life / 20, 0, 1), 4);
}

const BOSS_AURA_COLORS = {
  slime_king: '#facc15',
  treant: '#4ade80',
  bone_dragon: '#eab308',
  magma: '#fb923c',
  frost_dragon: '#38bdf8',
  void_lord: '#c084fc',
  bloodwolf: '#f43f5e',
  mimic_king: '#fbbf24'
};

/* ==================== OFFSCREEN-CACHED 2x CEL-SHADED VECTOR ENGINE ==================== */
const ArtCache = {
  _map: new Map(),
  get(key, w, h, drawFn) {
    let c = this._map.get(key);
    if (c) return c;
    if (typeof document === 'undefined') return null;
    try {
      const scale = 2;
      c = (typeof OffscreenCanvas !== 'undefined')
        ? new OffscreenCanvas(w * scale, h * scale)
        : Object.assign(document.createElement('canvas'), { width: w * scale, height: h * scale });
      const ctx = c.getContext('2d');
      if (!ctx) return null;
      ctx.save();
      ctx.scale(scale, scale);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      drawFn(ctx, w, h);
      ctx.restore();
      this._map.set(key, c);
      return c;
    } catch (e) {
      return null;
    }
  }
};

function drawBossPhaseAura(ctx, e, bKey, time) {
  const baseCol = BOSS_AURA_COLORS[bKey] || '#fb923c';
  const ph = e.phase || 1;
  ctx.save();
  // Ground shadow
  ctx.fillStyle = 'rgba(10, 7, 20, 0.54)';
  ctx.beginPath(); ctx.ellipse(0, 48, 58, 19, 0, 0, Math.PI * 2); ctx.fill();

  // Outer runic ring
  const ringCol = ph >= 3 ? '#ef4444' : ph === 2 ? '#fb923c' : baseCol;
  ctx.strokeStyle = ringCol;
  ctx.lineWidth = ph >= 3 ? 4.5 : ph === 2 ? 3.5 : 3;
  ctx.globalAlpha = 0.52 + Math.sin(time * (ph >= 3 ? 11 : 6)) * 0.22;
  ctx.beginPath(); ctx.ellipse(0, 48, 70, 23, 0, 0, Math.PI * 2); ctx.stroke();

  if (ph >= 2) {
    // Rotating arcane segments on Boss arena floor
    ctx.save();
    ctx.translate(0, 48);
    ctx.scale(1, 0.34);
    ctx.rotate(time * (ph >= 3 ? 2.4 : 1.25));
    ctx.strokeStyle = ph >= 3 ? '#f43f5e' : baseCol;
    ctx.lineWidth = 4;
    ctx.setLineDash([18, 12]);
    ctx.beginPath(); ctx.arc(0, 0, 82, 0, Math.PI * 2); ctx.stroke();
    ctx.rotate(-time * 2.1);
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 14]);
    ctx.strokeStyle = ph >= 3 ? '#fde047' : '#f8fafc';
    ctx.beginPath(); ctx.arc(0, 0, 62, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Orbiting elemental embers/sparks rising around Boss body
    const orbCnt = ph >= 3 ? 8 : 5;
    for (let i = 0; i < orbCnt; i++) {
      const a = time * (ph >= 3 ? 3.2 : 1.9) + (Math.PI * 2 / orbCnt) * i;
      const ox = Math.cos(a) * 66;
      const oy = 30 + Math.sin(a) * 16 - ((time * 36 + i * 19) % 44);
      ctx.fillStyle = ph >= 3 ? (i % 2 === 0 ? '#ef4444' : '#fde047') : baseCol;
      ctx.globalAlpha = 0.78;
      ctx.beginPath(); ctx.arc(ox, oy, ph >= 3 ? 4.2 : 3.2, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (bKey === 'bloodwolf') {
    const grd = ctx.createRadialGradient(0, -18, 12, 0, -18, 86);
    grd.addColorStop(0, 'rgba(244, 63, 94, 0.28)');
    grd.addColorStop(1, 'rgba(244, 63, 94, 0)');
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = grd;
    ctx.beginPath(); ctx.arc(0, -18, 86, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

const MOB_SPRITE_HEIGHTS = {
  slime: 44,
  goblin: 54,
  goblin_caravan: 58,
  bat: 50,
  skeleton: 56,
  skeleton_ally: 54,
  golem: 64,
  voidknight: 62
};

function drawMonster(ctx, e, time) {
  if (e.isTurret) { drawTurret(ctx, e, time); return; }

  ctx.save();
  ctx.translate(e.x, e.y);

  // Target aura ring under Lockdown / Seal mission mobs
  if (!e.isBoss && !e.isAlly && (e.ownerRoomId !== undefined && e.ownerRoomId !== null)) {
    const pulse = 1 + Math.sin(time * 9 + (e.id || 0)) * 0.08;
    ctx.save();
    ctx.strokeStyle = '#fb7185';
    ctx.fillStyle = 'rgba(244, 63, 94, 0.16)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 14, (e.r + 9) * pulse, (e.r + 9) * 0.42 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 1) Built-in Transparent Boss PNGs
  const bKey = e.isBoss ? (e.bossSprite || (e.mType === 'mimic' ? 'mimic_king' : e.mType)) : null;
  const bSprite = bKey && typeof SpriteMgr !== 'undefined' && SpriteMgr.bossSprites ? SpriteMgr.bossSprites[bKey] : null;
  if (bSprite && bSprite.complete && bSprite.naturalWidth > 0) {
    const hop = e.freeze > 0 ? 0 : Math.abs(Math.sin(time * 4.5 + e.id * 10)) * 6;
    const breathe = 1 + Math.sin(time * 3.8 + e.id) * 0.025;
    const targetH = bKey === 'slime_king' ? 148 : bKey === 'mimic_king' ? 152 : 164;
    const targetW = targetH * (bSprite.naturalWidth / bSprite.naturalHeight);
    drawBossPhaseAura(ctx, e, bKey, time);

    ctx.save();
    ctx.translate(0, -hop);
    ctx.scale((e.facing || 1) / breathe, breathe);
    if (e.phase >= 2) {
      ctx.shadowColor = e.phase >= 3 ? '#ef4444' : (BOSS_AURA_COLORS[bKey] || '#fb923c');
      ctx.shadowBlur = e.phase >= 3 ? 22 : 13;
    }
    if (e.hitFlash > 0) ctx.filter = 'brightness(2.2) saturate(0.25)';
    else if (e.freeze > 0) ctx.filter = 'hue-rotate(175deg) brightness(1.25)';
    ctx.drawImage(bSprite, -targetW / 2, -targetH + 54, targetW, targetH);
    ctx.filter = 'none';
    ctx.shadowBlur = 0;
    ctx.restore();
    ctx.restore();
    drawStatusOverlays(ctx, e, time, 2.6);
    return;
  }

  // 2) Built-in Transparent Mob / Summon PNGs
  const mobKey = !e.isBoss
    ? (e.isCaravan ? 'goblin_caravan' : (e.isAlly && (e.mType === 'skeleton' || e.mType === 'skeleton_archer')) ? 'skeleton_ally' : e.mType)
    : null;
  const mSprite = mobKey && typeof SpriteMgr !== 'undefined' && SpriteMgr.mobSprites ? SpriteMgr.mobSprites[mobKey] : null;
  if (mSprite && mSprite.complete && mSprite.naturalWidth > 0) {
    const s = e.isElite ? 1.38 : e.giant > 0 ? 1.45 : 1.0;
    const targetH = (MOB_SPRITE_HEIGHTS[mobKey] || 54) * s;
    const targetW = targetH * (mSprite.naturalWidth / mSprite.naturalHeight);
    const isBat = mobKey === 'bat';
    const isSlime = mobKey === 'slime';
    const hop = e.freeze > 0 ? 0 : isBat
      ? 6 + Math.sin(time * 9 + e.id * 10) * 5
      : Math.abs(Math.sin(time * 8 + e.id * 10)) * 4.5;
    const sqX = isSlime && e.freeze <= 0 ? 1 + Math.sin(time * 8 + e.id * 10) * 0.08 : 1;
    const tilt = (!isSlime && !isBat && e.freeze <= 0) ? Math.sin(time * 11 + e.id * 10) * 0.06 : 0;
    // goblin_caravan art faces left natively; all other sprites face 3/4 front-right
    const nativeDir = mobKey === 'goblin_caravan' ? -1 : 1;
    const flipX = (e.facing || 1) * nativeDir;

    ctx.fillStyle = 'rgba(10, 7, 20, 0.40)';
    ctx.beginPath(); ctx.ellipse(0, 16 * s, 16 * s, 6 * s, 0, 0, Math.PI * 2); ctx.fill();

    if (e.isElite || e.isCaravan || e.frenzy > 0) {
      const auraCol = e.isCaravan ? '#facc15' : e.frenzy > 0 ? '#a3e635' : '#f59e0b';
      ctx.save();
      ctx.translate(0, 16 * s);
      ctx.scale(1, 0.36);
      ctx.rotate(time * (e.isElite ? 2.6 : 1.8));
      ctx.strokeStyle = auraCol;
      ctx.lineWidth = 3.2 * s;
      ctx.setLineDash([14, 9]);
      ctx.globalAlpha = 0.72 + Math.sin(time * 7) * 0.2;
      ctx.beginPath(); ctx.arc(0, 0, 23 * s, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      if (e.isElite) {
        for (let k = 0; k < 3; k++) {
          const oa = time * 4.2 + (Math.PI * 2 / 3) * k;
          ctx.fillStyle = '#fde047';
          ctx.beginPath(); ctx.arc(Math.cos(oa) * 24 * s, Math.sin(oa) * 24 * s, 3.2, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
    }

    ctx.save();
    ctx.translate(0, -hop);
    ctx.scale(flipX * sqX, 1 / sqX);
    ctx.rotate(tilt);
    if (e.hitFlash > 0) ctx.filter = 'brightness(2.2) saturate(0.2)';
    else if (e.freeze > 0) ctx.filter = 'hue-rotate(175deg) brightness(1.25)';
    ctx.drawImage(mSprite, -targetW / 2, -targetH + 19 * s, targetW, targetH);
    ctx.filter = 'none';
    ctx.restore();
    ctx.restore();

    drawStatusOverlays(ctx, e, time, s);
    if (e.hp < e.maxHp || e.isAlly || e.isCaravan) {
      const bw = 38 * s;
      const by = e.y - targetH + 8 * s;
      ctx.fillStyle = INK; ctx.fillRect(e.x - bw / 2 - 1, by - 1, bw + 2, 7);
      ctx.fillStyle = e.isAlly ? '#4ade80' : e.isCaravan ? '#facc15' : '#ef4444';
      ctx.fillRect(e.x - bw / 2, by, bw * clamp(e.hp / e.maxHp, 0, 1), 5);
    }
    return;
  }

  const s = e.isBoss ? 2.6 : e.isElite ? 1.38 : 1.0;
  ctx.scale(s, s);
  ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.lineJoin = 'round';
  ctx.fillStyle = 'rgba(10, 7, 20, 0.36)'; ctx.beginPath(); ctx.ellipse(0, 15, 15, 5.5, 0, 0, Math.PI * 2); ctx.fill();
  if (e.isBoss && e.phase >= 2) { ctx.shadowColor = '#ef4444'; ctx.shadowBlur = 18; }

  const hop = e.freeze > 0 ? 0 : Math.abs(Math.sin(time * 7 + e.id * 10)) * 4.5;
  const flash = e.hitFlash > 0;
  ctx.translate(0, -hop);

  if (e.mType === 'mimic') {
    // Mimic King (Fanged Golden Chest Boss!)
    ctx.fillStyle = flash ? '#fff' : '#b45309';
    ctx.beginPath(); ctx.roundRect(-18, -14, 36, 26, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fbbf24'; ctx.fillRect(-18, -3, 36, 6); ctx.strokeRect(-18, -3, 36, 6);
    ctx.fillStyle = '#7f1d1d'; ctx.fillRect(-14, -8, 28, 10);
    ctx.fillStyle = '#fff';
    for (let t = -12; t <= 10; t += 6) {
      ctx.beginPath(); ctx.moveTo(t, -8); ctx.lineTo(t + 3, -1); ctx.lineTo(t + 6, -8); ctx.fill();
    }
    ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(-6, -11, 2.8, 0, Math.PI * 2); ctx.arc(6, -11, 2.8, 0, Math.PI * 2); ctx.fill();
  } else if (e.mType === 'bloodwolf') {
    // Bloodwolf Overlord
    ctx.fillStyle = flash ? '#fff' : '#450a0a';
    ctx.beginPath(); ctx.roundRect(-16, -8, 32, 22, 8); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-12, -8); ctx.lineTo(-16, -24); ctx.lineTo(-4, -14); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(12, -8); ctx.lineTo(16, -24); ctx.lineTo(4, -14); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -10, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f43f5e'; ctx.beginPath(); ctx.arc(-4.5, -11, 2.8, 0, Math.PI * 2); ctx.arc(4.5, -11, 2.8, 0, Math.PI * 2); ctx.fill();
  } else if (e.mType === 'frostgolem') {
    // Frost Dragon Emperor
    ctx.fillStyle = flash ? '#fff' : '#0284c7';
    ctx.beginPath(); ctx.roundRect(-16, -16, 32, 28, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#bae6fd';
    ctx.beginPath(); ctx.moveTo(-14, -14); ctx.lineTo(-24, -28); ctx.lineTo(-6, -18); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(14, -14); ctx.lineTo(24, -28); ctx.lineTo(6, -18); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e0f2fe'; ctx.fillRect(-8, -10, 5, 4); ctx.fillRect(3, -10, 5, 4);
  } else if (e.mType === 'slime') {
    const sq = e.freeze > 0 ? 1 : 1 + Math.sin(time * 7 + e.id * 10) * 0.1;
    ctx.scale(sq, 1 / sq);
    ctx.fillStyle = flash ? '#fff' : (e.isBoss ? '#facc15' : '#4ade80');
    ctx.beginPath(); ctx.moveTo(-15, 12); ctx.quadraticCurveTo(-16, -14, 0, -14); ctx.quadraticCurveTo(16, -14, 15, 12); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.ellipse(-6, -6, 4, 2.5, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(-5, 0, 2.4, 0, Math.PI * 2); ctx.arc(5, 0, 2.4, 0, Math.PI * 2); ctx.fill();
    if (e.isBoss) {
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath(); ctx.moveTo(-9, -13); ctx.lineTo(-10, -24); ctx.lineTo(-4, -18); ctx.lineTo(0, -26); ctx.lineTo(4, -18); ctx.lineTo(10, -24); ctx.lineTo(9, -13); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  } else if (e.mType === 'goblin') {
    ctx.fillStyle = flash ? '#fff' : (e.isCaravan ? '#facc15' : '#65a30d');
    ctx.beginPath(); ctx.roundRect(-9, -2, 18, 15, 5); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-11, -10); ctx.lineTo(-22, -15); ctx.lineTo(-10, -4); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(11, -10); ctx.lineTo(22, -15); ctx.lineTo(10, -4); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -10, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = e.isCaravan ? INK : '#facc15'; ctx.beginPath(); ctx.arc(-4, -10, 2.5, 0, Math.PI * 2); ctx.arc(4, -10, 2.5, 0, Math.PI * 2); ctx.fill();
    if (e.isCaravan) {
      // Gold sack on back!
      ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(-11, 2, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else {
      ctx.fillStyle = '#78350f'; ctx.fillRect(10, -18, 6, 20); ctx.strokeRect(10, -18, 6, 20);
    }
  } else if (e.mType === 'skeleton') {
    ctx.fillStyle = flash ? '#fff' : '#e2e8f0';
    ctx.beginPath(); ctx.roundRect(-8, -2, 16, 14, 4); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -12, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = e.isAlly ? (e.frenzy > 0 ? '#facc15' : '#4ade80') : '#ef4444';
    ctx.beginPath(); ctx.arc(-4, -12, 2.6, 0, Math.PI * 2); ctx.arc(4, -12, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = e.isAlly ? '#84cc16' : '#94a3b8'; ctx.fillRect(10, -22, 4, 22); ctx.strokeRect(10, -22, 4, 22);
  } else if (e.mType === 'bat') {
    const flap = e.freeze > 0 ? 0 : Math.sin(time * 16 + e.id * 10) * 10;
    ctx.fillStyle = flash ? '#fff' : '#7e22ce';
    ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(-24, -14 + flap); ctx.lineTo(-16, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(6, -4); ctx.lineTo(24, -14 + flap); ctx.lineTo(16, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -4, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(-4, -5, 2.5, 0, Math.PI * 2); ctx.arc(4, -5, 2.5, 0, Math.PI * 2); ctx.fill();
  } else if (e.mType === 'golem') {
    ctx.fillStyle = flash ? '#fff' : '#64748b';
    ctx.beginPath(); ctx.roundRect(-15, -16, 30, 28, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-7, -10, 5, 4); ctx.fillRect(2, -10, 5, 4); ctx.fillRect(-3, -2, 6, 8);
  } else {
    ctx.fillStyle = flash ? '#fff' : '#312e81';
    ctx.beginPath(); ctx.roundRect(-11, -6, 22, 20, 6); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -14, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f43f5e'; ctx.fillRect(-6, -15, 4, 3); ctx.fillRect(2, -15, 4, 3);
    ctx.fillStyle = '#c084fc';
    ctx.beginPath(); ctx.moveTo(-9, -20); ctx.lineTo(-16, -30); ctx.lineTo(-4, -23); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(9, -20); ctx.lineTo(16, -30); ctx.lineTo(4, -23); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();

  drawStatusOverlays(ctx, e, time, s);

  if (!e.isBoss && (e.hp < e.maxHp || e.isAlly)) {
    const bw = 36 * s;
    ctx.fillStyle = INK; ctx.fillRect(e.x - bw / 2 - 1, e.y - 28 * s - 1, bw + 2, 7);
    ctx.fillStyle = e.isAlly ? '#4ade80' : '#ef4444';
    ctx.fillRect(e.x - bw / 2, e.y - 28 * s, bw * clamp(e.hp / e.maxHp, 0, 1), 5);
  }
}

function drawStatusOverlays(ctx, e, time, s) {
  if (e.freeze > 0) {
    ctx.save(); ctx.fillStyle = 'rgba(56, 189, 248, 0.36)'; ctx.strokeStyle = '#bae6fd'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.roundRect(e.x - 19 * s, e.y - 22 * s, 38 * s, 38 * s, 8); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  if (e.stun > 0) {
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const a = time * 6 + i * 2.1;
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(e.x + Math.cos(a) * 16 * s, e.y - 28 * s + Math.sin(a) * 5, 3.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  if (e.burn > 0 || e.poison > 0 || e.bleed > 0 || e.armorBreak > 0) {
    let tags = '';
    if (e.armorBreak > 0) tags += '🛡️💥';
    if (e.burn > 0) tags += '🔥';
    if (e.poison > 0) tags += '☠️';
    if (e.bleed > 0) tags += '🩸';
    ctx.font = '12px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(tags, e.x, e.y - 34 * s);
  }
}

function drawProp(ctx, pr, time) {
  ctx.save(); ctx.translate(pr.x, pr.y);
  ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.lineJoin = 'round';
  ctx.fillStyle = 'rgba(10,7,20,0.3)'; ctx.beginPath(); ctx.ellipse(0, 6, 22, 8, 0, 0, Math.PI * 2); ctx.fill();

  if (pr.type === 'fountain') {
    ctx.fillStyle = '#94a3b8'; ctx.beginPath(); ctx.ellipse(0, 4, 38, 16, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.ellipse(0, 2, 30, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#bae6fd'; ctx.beginPath(); ctx.arc(0, -10 + Math.sin(time * 8) * 3, 7, 0, Math.PI * 2); ctx.fill();
  } else if (pr.type === 'tree') {
    ctx.fillStyle = '#78350f'; ctx.fillRect(-7, -22, 14, 28); ctx.strokeRect(-7, -22, 14, 28);
    ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.arc(0, -34, 24, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#4ade80'; ctx.beginPath(); ctx.arc(-7, -40, 12, 0, Math.PI * 2); ctx.fill();
  } else if (pr.type === 'pinetree') {
    ctx.fillStyle = '#78350f'; ctx.fillRect(-5, -14, 10, 20); ctx.strokeRect(-5, -14, 10, 20);
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath(); ctx.moveTo(0, -52); ctx.lineTo(20, -12); ctx.lineTo(-20, -12); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (pr.type === 'mushroom') {
    ctx.fillStyle = '#fef3c7'; ctx.fillRect(-6, -16, 12, 22); ctx.strokeRect(-6, -16, 12, 22);
    ctx.fillStyle = '#a855f7'; ctx.beginPath(); ctx.arc(0, -16, 20, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(-7, -24, 3.5, 0, Math.PI * 2); ctx.arc(6, -22, 4, 0, Math.PI * 2); ctx.fill();
  } else if (pr.type === 'cactus') {
    ctx.fillStyle = '#16a34a';
    ctx.beginPath(); ctx.roundRect(-8, -36, 16, 42, 8); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(-20, -24, 12, 8, 4); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(8, -28, 12, 8, 4); ctx.fill(); ctx.stroke();
  } else if (pr.type === 'crystal') {
    ctx.fillStyle = '#c084fc';
    ctx.beginPath(); ctx.moveTo(0, -36); ctx.lineTo(12, -10); ctx.lineTo(6, 6); ctx.lineTo(-8, 6); ctx.lineTo(-14, -14); ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else {
    ctx.fillStyle = '#64748b';
    ctx.beginPath(); ctx.moveTo(-20, 6); ctx.lineTo(-14, -14); ctx.lineTo(4, -18); ctx.lineTo(20, -6); ctx.lineTo(18, 6); ctx.closePath();
    ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

/* ==================== SPECIAL EVENT OBJECTS & AMBIENT WEATHER ==================== */
function drawPropSpriteIfReady(ctx, propKey, targetH, anchorOffsetY = 24, glowCol = null) {
  const img = typeof SpriteMgr !== 'undefined' && SpriteMgr.propSprites ? SpriteMgr.propSprites[propKey] : null;
  if (!img || !img.complete || !img.naturalWidth) return false;
  const w = targetH * (img.naturalWidth / img.naturalHeight);
  ctx.save();
  if (glowCol) { ctx.shadowColor = glowCol; ctx.shadowBlur = 14; }
  ctx.drawImage(img, -w / 2, -targetH + anchorOffsetY, w, targetH);
  ctx.restore();
  return true;
}

function drawSpecialEventObjects(ctx, game, time) {
  // 1. Cursed Monolith (always placed on combat maps as an interactive trigger, or active arena!)
  if (game.monolith) {
    const ml = game.monolith;
    ctx.save(); ctx.translate(ml.x, ml.y);
    if (!drawPropSpriteIfReady(ctx, 'cursed_monolith', 94, 24, ml.active ? '#f43f5e' : '#c084fc')) {
      ctx.fillStyle = ml.active ? '#7e22ce' : (ml.done ? '#475569' : '#312e81');
      ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-18, 16); ctx.lineTo(-12, -42); ctx.lineTo(0, -54); ctx.lineTo(12, -42); ctx.lineTo(18, 16); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = ml.active ? '#f43f5e' : (ml.done ? '#94a3b8' : '#c084fc');
      ctx.beginPath(); ctx.arc(0, -20, 7 + Math.sin(time * 6) * 2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.textAlign = 'center'; ctx.font = '800 12px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
    const lbl = ml.active ? `⛓️ Đấu Trường (${Math.ceil(ml.timer)}s)` : (ml.done ? '✓ Cột Đá Đã Phá' : '⛓️ Cột Đá Cổ [F]');
    ctx.strokeText(lbl, 0, -68); ctx.fillStyle = '#e9d5ff'; ctx.fillText(lbl, 0, -68);

    if (ml.active) {
      // 500px Energy Barrier Wall
      ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(0, 0, ml.radius, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(147, 51, 234, 0.08)'; ctx.fill();

      // 2 Rotating Laser Beams from Monolith Center!
      for (let i = 0; i < 2; i++) {
        const la = ml.laserAngle + i * Math.PI;
        ctx.strokeStyle = '#f43f5e'; ctx.lineWidth = 10; ctx.globalAlpha = 0.45;
        ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(Math.cos(la) * ml.radius, Math.sin(la) * ml.radius); ctx.stroke();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 3.5; ctx.globalAlpha = 0.95;
        ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(Math.cos(la) * ml.radius, Math.sin(la) * ml.radius); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  // 2. Devil's Bargain Shrine
  if (game.devilShrine) {
    const ds = game.devilShrine;
    ctx.save(); ctx.translate(ds.x, ds.y);
    ctx.fillStyle = 'rgba(185, 28, 28, 0.2)'; ctx.beginPath(); ctx.arc(0, 0, 42, 0, Math.PI * 2); ctx.fill();
    if (!drawPropSpriteIfReady(ctx, 'devil_shrine', 90, 24, '#ef4444')) {
      ctx.fillStyle = '#1c1917'; ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.roundRect(-20, -26, 40, 38, 6); ctx.fill(); ctx.stroke();
      ctx.font = '22px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('😈', 0, -2);
    }
    ctx.font = '800 12px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
    const t = ds.used ? '😈 Đã Ký Khế Ước' : '😈 Đền Giao Kèo Ác Quỷ [F]';
    ctx.strokeText(t, 0, -48); ctx.fillStyle = '#fca5a5'; ctx.fillText(t, 0, -48);
    ctx.restore();
  }

  // 3. Active Blood Moon Altar & Blood Gems
  const ev = game.activeEvent;
  if (ev && ev.type === 'bloodmoon' && ev.altar) {
    ctx.save(); ctx.translate(ev.altar.x, ev.altar.y);
    ctx.fillStyle = 'rgba(225, 29, 72, 0.25)'; ctx.beginPath(); ctx.arc(0, 0, 56, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f43f5e'; ctx.lineWidth = 3; ctx.stroke();
    if (!drawPropSpriteIfReady(ctx, 'blood_altar', 86, 22, '#f43f5e')) {
      ctx.fillStyle = '#4c0519'; ctx.strokeStyle = INK;
      ctx.beginPath(); ctx.roundRect(-22, -16, 44, 28, 6); ctx.fill(); ctx.stroke();
    }
    ctx.font = '800 13px Nunito'; ctx.textAlign = 'center'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
    const txt = ev.bossSpawned ? '🐺 HUYẾT LANG ĐÃ THỨC TỈNH!' : `🩸 Bàn Thờ Máu (${ev.gems}/20)`;
    ctx.strokeText(txt, 0, -44); ctx.fillStyle = '#fda4af'; ctx.fillText(txt, 0, -44);
    ctx.restore();
  }

  // 4. Void Meteor Storm Rift Crystals (Destructible!)
  if (ev && ev.type === 'meteor_storm' && ev.crystals) {
    for (const cr of ev.crystals) {
      if (cr.hp <= 0) continue;
      ctx.save(); ctx.translate(cr.x, cr.y);
      if (!drawPropSpriteIfReady(ctx, 'void_crystal', 78, 22, '#e879f9')) {
        ctx.fillStyle = '#c084fc'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
        ctx.shadowColor = '#e879f9'; ctx.shadowBlur = 14;
        ctx.beginPath(); ctx.moveTo(0, -38); ctx.lineTo(18, -8); ctx.lineTo(10, 16); ctx.lineTo(-10, 16); ctx.lineTo(-18, -8); ctx.closePath();
        ctx.fill(); ctx.stroke(); ctx.shadowBlur = 0;
      }
      ctx.fillStyle = INK; ctx.fillRect(-26, -56, 52, 7);
      ctx.fillStyle = '#e879f9'; ctx.fillRect(-25, -55, 50 * clamp(cr.hp / cr.maxHp, 0, 1), 5);
      ctx.restore();
    }
  }

  // 5. Treasure Caravan Exit Portal, Gold Coins & Giant Chest
  if (ev && ev.type === 'caravan') {
    if (ev.exitPortal) {
      drawPortal(ctx, ev.exitPortal.x, ev.exitPortal.y, '🚪 Cổng Thoát Goblin', true, '#facc15', time);
    }
    if (ev.chest && !ev.chest.opened) {
      ctx.save(); ctx.translate(ev.chest.x, ev.chest.y);
      if (!drawPropSpriteIfReady(ctx, 'giant_chest', 76, 22, '#fbbf24')) {
        ctx.fillStyle = '#d97706'; ctx.strokeStyle = INK; ctx.lineWidth = 2.8;
        ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 16;
        ctx.beginPath(); ctx.roundRect(-24, -18, 48, 34, 6); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fde047'; ctx.fillRect(-24, -4, 48, 7); ctx.strokeRect(-24, -4, 48, 7);
        ctx.shadowBlur = 0;
      }
      ctx.font = '800 13px Nunito'; ctx.textAlign = 'center'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
      ctx.strokeText('👑 Rương Khổng Lồ [F] (50% Bẫy Mimic!)', 0, -40);
      ctx.fillStyle = '#fef08a'; ctx.fillText('👑 Rương Khổng Lồ [F] (50% Bẫy Mimic!)', 0, -40);
      ctx.restore();
    }
  }

  // World Pickups (Blood Gems & Caravan Gold Coins)
  for (const pk of game.pickups) {
    ctx.save(); ctx.translate(pk.x, pk.y + Math.sin(time * 6 + pk.x) * 3);
    ctx.fillStyle = pk.kind === 'bloodgem' ? '#f43f5e' : '#facc15';
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, pk.kind === 'bloodgem' ? 8 : 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}

function drawWeatherScreen(ctx, mapDef, particles, w, h) {
  // Subtle biome color tint
  if (mapDef.tint) {
    ctx.fillStyle = mapDef.tint;
    ctx.fillRect(0, 0, w, h);
  }
  // Ambient biome particles in screen-space
  for (const pt of particles) {
    ctx.save();
    ctx.globalAlpha = pt.alpha;
    ctx.fillStyle = pt.color;
    if (mapDef.weather === 'leaves') {
      ctx.translate(pt.x, pt.y); ctx.rotate(pt.rot);
      ctx.beginPath(); ctx.ellipse(0, 0, pt.size * 1.4, pt.size * 0.7, 0, 0, Math.PI * 2); ctx.fill();
    } else if (mapDef.weather === 'sand') {
      ctx.fillRect(pt.x, pt.y, pt.size * 3.5, 1.8);
    } else {
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}

/* ==================== CO-OP TEAMMATE, DOWNED/REVIVE RING, CHAT BUBBLE & ARROWS ==================== */
function drawCoopHeroOverlay(ctx, x, y, name, hp, maxHp, downed, downedTimer, reviveProg, chatBubble, time) {
  ctx.save();
  ctx.translate(x, y);

  // Downed 25s bleedout circle & 2.5s Revive progress ring
  if (downed) {
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.35)'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(0, 0, 32, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(0, 0, 32, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(downedTimer / 25, 0, 1)); ctx.stroke();

    if (reviveProg > 0) {
      ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(0, 0, 40, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(reviveProg, 0, 1)); ctx.stroke();
    }

    ctx.textAlign = 'center'; ctx.font = '900 12px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
    const lbl = reviveProg > 0 ? `💚 Đang cứu ${Math.round(reviveProg * 100)}%` : `🩸 Trọng thương (${Math.ceil(downedTimer)}s) [Giữ F]`;
    ctx.strokeText(lbl, 0, -48); ctx.fillStyle = reviveProg > 0 ? '#86efac' : '#fda4af'; ctx.fillText(lbl, 0, -48);
  } else {
    // Teammate nameplate & HP bar
    const bw = 44;
    ctx.fillStyle = INK; ctx.fillRect(-bw / 2 - 1, -50, bw + 2, 7);
    ctx.fillStyle = '#38bdf8'; ctx.fillRect(-bw / 2, -49, bw * clamp(hp / (maxHp || 1), 0, 1), 5);
    ctx.textAlign = 'center'; ctx.font = '800 11px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
    ctx.strokeText(name, 0, -56); ctx.fillStyle = '#bae6fd'; ctx.fillText(name, 0, -56);
  }

  // 4-second Floating Chat / Tactical Ping Speech Bubble
  if (chatBubble && chatBubble.timer > 0) {
    const txt = chatBubble.text;
    ctx.font = '800 12px Nunito';
    const tw = Math.min(200, ctx.measureText(txt).width + 20);
    const by = downed ? -84 : -86;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.94)'; ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(-tw / 2, by, tw, 24, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fef08a'; ctx.textAlign = 'center';
    ctx.fillText(txt, 0, by + 16);
  }
  ctx.restore();
}

function drawOffscreenDownedArrows(ctx, camX, camY, w, h, downedList, time) {
  for (const d of downedList) {
    const sx = d.x - camX, sy = d.y - camY;
    if (sx > 30 && sx < w - 30 && sy > 30 && sy < h - 30) continue;
    const a = Math.atan2(sy - h / 2, sx - w / 2);
    const ax = clamp(w / 2 + Math.cos(a) * (w / 2 - 42), 36, w - 36);
    const ay = clamp(h / 2 + Math.sin(a) * (h / 2 - 42), 36, h - 36);
    ctx.save();
    ctx.translate(ax, ay);
    const pulse = 1 + Math.sin(time * 10) * 0.14;
    ctx.scale(pulse, pulse);
    ctx.rotate(a);
    ctx.fillStyle = '#ef4444'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-10, -10); ctx.lineTo(-5, 0); ctx.lineTo(-10, 10); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.rotate(-a);
    ctx.font = '900 11px Nunito'; ctx.textAlign = 'center'; ctx.fillStyle = '#fecaca';
    ctx.fillText(`🩸 ${d.name} (${Math.ceil(d.downedTimer)}s)`, 0, 22);
    ctx.restore();
  }
}

/* ==================== 2.5D TOP-DOWN 3/4 PROCEDURAL DUNGEON MAZE & ARENA ==================== */
const DUNGEON_BIOME_PALETTES = {
  1: { top: '#273822', topBevel: '#3c5733', face: '#5b6659', brick: '#444e44', crack: '#bef264', trim: '#facc15', vine: '#22c55e', rune: '#fde047' },
  2: { top: '#182420', topBevel: '#293e35', face: '#394148', brick: '#262b33', crack: '#86efac', trim: '#a855f7', glowA: '#84cc16', glowB: '#c084fc', rune: '#4ade80' },
  3: { top: '#704218', topBevel: '#9e6228', face: '#c2833a', brick: '#965c1f', crack: '#fed7aa', trim: '#fbbf24', rune: '#f59e0b' },
  4: { top: '#171112', topBevel: '#312022', face: '#2b2427', brick: '#1b1618', crack: '#f97316', magma: '#fb923c', lava: '#ef4444', rune: '#ef4444' },
  5: { top: '#dbeafe', topBevel: '#ffffff', face: '#2d6a94', brick: '#1b496e', snow: '#f0f9ff', iceHi: '#bae6fd', crack: '#e0f2fe', rune: '#38bdf8' },
  6: { top: '#140b24', topBevel: '#2a164a', face: '#22143d', brick: '#160b29', crack: '#e879f9', neon: '#c084fc', star: '#fef08a', rune: '#c084fc' }
};

const _wallPatternCache = {};
function getOptionalWallPattern(ctx, mapId) {
  if (_wallPatternCache[mapId] === false) return null;
  if (_wallPatternCache[mapId]) return _wallPatternCache[mapId];
  const img = (typeof SpriteMgr !== 'undefined' && SpriteMgr.wallSprites) ? SpriteMgr.wallSprites[mapId] : null;
  if (!img || !img.complete || !img.naturalWidth) return null;
  try {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0, 64, 64);
    const pat = ctx.createPattern(c, 'repeat');
    if (pat) { _wallPatternCache[mapId] = pat; return pat; }
  } catch (e) { _wallPatternCache[mapId] = false; }
  return null;
}

/** Draw Ground Shadows + Biome Hazards + Floor Markings (ALWAYS below characters & walls!) */
function drawDungeonFloorObjects(ctx, game, viewRect, time) {
  const dg = game.dungeon, ds = game.dungeonState;
  if (!dg || !ds) return;
  const pal = DUNGEON_BIOME_PALETTES[dg.mapId] || DUNGEON_BIOME_PALETTES[1];

  // 1. Soft 2.5D Wall Ground Drop Shadows on south & east floor contacts
  if (dg.wallRows) {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    for (const row of dg.wallRows) {
      if (viewRect && (row.baseY + 20 < viewRect.top || row.y > viewRect.bottom)) continue;
      for (const sf of row.southFaces) {
        if (viewRect && (sf.x + sf.w < viewRect.left || sf.x > viewRect.right)) continue;
        ctx.fillRect(sf.x, row.baseY, sf.w, 14);
      }
      for (const re of row.rightEdges) {
        if (viewRect && (re.x + 12 < viewRect.left || re.x > viewRect.right)) continue;
        ctx.fillRect(re.x, re.y + 4, 8, re.h);
      }
    }
    ctx.restore();
  }

  // 2. Biome Hazards (floor layer)
  if (dg.hazards) {
    for (const hz of dg.hazards) {
      if (hz.kind === 'bramble') {
        ctx.save(); ctx.fillStyle = 'rgba(22, 101, 52, 0.55)'; ctx.strokeStyle = '#14532d'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(hz.x - hz.w / 2, hz.y - hz.h / 2, hz.w, hz.h, 14); ctx.fill(); ctx.stroke(); ctx.restore();
      } else if (hz.kind === 'spikes') {
        ctx.save();
        ctx.fillStyle = hz.active ? 'rgba(239, 68, 68, 0.5)' : 'rgba(100, 116, 139, 0.35)';
        ctx.beginPath(); ctx.arc(hz.x, hz.y, hz.r, 0, Math.PI * 2); ctx.fill();
        if (hz.active) {
          ctx.fillStyle = '#e2e8f0';
          for (let i = 0; i < 6; i++) {
            const a = (Math.PI * 2 / 6) * i;
            ctx.beginPath(); ctx.moveTo(hz.x + Math.cos(a) * 18, hz.y + Math.sin(a) * 18); ctx.lineTo(hz.x + Math.cos(a) * 8 - 5, hz.y + Math.sin(a) * 8); ctx.lineTo(hz.x + Math.cos(a) * 8 + 5, hz.y + Math.sin(a) * 8); ctx.closePath(); ctx.fill();
          }
        }
        ctx.restore();
      } else if (hz.kind === 'mud') {
        ctx.save(); ctx.fillStyle = 'rgba(74, 4, 78, 0.42)'; ctx.strokeStyle = '#701a75'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(hz.x, hz.y, hz.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
      } else if (hz.kind === 'spore_bomb') {
        ctx.save(); ctx.fillStyle = hz.armed ? '#facc15' : '#84cc16'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(hz.x, hz.y, hz.armed ? 16 + Math.sin(time * 24) * 3 : 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
      } else if (hz.kind === 'lava_pool') {
        ctx.save();
        ctx.fillStyle = '#dc2626'; ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.roundRect(hz.x, hz.y, hz.w, hz.h, 16); ctx.fill(); ctx.stroke();
        if (hz.bridges) {
          for (const br of hz.bridges) {
            ctx.fillStyle = '#57534e'; ctx.strokeStyle = '#1c1917'; ctx.lineWidth = 3;
            ctx.fillRect(br.x, br.y, br.w, br.h); ctx.strokeRect(br.x, br.y, br.w, br.h);
          }
        }
        ctx.restore();
      } else if (hz.kind === 'ice_patch') {
        ctx.save(); ctx.fillStyle = 'rgba(186, 230, 253, 0.42)'; ctx.strokeStyle = '#bae6fd'; ctx.lineWidth = 2;
        if (hz.w) { ctx.fillRect(hz.x, hz.y, hz.w, hz.h); ctx.strokeRect(hz.x, hz.y, hz.w, hz.h); }
        else { ctx.beginPath(); ctx.arc(hz.x, hz.y, hz.r || 65, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
        ctx.restore();
      } else if (hz.kind === 'void_crack') {
        ctx.save(); ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 3; ctx.fillStyle = 'rgba(88, 28, 135, 0.5)';
        ctx.beginPath(); ctx.arc(hz.x, hz.y, hz.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
      }
    }
  }

  // 3. Boss Chamber ritual ring & floor boundary markers
  if (dg.bossPos && ds.bossRitualState === 'idle') {
    const bp = dg.bossPos, rm = dg.bossRoom;
    ctx.save();
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.5)'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.arc(bp.x, bp.y, 72, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    if (rm) {
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.22)'; ctx.lineWidth = 2;
      ctx.strokeRect(rm.x + 12, rm.y + 12, rm.w - 24, rm.h - 24);
    }
    ctx.restore();
  }
  if (game.bossCutscene && dg.bossPos) {
    const prog = clamp(game.bossCutscene.t / game.bossCutscene.dur, 0, 1);
    const bp = dg.bossPos;
    ctx.save(); ctx.translate(bp.x, bp.y);
    ctx.strokeStyle = pal.rune; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 0, 30 + prog * 185, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = pal.rune + '44';
    ctx.beginPath(); ctx.arc(0, 0, 26 + Math.sin(prog * 18) * 10, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

/**
 * Render one 2.5D horizontal wall row (Soul Knight / Enter the Gungeon 3/4 style):
 * - Top Cap with biome texture & crisp #14101f 2.5px outlines strictly on floor-facing sides
 * - 34px Front Vertical Face on southEdges where floor meets the wall below
 */
function drawDungeonWallRow25D(ctx, row, mapId, time, wallTex) {
  const pal = DUNGEON_BIOME_PALETTES[mapId] || DUNGEON_BIOME_PALETTES[1];
  const FACE_H = 34;
  const CELL_W = 40;
  ctx.save();

  // 1. Draw Top Cap spans for this row
  for (const tr of row.topRuns) {
    const topY = row.y - 6;
    const capH = 46;
    ctx.fillStyle = pal.top;
    ctx.fillRect(tr.x, topY, tr.w, capH);

    // Optional PNG texture overlay on Top Cap
    if (wallTex) {
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = wallTex;
      ctx.fillRect(tr.x, topY, tr.w, capH);
      ctx.restore();
    } else {
      // Crisp top stone/terrain grain per 40px tile
      ctx.fillStyle = pal.topBevel;
      for (let gx = tr.gx; gx < tr.gx + tr.cells; gx++) {
        const tx = gx * CELL_W;
        if ((gx + row.gy) % 3 === 0) ctx.fillRect(tx + 4, topY + 6, 18, 6);
        if (mapId === 5) {
          // Thick snow blanket patches on top cap
          ctx.fillStyle = pal.snow;
          ctx.fillRect(tx + 1, topY + 1, CELL_W - 2, 12);
          ctx.fillStyle = pal.topBevel;
        } else if (mapId === 6 && (gx * 7 + row.gy * 13) % 5 === 0) {
          ctx.fillStyle = pal.star;
          ctx.fillRect(tx + 14, topY + 14, 3, 3);
          ctx.fillStyle = pal.topBevel;
        }
      }
    }
  }

  // 2. Draw South-Facing 34px Vertical Wall Faces (ONLY where row below is walkable floor!)
  for (const sf of row.southFaces) {
    const fy = row.baseY - FACE_H;
    // Top cap overhang rim separating roof from vertical front face
    ctx.fillStyle = pal.topBevel;
    ctx.fillRect(sf.x, fy - 5, sf.w, 6);
    ctx.fillStyle = INK;
    ctx.fillRect(sf.x, fy, sf.w, 2.5);

    // Front Face Body
    ctx.fillStyle = wallTex || pal.face;
    ctx.fillRect(sf.x, fy + 2, sf.w, FACE_H - 2);

    // Procedural Biome 3/4 Architecture Detailing per 40px module
    for (let gx = sf.gx; gx < sf.gx + sf.cells; gx++) {
      const tx = gx * CELL_W;
      const hash = (gx * 73 + row.gy * 137) >>> 0;

      // Brick course mortar lines (when not covered cleanly by full PNG or as crisp ink accents)
      if (!wallTex) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(tx, fy + 16); ctx.lineTo(tx + CELL_W, fy + 16);
        const shiftX = (row.gy % 2 === 0 ? 12 : 26);
        ctx.moveTo(tx + shiftX, fy + 2); ctx.lineTo(tx + shiftX, fy + 16);
        ctx.moveTo(tx + ((shiftX + 20) % CELL_W), fy + 16); ctx.lineTo(tx + ((shiftX + 20) % CELL_W), row.baseY);
        ctx.stroke();

        // Shade alternate brick face
        if (hash % 3 === 0) {
          ctx.fillStyle = pal.brick;
          ctx.fillRect(tx + 3, fy + 18, 16, 12);
        }
      }

      if (mapId === 1) {
        // Ch.1: Emerald vines draping down face + wildflowers
        if (hash % 2 === 0) {
          ctx.fillStyle = pal.vine;
          ctx.beginPath();
          ctx.arc(tx + 10, fy + 5, 5, 0, Math.PI * 2);
          ctx.arc(tx + 18, fy + 8, 6, 0, Math.PI * 2);
          ctx.arc(tx + 14, fy + 16, 4.5, 0, Math.PI * 2);
          ctx.fill();
          if (hash % 4 === 0) {
            ctx.fillStyle = hash % 8 === 0 ? '#fde047' : '#f472b6';
            ctx.beginPath(); ctx.arc(tx + 16, fy + 9, 2.5, 0, Math.PI * 2); ctx.fill();
          }
        }
      } else if (mapId === 2) {
        // Ch.2: Twisted dark tree roots + glowing neon green & purple mushrooms
        ctx.strokeStyle = '#18141c'; ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(tx + 6, fy + 2); ctx.quadraticCurveTo(tx + 18, fy + 16, tx + 10, row.baseY);
        ctx.stroke();
        if (hash % 3 !== 0) {
          const mCol = hash % 2 === 0 ? pal.glowA : pal.glowB;
          const mx = tx + 24, my = fy + 21;
          ctx.fillStyle = '#d6d3d1'; ctx.fillRect(mx - 1.5, my, 3, 6);
          ctx.fillStyle = mCol;
          ctx.beginPath(); ctx.arc(mx, my, 5.5, Math.PI, 0); ctx.fill();
        }
      } else if (mapId === 3) {
        // Ch.3: Egyptian sandstone hieroglyphs + tarnished gold trim
        ctx.fillStyle = pal.trim;
        ctx.fillRect(tx + 2, fy + 3, CELL_W - 4, 3);
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 1.4;
        if (hash % 2 === 0) {
          ctx.strokeRect(tx + 14, fy + 10, 10, 12);
          ctx.beginPath(); ctx.moveTo(tx + 19, fy + 10); ctx.lineTo(tx + 19, fy + 26); ctx.stroke();
        } else {
          ctx.beginPath(); ctx.arc(tx + 20, fy + 18, 5, 0, Math.PI * 2); ctx.stroke();
        }
      } else if (mapId === 4) {
        // Ch.4: Glowing fiery orange-red magma cracks in black basalt
        const pulse = 0.65 + Math.sin(time * 4 + gx) * 0.3;
        ctx.strokeStyle = pal.magma; ctx.globalAlpha = pulse; ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(tx + 6, fy + 4); ctx.lineTo(tx + 18, fy + 15); ctx.lineTo(tx + 12, row.baseY - 2);
        if (hash % 2 === 0) { ctx.moveTo(tx + 18, fy + 15); ctx.lineTo(tx + 32, fy + 22); }
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (mapId === 5) {
        // Ch.5: Faceted icy blue crystal slabs + white snow lip + hanging icicles
        ctx.fillStyle = pal.iceHi;
        ctx.beginPath();
        ctx.moveTo(tx + 4, fy + 2); ctx.lineTo(tx + 14, fy + 2); ctx.lineTo(tx + 9, fy + 14); ctx.closePath();
        ctx.moveTo(tx + 24, fy + 2); ctx.lineTo(tx + 34, fy + 2); ctx.lineTo(tx + 29, fy + 17); ctx.closePath();
        ctx.fill();
        ctx.fillStyle = pal.snow;
        ctx.fillRect(tx, fy - 4, CELL_W, 7);
      } else if (mapId === 6) {
        // Ch.6: Fractured void stone + pulsing neon violet arcane runes
        const glow = 0.6 + Math.sin(time * 3.5 + gx * 0.9) * 0.35;
        ctx.strokeStyle = pal.neon; ctx.globalAlpha = glow; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(tx + 20, fy + 8); ctx.lineTo(tx + 29, fy + 17); ctx.lineTo(tx + 20, fy + 26); ctx.lineTo(tx + 11, fy + 17); ctx.closePath();
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    // Thick 2.5px Ink Outline at base floor boundary
    ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(sf.x, row.baseY); ctx.lineTo(sf.x + sf.w, row.baseY);
    ctx.stroke();
  }

  // 3. Exposed North / Left / Right Floor-Contact 2.5px Ink Borders
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (const ne of row.northEdges) {
    ctx.moveTo(ne.x, row.y - 6); ctx.lineTo(ne.x + ne.w, row.y - 6);
  }
  for (const le of row.leftEdges) {
    ctx.moveTo(le.x, le.y - 6); ctx.lineTo(le.x, le.y + le.h);
  }
  for (const re of row.rightEdges) {
    ctx.moveTo(re.x, re.y - 6); ctx.lineTo(re.x, re.y + re.h);
  }
  ctx.stroke();

  ctx.restore();
}

/**
 * Push all viewport-visible 2.5D Dungeon Wall Rows & Interactive Architecture Objects
 * into the Y-sorted renderList so Hero/Mobs/Pillars/Walls depth-sort realistically!
 */
function collectDungeonRenderables(ctx, game, renderList, viewRect, time) {
  const dg = game.dungeon, ds = game.dungeonState;
  if (!dg || !ds) return;
  const pal = DUNGEON_BIOME_PALETTES[dg.mapId] || DUNGEON_BIOME_PALETTES[1];
  const wallTex = getOptionalWallPattern(ctx, dg.mapId);

  // 1. 2.5D Wall Rows (viewport-culled for 60 FPS on 4480x4480 maps)
  if (dg.wallRows) {
    for (const row of dg.wallRows) {
      if (viewRect && (row.baseY + 20 < viewRect.top || row.y - 16 > viewRect.bottom)) continue;
      renderList.push({
        y: row.baseY - 1,
        fn: () => drawDungeonWallRow25D(ctx, row, dg.mapId, time, wallTex)
      });
    }
  } else if (dg.wallBlocks) {
    for (const wb of dg.wallBlocks) {
      renderList.push({
        y: wb.y + wb.h,
        fn: () => {
          ctx.fillStyle = pal.face; ctx.fillRect(wb.x, wb.y, wb.w, wb.h);
          ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.strokeRect(wb.x, wb.y, wb.w, wb.h);
        }
      });
    }
  }

  // 2. Cracked Secret Walls (styled to match 2.5D wall)
  if (dg.secretWalls) {
    for (const sw of dg.secretWalls) {
      if (sw.opened) continue;
      renderList.push({
        y: sw.y + sw.h,
        fn: () => {
          ctx.save();
          ctx.fillStyle = pal.top; ctx.fillRect(sw.x, sw.y, sw.w, sw.h);
          ctx.fillStyle = pal.face; ctx.fillRect(sw.x, sw.y + sw.h - Math.min(34, sw.h), sw.w, Math.min(34, sw.h));
          ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.strokeRect(sw.x, sw.y, sw.w, sw.h);
          ctx.strokeStyle = pal.crack; ctx.globalAlpha = 0.65 + Math.sin(time * 4) * 0.25; ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.moveTo(sw.cx - 14, sw.cy - 12); ctx.lineTo(sw.cx - 2, sw.cy); ctx.lineTo(sw.cx + 12, sw.cy - 8);
          ctx.moveTo(sw.cx - 2, sw.cy); ctx.lineTo(sw.cx + 6, sw.cy + 14);
          ctx.stroke();
          ctx.restore();
        }
      });
    }
  }

  // 3. Lockdown Rune Barriers
  if (dg.lockdownGates) {
    for (const g of dg.lockdownGates) {
      if (!ds.lockedRooms[g.roomId]) continue;
      renderList.push({
        y: g.y + g.h,
        fn: () => {
          ctx.save();
          ctx.fillStyle = 'rgba(244, 63, 94, 0.42)'; ctx.strokeStyle = '#fb7185'; ctx.lineWidth = 3;
          ctx.fillRect(g.x, g.y, g.w, g.h); ctx.strokeRect(g.x, g.y, g.w, g.h);
          ctx.restore();
        }
      });
    }
  }

  // 4. Shortcut Gate & Lever
  if (dg.shortcutGate && !dg.shortcutGate.opened) {
    const sg = dg.shortcutGate;
    renderList.push({
      y: sg.y + sg.h,
      fn: () => {
        ctx.save();
        ctx.fillStyle = '#334155'; ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 3;
        ctx.fillRect(sg.x, sg.y, sg.w, sg.h); ctx.strokeRect(sg.x, sg.y, sg.w, sg.h);
        ctx.restore();
      }
    });
  }
  if (dg.shortcutLever) {
    const lv = dg.shortcutLever;
    renderList.push({
      y: lv.y + 8,
      fn: () => {
        ctx.save(); ctx.translate(lv.x, lv.y);
        ctx.fillStyle = '#475569'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
        ctx.fillRect(-14, -4, 28, 12); ctx.strokeRect(-14, -4, 28, 12);
        ctx.strokeStyle = lv.pulled ? '#4ade80' : '#fbbf24'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(lv.pulled ? 12 : -12, -24); ctx.stroke();
        ctx.fillStyle = lv.pulled ? '#22c55e' : '#ef4444'; ctx.beginPath(); ctx.arc(lv.pulled ? 12 : -12, -24, 6, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    });
  }

  // 5. 3-Chain Boss Door
  if (dg.bossDoor) {
    const bd = dg.bossDoor;
    const locked = !bd.unlocked || bd.arenaLocked;
    if (locked) {
      renderList.push({
        y: bd.y + bd.h,
        fn: () => {
          ctx.save();
          ctx.fillStyle = bd.arenaLocked ? 'rgba(220, 38, 38, 0.45)' : 'rgba(15, 23, 42, 0.88)';
          ctx.strokeStyle = bd.arenaLocked ? '#ef4444' : '#fbbf24'; ctx.lineWidth = 3.5;
          ctx.fillRect(bd.x, bd.y, bd.w, bd.h); ctx.strokeRect(bd.x, bd.y, bd.w, bd.h);
          const brokenCount = (ds.brokenSeals || []).filter(Boolean).length;
          ctx.textAlign = 'center'; ctx.font = '900 12px Nunito'; ctx.fillStyle = '#fef08a';
          ctx.fillText(bd.arenaLocked ? '⚔️ Đang Chiến Boss!' : `🔒 Cổng Boss (${brokenCount}/3)`, bd.cx, bd.cy - 10);
          ctx.restore();
        }
      });
    }
  }

  // 6. Seal Pillars
  if (dg.sealPillars) {
    for (const sp of dg.sealPillars) {
      renderList.push({
        y: sp.y + 14,
        fn: () => {
          ctx.save(); ctx.translate(sp.x, sp.y);
          ctx.fillStyle = sp.broken ? '#334155' : '#4c1d95'; ctx.strokeStyle = sp.broken ? '#64748b' : '#c084fc'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.roundRect(-18, -32, 36, 48, 8); ctx.fill(); ctx.stroke();
          ctx.fillStyle = sp.broken ? '#475569' : '#fde047';
          ctx.beginPath(); ctx.arc(0, -14 + Math.sin(time * 4) * 3, 9, 0, Math.PI * 2); ctx.fill();
          ctx.textAlign = 'center'; ctx.font = '800 11px Nunito'; ctx.fillStyle = sp.broken ? '#94a3b8' : '#fef08a';
          ctx.fillText(sp.broken ? '✓ Phong Ấn Đã Vỡ' : `🔮 Phong Ấn ${sp.index + 1}/3`, 0, 32);
          ctx.restore();
        }
      });
    }
  }

  // 7. Campfire Checkpoint
  if (dg.campfire) {
    const cf = dg.campfire;
    renderList.push({
      y: cf.y + 8,
      fn: () => {
        ctx.save(); ctx.translate(cf.x, cf.y);
        if (cf.lit) {
          ctx.fillStyle = 'rgba(251, 146, 60, 0.16)'; ctx.beginPath(); ctx.arc(0, 0, 125, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#57534e'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
        for (let k = 0; k < 5; k++) { const a = (Math.PI * 2 / 5) * k; ctx.beginPath(); ctx.arc(Math.cos(a) * 14, Math.sin(a) * 10 + 4, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
        if (cf.lit) {
          ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.arc(0, -4 + Math.sin(time * 14) * 2, 13, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(0, -2, 7, 0, Math.PI * 2); ctx.fill();
        }
        ctx.textAlign = 'center'; ctx.font = '800 11px Nunito'; ctx.fillStyle = cf.lit ? '#fde047' : '#fed7aa';
        ctx.fillText(cf.lit ? '🔥 Lửa Trại (Điểm Lưu)' : '🔥 Lửa Trại [F]', 0, 28);
        ctx.restore();
      }
    });
  }

  // 8. Secret Ancient Steles & Chests
  if (dg.secretSteles) {
    for (const stObj of dg.secretSteles) {
      renderList.push({
        y: stObj.y + 14,
        fn: () => {
          ctx.save(); ctx.translate(stObj.x, stObj.y);
          ctx.fillStyle = stObj.claimed ? '#334155' : '#1e1b4b'; ctx.strokeStyle = stObj.claimed ? '#64748b' : '#fde047'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.roundRect(-18, -36, 36, 52, 6); ctx.fill(); ctx.stroke();
          ctx.textAlign = 'center'; ctx.font = '900 12px Nunito'; ctx.fillStyle = stObj.claimed ? '#94a3b8' : '#fde047';
          ctx.fillText(stObj.claimed ? '🪨 Bia Đá (Đã Nhận)' : '✨ Bia Cổ (+1 SP) [F]', 0, 34);
          ctx.restore();
        }
      });
    }
  }
  if (dg.chests) {
    for (const ch of dg.chests) {
      renderList.push({
        y: ch.y + 10,
        fn: () => {
          ctx.save(); ctx.translate(ch.x, ch.y);
          ctx.fillStyle = ch.opened ? '#475569' : '#d97706'; ctx.strokeStyle = ch.opened ? '#64748b' : '#fef08a'; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.roundRect(-16, -12, 32, 24, 5); ctx.fill(); ctx.stroke();
          ctx.textAlign = 'center'; ctx.font = '800 11px Nunito'; ctx.fillStyle = '#fde047';
          if (!ch.opened) ctx.fillText('🧰 Rương [F]', 0, 26);
          ctx.restore();
        }
      });
    }
  }

  // 9. Boss Ritual Altar Object (when idle)
  if (dg.bossPos && ds.bossRitualState === 'idle') {
    const bp = dg.bossPos;
    renderList.push({
      y: bp.y + 12,
      fn: () => {
        ctx.save(); ctx.translate(bp.x, bp.y);
        ctx.fillStyle = pal.rune; ctx.strokeStyle = INK; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, Math.sin(time * 3.5) * 6, 20, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.textAlign = 'center'; ctx.font = '900 13px Nunito'; ctx.fillStyle = '#fecaca';
        const ritualLabel = dg.mapId === 1 ? '🗿 Tượng Thần [F]' : dg.mapId === 2 ? '🍄 Kén Nấm Đỏ [F]' : dg.mapId === 3 ? '🏺 Quách Vua [F]' : dg.mapId === 4 ? '🔥 Đỉnh Dung Nham [F]' : dg.mapId === 5 ? '❄️ Khối Băng Cổ [F]' : '🕳️ Lõi Hư Không [F]';
        ctx.fillText(ritualLabel, 0, 42);
        ctx.restore();
      }
    });
  }

  // 10. Boss Arena Stone Pillars & Ch.5 Ice Crystals
  if (dg.arenaPillars) {
    for (let i = 0; i < dg.arenaPillars.length; i++) {
      const pl = dg.arenaPillars[i];
      const intact = ds.arenaPillars ? ds.arenaPillars[i] : pl.intact;
      renderList.push({
        y: pl.y + (intact ? 16 : -999),
        fn: () => {
          ctx.save(); ctx.translate(pl.x, pl.y);
          if (intact) {
            ctx.fillStyle = 'rgba(0,0,0,0.34)'; ctx.beginPath(); ctx.ellipse(0, 18, pl.r + 8, 12, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = pal.face; ctx.strokeStyle = INK; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.roundRect(-pl.r, -28, pl.r * 2, 46, 12); ctx.fill(); ctx.stroke();
            ctx.fillStyle = pal.topBevel; ctx.beginPath(); ctx.ellipse(0, -24, pl.r, 16, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          } else {
            ctx.fillStyle = 'rgba(71, 85, 105, 0.45)';
            ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
        }
      });
    }
  }
  if (dg.iceCrystals && dg.iceCrystals.length > 0) {
    for (let i = 0; i < dg.iceCrystals.length; i++) {
      const ic = dg.iceCrystals[i];
      const hp = ds.iceCrystalsHp ? ds.iceCrystalsHp[i] : ic.hp;
      if (hp <= 0) continue;
      renderList.push({
        y: ic.y + 12,
        fn: () => {
          ctx.save(); ctx.translate(ic.x, ic.y);
          ctx.fillStyle = '#38bdf8'; ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(0, -28); ctx.lineTo(18, 0); ctx.lineTo(0, 22); ctx.lineTo(-18, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.textAlign = 'center'; ctx.font = '800 11px Nunito'; ctx.fillStyle = '#e0f2fe';
          ctx.fillText(`❄️ Pha Lê (${hp}/3)`, 0, 38);
          ctx.restore();
        }
      });
    }
  }
}

/** Standalone helper preserved for compatibility / non-sorted quick draws */
function drawDungeonWorld(ctx, game, time) {
  drawDungeonFloorObjects(ctx, game, null, time);
  const rl = [];
  collectDungeonRenderables(ctx, game, rl, null, time);
  rl.sort((a, b) => a.y - b.y);
  for (const r of rl) r.fn();
}

function drawDungeonForeground(ctx, game, time) {
  const dg = game.dungeon, ds = game.dungeonState;
  if (!dg || !ds) return;

  if (game.bossUlt) {
    const bu = game.bossUlt;
    const prog = clamp(bu.t / bu.chargeDur, 0, 1);
    ctx.save();
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.75)'; ctx.lineWidth = 5;
    ctx.fillStyle = 'rgba(239, 68, 68, 0.12)';
    ctx.beginPath(); ctx.arc(bu.bx, bu.by, 560, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(bu.bx, bu.by, 560 * prog, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(239, 68, 68, 0.25)'; ctx.fill();

    if (dg.arenaPillars) {
      for (let i = 0; i < dg.arenaPillars.length; i++) {
        if (ds.arenaPillars && !ds.arenaPillars[i]) continue;
        const pl = dg.arenaPillars[i];
        const a = Math.atan2(pl.y - bu.by, pl.x - bu.bx);
        const span = 0.28;
        ctx.fillStyle = 'rgba(56, 189, 248, 0.34)';
        ctx.beginPath();
        ctx.moveTo(pl.x, pl.y);
        ctx.arc(pl.x, pl.y, 175, a - span, a + span);
        ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
  }
}

/** Small red screen-edge arrows pointing directly to remaining offscreen Lockdown / Seal enemies */
function drawOffscreenLockdownArrows(ctx, camXCenter, camYCenter, w, h, zm, mobList, time) {
  if (!mobList || mobList.length === 0) return;
  for (const m of mobList) {
    const sx = w / 2 + (m.x - camXCenter) * zm;
    const sy = h / 2 + (m.y - camYCenter) * zm;
    if (sx > 28 && sx < w - 28 && sy > 28 && sy < h - 28) continue;
    const a = Math.atan2(sy - h / 2, sx - w / 2);
    const ax = clamp(w / 2 + Math.cos(a) * (w / 2 - 34), 28, w - 28);
    const ay = clamp(h / 2 + Math.sin(a) * (h / 2 - 34), 28, h - 28);
    ctx.save();
    ctx.translate(ax, ay);
    const pulse = 1 + Math.sin(time * 12) * 0.14;
    ctx.scale(pulse, pulse);
    ctx.rotate(a);
    ctx.fillStyle = '#ef4444'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-7, -7); ctx.lineTo(-4, 0); ctx.lineTo(-7, 7); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}

function drawDungeonMinimap(mc, game) {
  const dg = game.dungeon, ds = game.dungeonState, m = game.currentMap;
  if (!dg || !ds) return;
  const sx = 144 / m.w, sy = 144 / m.h;
  mc.fillStyle = '#07050f'; mc.fillRect(0, 0, 144, 144);

  if (dg.corridors) {
    for (const cor of dg.corridors) {
      const aDisc = ds.discoveredRooms[cor.roomA], bDisc = ds.discoveredRooms[cor.roomB];
      if (!aDisc && !bDisc) continue;
      if (cor.kind === 'secret') {
        const sw = dg.secretWalls && dg.secretWalls.find(w => w.roomId === cor.roomA || w.roomId === cor.roomB);
        if (sw && !sw.opened && !(ds.openedSecretWalls && ds.openedSecretWalls[sw.id])) continue;
      }
      mc.fillStyle = '#334155';
      mc.fillRect(cor.x * sx, cor.y * sy, Math.max(2, cor.w * sx), Math.max(2, cor.h * sy));
    }
  }

  for (const rm of dg.rooms) {
    const disc = !!ds.discoveredRooms[rm.id];
    if (rm.secret && !disc) continue;
    mc.fillStyle = disc ? (m.ground || '#1e293b') : '#141122';
    mc.strokeStyle = disc ? '#64748b' : '#1e1b2e';
    mc.lineWidth = 1;
    mc.fillRect(rm.x * sx, rm.y * sy, Math.max(3, rm.w * sx), Math.max(3, rm.h * sy));
    if (disc) {
      mc.strokeRect(rm.x * sx, rm.y * sy, Math.max(3, rm.w * sx), Math.max(3, rm.h * sy));
      const meta = (typeof DungeonGen !== 'undefined' && DungeonGen.ROOM_TYPE_META[rm.type]) || null;
      if (meta && meta.icon) {
        mc.font = '9px sans-serif'; mc.textAlign = 'center'; mc.fillStyle = meta.color || '#fff';
        mc.fillText(meta.icon, rm.cx * sx, rm.cy * sy + 3);
      }
    }
  }

  if (dg.sealPillars) {
    for (const sp of dg.sealPillars) {
      if (!sp.broken && ds.discoveredRooms[sp.roomId]) {
        mc.fillStyle = '#fbbf24'; mc.beginPath(); mc.arc(sp.x * sx, sp.y * sy, 3.2, 0, Math.PI * 2); mc.fill();
      }
    }
  }
  if (dg.campfire) { mc.fillStyle = dg.campfire.lit ? '#f97316' : '#fdba74'; mc.fillRect(dg.campfire.x * sx - 2, dg.campfire.y * sy - 2, 4, 4); }
  if (dg.bossPos) { mc.fillStyle = '#ef4444'; mc.beginPath(); mc.arc(dg.bossPos.x * sx, dg.bossPos.y * sy, 3.8, 0, Math.PI * 2); mc.fill(); }

  if (NetMgr.isCoop()) {
    const mates = NetMgr.isHost()
      ? [...game.coopPlayers.values()]
      : [...NetInterpolator.getRemotePlayers().values()].filter(rp => rp.id !== NetMgr.getLocalId());
    for (const tm of mates) {
      mc.fillStyle = tm.downed ? '#f43f5e' : '#22d3ee';
      mc.beginPath(); mc.arc(tm.x * sx, tm.y * sy, 3, 0, Math.PI * 2); mc.fill();
    }
  }
  mc.fillStyle = '#fde047'; mc.beginPath(); mc.arc(game.p.x * sx, game.p.y * sy, 3.5, 0, Math.PI * 2); mc.fill();
}
