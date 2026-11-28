/* ============================================================================
   2D CARTOON RENDERER v5 — 7 INSTANCED MAPS, NATURAL BORDERS, PORTALS, 5 NPCS & 5 EVENTS
   ============================================================================ */
const MapPatterns = {};

function buildMapPatterns(mainCtx) {
  MAPS.forEach(m => {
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

  // Outer runic circle
  const pulse = Math.sin(time * 4) * 5;
  ctx.fillStyle = unlocked ? (color + '33') : 'rgba(127, 29, 29, 0.32)';
  ctx.beginPath(); ctx.arc(0, 0, 48 + pulse * 0.5, 0, Math.PI * 2); ctx.fill();

  ctx.strokeStyle = unlocked ? color : '#ef4444';
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 8]);
  ctx.save(); ctx.rotate(time * (unlocked ? 1.4 : 0.25));
  ctx.beginPath(); ctx.arc(0, 0, 46, 0, Math.PI * 2); ctx.stroke();
  ctx.restore(); ctx.setLineDash([]);

  // Swirling inner vortex
  const grd = ctx.createRadialGradient(0, 0, 4, 0, 0, 38);
  if (unlocked) {
    grd.addColorStop(0, '#ffffff'); grd.addColorStop(0.5, color); grd.addColorStop(1, 'rgba(0,0,0,0)');
  } else {
    grd.addColorStop(0, '#450a0a'); grd.addColorStop(0.6, '#991b1b'); grd.addColorStop(1, 'rgba(0,0,0,0)');
  }
  ctx.fillStyle = grd;
  ctx.beginPath(); ctx.arc(0, 0, 36, 0, Math.PI * 2); ctx.fill();

  // Iron Chains + Padlock if LOCKED!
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

  // Labels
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
  ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.beginPath(); ctx.arc(0, 0, 64, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, 56, 0, Math.PI * 2); ctx.stroke();

  // Floating glowing crystal obelisk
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
function drawNPCVisual(ctx, npcId, x, y, time, scale = 1, marker = null) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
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

  if (customSprite === 'inferno_blade' && SpriteMgr.weaponSprites.inferno_blade) {
    const img = SpriteMgr.weaponSprites.inferno_blade;
    ctx.shadowColor = '#f97316'; ctx.shadowBlur = 16;
    ctx.rotate(-Math.PI * 0.25);
    ctx.drawImage(img, -28, -56, 58, 58);
    ctx.restore();
    return;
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
  ctx.lineWidth = 2.4; ctx.strokeStyle = INK;
  ctx.fillStyle = 'rgba(10,7,20,0.4)'; ctx.beginPath(); ctx.ellipse(0, 14, 18, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#475569'; ctx.beginPath(); ctx.roundRect(-14, -4, 28, 16, 5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(0, -10, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  const pulse = 4 + Math.sin(time * 12) * 1.2;
  ctx.fillStyle = '#22d3ee';
  ctx.beginPath(); ctx.arc(Math.cos(sm.aim || 0) * 5, -10 + Math.sin(sm.aim || 0) * 5, pulse, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  const bw = 34;
  ctx.fillStyle = INK; ctx.fillRect(sm.x - bw / 2 - 1, sm.y - 30, bw + 2, 6);
  ctx.fillStyle = '#38bdf8'; ctx.fillRect(sm.x - bw / 2, sm.y - 29, bw * clamp(sm.life / 20, 0, 1), 4);
}

function drawMonster(ctx, e, time) {
  if (e.isTurret) { drawTurret(ctx, e, time); return; }

  ctx.save();
  ctx.translate(e.x, e.y);

  // Built-in Transparent Boss PNGs
  const bSprite = e.isBoss && e.bossSprite ? SpriteMgr.bossSprites[e.bossSprite] : null;
  if (bSprite && bSprite.complete && bSprite.naturalWidth > 0) {
    const hop = Math.abs(Math.sin(time * 4.5 + e.id * 10)) * 6;
    const targetH = 158;
    const targetW = targetH * (bSprite.naturalWidth / bSprite.naturalHeight);
    ctx.fillStyle = 'rgba(10, 7, 20, 0.5)'; ctx.beginPath(); ctx.ellipse(0, 48, 54, 18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = e.phase >= 2 ? '#ef4444' : (e.bossSprite === 'treant' ? '#4ade80' : '#fb923c');
    ctx.lineWidth = 4; ctx.globalAlpha = 0.55 + Math.sin(time * 6) * 0.2;
    ctx.beginPath(); ctx.ellipse(0, 48, 66, 22, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.translate(0, -hop);
    if (e.hitFlash > 0) ctx.filter = 'brightness(2.2) saturate(0.25)';
    else if (e.freeze > 0) ctx.filter = 'hue-rotate(175deg) brightness(1.25)';
    ctx.drawImage(bSprite, -targetW / 2, -targetH + 54, targetW, targetH);
    ctx.filter = 'none';
    ctx.restore();
    drawStatusOverlays(ctx, e, time, 2.6);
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
function drawSpecialEventObjects(ctx, game, time) {
  // 1. Cursed Monolith (always placed on combat maps as an interactive trigger, or active arena!)
  if (game.monolith) {
    const ml = game.monolith;
    ctx.save(); ctx.translate(ml.x, ml.y);
    ctx.fillStyle = ml.active ? '#7e22ce' : (ml.done ? '#475569' : '#312e81');
    ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(-18, 16); ctx.lineTo(-12, -42); ctx.lineTo(0, -54); ctx.lineTo(12, -42); ctx.lineTo(18, 16); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = ml.active ? '#f43f5e' : (ml.done ? '#94a3b8' : '#c084fc');
    ctx.beginPath(); ctx.arc(0, -20, 7 + Math.sin(time * 6) * 2, 0, Math.PI * 2); ctx.fill();
    ctx.textAlign = 'center'; ctx.font = '800 12px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
    const lbl = ml.active ? `⛓️ Đấu Trường (${Math.ceil(ml.timer)}s)` : (ml.done ? '✓ Cột Đá Đã Phá' : '⛓️ Cột Đá Cổ [F]');
    ctx.strokeText(lbl, 0, -62); ctx.fillStyle = '#e9d5ff'; ctx.fillText(lbl, 0, -62);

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
    ctx.fillStyle = '#1c1917'; ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.roundRect(-20, -26, 40, 38, 6); ctx.fill(); ctx.stroke();
    ctx.font = '22px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('😈', 0, -2);
    ctx.font = '800 12px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
    const t = ds.used ? '😈 Đã Ký Khế Ước' : '😈 Đền Giao Kèo Ác Quỷ [F]';
    ctx.strokeText(t, 0, -36); ctx.fillStyle = '#fca5a5'; ctx.fillText(t, 0, -36);
    ctx.restore();
  }

  // 3. Active Blood Moon Altar & Blood Gems
  const ev = game.activeEvent;
  if (ev && ev.type === 'bloodmoon' && ev.altar) {
    ctx.save(); ctx.translate(ev.altar.x, ev.altar.y);
    ctx.fillStyle = 'rgba(225, 29, 72, 0.25)'; ctx.beginPath(); ctx.arc(0, 0, 56, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f43f5e'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#4c0519'; ctx.strokeStyle = INK;
    ctx.beginPath(); ctx.roundRect(-22, -16, 44, 28, 6); ctx.fill(); ctx.stroke();
    ctx.font = '800 13px Nunito'; ctx.textAlign = 'center'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
    const txt = ev.bossSpawned ? '🐺 HUYẾT LANG ĐÃ THỨC TỈNH!' : `🩸 Bàn Thờ Máu (${ev.gems}/20)`;
    ctx.strokeText(txt, 0, -28); ctx.fillStyle = '#fda4af'; ctx.fillText(txt, 0, -28);
    ctx.restore();
  }

  // 4. Void Meteor Storm Rift Crystals (Destructible!)
  if (ev && ev.type === 'meteor_storm' && ev.crystals) {
    for (const cr of ev.crystals) {
      if (cr.hp <= 0) continue;
      ctx.save(); ctx.translate(cr.x, cr.y);
      ctx.fillStyle = '#c084fc'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
      ctx.shadowColor = '#e879f9'; ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.moveTo(0, -38); ctx.lineTo(18, -8); ctx.lineTo(10, 16); ctx.lineTo(-10, 16); ctx.lineTo(-18, -8); ctx.closePath();
      ctx.fill(); ctx.stroke(); ctx.shadowBlur = 0;
      ctx.fillStyle = INK; ctx.fillRect(-26, -50, 52, 7);
      ctx.fillStyle = '#e879f9'; ctx.fillRect(-25, -49, 50 * clamp(cr.hp / cr.maxHp, 0, 1), 5);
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
      ctx.fillStyle = '#d97706'; ctx.strokeStyle = INK; ctx.lineWidth = 2.8;
      ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 16;
      ctx.beginPath(); ctx.roundRect(-24, -18, 48, 34, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fde047'; ctx.fillRect(-24, -4, 48, 7); ctx.strokeRect(-24, -4, 48, 7);
      ctx.shadowBlur = 0;
      ctx.font = '800 13px Nunito'; ctx.textAlign = 'center'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
      ctx.strokeText('👑 Rương Khổng Lồ [F] (50% Bẫy Mimic!)', 0, -28);
      ctx.fillStyle = '#fef08a'; ctx.fillText('👑 Rương Khổng Lồ [F] (50% Bẫy Mimic!)', 0, -28);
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
