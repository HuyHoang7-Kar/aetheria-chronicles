/* ============================================================================
   2D CARTOON RENDERER — BIOME TILES, 12 HEROES, BOSS SPRITES, MYTHIC WEAPONS & FX
   ============================================================================ */
const BiomePatterns = {};

function buildBiomePatterns(mainCtx) {
  BIOMES.forEach(b => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = b.ground;
    g.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 16; i++) {
      g.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
      g.beginPath();
      g.ellipse((i * 73) % 256, (i * 139) % 256, 24 + (i % 14), 10 + (i % 7), 0, 0, Math.PI * 2);
      g.fill();
    }
    g.lineWidth = 2;
    if (b.id === 0) {
      for (let i = 0; i < 12; i++) {
        const x = (i * 61 + 18) % 240, y = (i * 97 + 16) % 240;
        g.strokeStyle = '#2f6f34';
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 4, y - 8); g.moveTo(x, y); g.lineTo(x + 4, y - 7); g.stroke();
        if (i % 4 === 0) {
          g.fillStyle = i % 8 === 0 ? '#fde047' : '#f472b6';
          g.beginPath(); g.arc(x + 6, y - 4, 3, 0, Math.PI * 2); g.fill();
        }
      }
    } else if (b.id === 1) {
      for (let i = 0; i < 12; i++) {
        g.fillStyle = i % 2 === 0 ? '#4ade8044' : '#c084fc38';
        g.beginPath(); g.arc((i * 67 + 14) % 240, (i * 89 + 18) % 240, 4.5, 0, Math.PI * 2); g.fill();
      }
    } else if (b.id === 2) {
      g.strokeStyle = 'rgba(130,78,28,0.3)';
      for (let i = 0; i < 8; i++) {
        const x = (i * 71) % 210, y = (i * 43 + 12) % 240;
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 18, y - 6, x + 36, y); g.stroke();
      }
    } else if (b.id === 3) {
      g.strokeStyle = '#a3e63566';
      for (let i = 0; i < 8; i++) {
        g.beginPath(); g.arc((i * 83 + 20) % 230, (i * 61 + 20) % 230, 5 + (i % 4), 0, Math.PI * 2); g.stroke();
      }
    } else if (b.id === 4) {
      g.strokeStyle = '#f9731688';
      for (let i = 0; i < 7; i++) {
        const x = (i * 91) % 210, y = (i * 53) % 210;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + 16, y + 10); g.lineTo(x + 30, y + 4); g.stroke();
      }
    } else {
      g.strokeStyle = 'rgba(192,132,252,0.16)';
      g.strokeRect(4, 4, 120, 120); g.strokeRect(132, 132, 120, 120);
    }
    BiomePatterns[b.id] = mainCtx.createPattern(c, 'repeat');
  });
}

function drawWeaponProp(ctx, type, rarityId, angle, customSprite = null) {
  const col = RARITIES[rarityId || 0].color;
  ctx.save();
  ctx.rotate(angle);

  // Render real Inferno Runeblade transparent PNG right in the hero's hand!
  if (customSprite === 'inferno_blade' && SpriteMgr.weaponSprites.inferno_blade) {
    const img = SpriteMgr.weaponSprites.inferno_blade;
    ctx.shadowColor = '#f97316';
    ctx.shadowBlur = 16;
    ctx.rotate(-Math.PI * 0.25); // align diagonal blade upright along hand axis
    ctx.drawImage(img, -28, -56, 58, 58);
    ctx.restore();
    return;
  }

  ctx.lineWidth = 2.2;
  ctx.strokeStyle = INK;
  ctx.lineJoin = 'round';
  if (rarityId >= 3) { ctx.shadowColor = col; ctx.shadowBlur = 9 + rarityId * 2; }

  if (type === 'Kiếm' || type === 'Đại Kiếm' || type === 'Song Đao') {
    const len = type === 'Song Đao' ? 28 : type === 'Đại Kiếm' ? 46 : 38;
    const w = type === 'Song Đao' ? 5 : type === 'Đại Kiếm' ? 11 : 7.5;
    ctx.fillStyle = '#78350f'; ctx.fillRect(-2.5, -5, 5, 9); ctx.strokeRect(-2.5, -5, 5, 9);
    ctx.fillStyle = '#fbbf24'; ctx.fillRect(-9, -7, 18, 3.8); ctx.strokeRect(-9, -7, 18, 3.8);
    ctx.fillStyle = rarityId >= 2 ? col : '#e2e8f0';
    ctx.beginPath(); ctx.moveTo(-w/2, -7); ctx.lineTo(-w/2, -len); ctx.lineTo(0, -len - 8); ctx.lineTo(w/2, -len); ctx.lineTo(w/2, -7); ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (type === 'Quyền Thủ') {
    ctx.fillStyle = rarityId >= 2 ? col : '#fb923c';
    ctx.beginPath(); ctx.roundRect(-8, -14, 16, 16, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fde047'; ctx.fillRect(-6, -12, 12, 4);
  } else if (type === 'Súng Lục' || type === 'Súng Plasma') {
    ctx.fillStyle = type === 'Súng Plasma' ? '#0284c7' : '#78350f';
    ctx.fillRect(-4, -8, 8, 12); ctx.strokeRect(-4, -8, 8, 12);
    ctx.fillStyle = type === 'Súng Plasma' ? '#38bdf8' : '#cbd5e1';
    ctx.fillRect(-4, -22, 18, 9); ctx.strokeRect(-4, -22, 18, 9);
    if (type === 'Súng Plasma') {
      ctx.fillStyle = '#22d3ee'; ctx.beginPath(); ctx.arc(13, -17.5, 4, 0, Math.PI * 2); ctx.fill();
    }
  } else if (type === 'Rìu') {
    ctx.fillStyle = '#78350f'; ctx.fillRect(-2.5, -34, 5, 42); ctx.strokeRect(-2.5, -34, 5, 42);
    ctx.fillStyle = rarityId >= 2 ? col : '#cbd5e1';
    ctx.beginPath();
    ctx.moveTo(-2, -32); ctx.quadraticCurveTo(-17, -37, -15, -18); ctx.quadraticCurveTo(-7, -22, -2, -20);
    ctx.moveTo(2, -32); ctx.quadraticCurveTo(17, -37, 15, -18); ctx.quadraticCurveTo(7, -22, 2, -20);
    ctx.fill(); ctx.stroke();
  } else if (type === 'Cung') {
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 3.8;
    ctx.beginPath(); ctx.arc(0, -4, 17, -Math.PI * 0.65, Math.PI * 0.65); ctx.stroke();
    ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-7, -19); ctx.lineTo(-7, 11); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-7, -4); ctx.lineTo(17, -4); ctx.stroke();
  } else if (type === 'Trượng' || type === 'Sách Phép') {
    if (type === 'Sách Phép') {
      ctx.fillStyle = col; ctx.fillRect(-9, -22, 18, 22); ctx.strokeRect(-9, -22, 18, 22);
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(0, -11, 4, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#78350f'; ctx.fillRect(-2.5, -32, 5, 40); ctx.strokeRect(-2.5, -32, 5, 40);
      ctx.fillStyle = rarityId >= 1 ? col : '#38bdf8';
      ctx.beginPath(); ctx.moveTo(0, -46); ctx.lineTo(8, -36); ctx.lineTo(0, -26); ctx.lineTo(-8, -36); ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#334155'; ctx.fillRect(-2.5, -36, 5, 44); ctx.strokeRect(-2.5, -36, 5, 44);
    ctx.fillStyle = rarityId >= 2 ? col : '#84cc16';
    ctx.beginPath(); ctx.moveTo(0, -36); ctx.quadraticCurveTo(22, -36, 20, -14); ctx.quadraticCurveTo(11, -26, 0, -28); ctx.closePath();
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

  // Fever golden aura ring under hero
  if (fever) {
    ctx.save();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.55 + Math.sin(time * 10) * 0.2;
    ctx.beginPath(); ctx.ellipse(0, 22, 28, 10, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(10, 7, 20, 0.42)';
  ctx.beginPath();
  ctx.ellipse(0, 22, 20, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  if (mist) {
    // Vlad Crimson Mist form!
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

  // Fallback Chibi silhouette if image is still loading
  ctx.save();
  ctx.translate(0, -bob);
  ctx.fillStyle = hDef.accent;
  ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(0, -16, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.roundRect(-11, -4, 22, 18, 6); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
}

function drawTurret(ctx, sm, time) {
  ctx.save();
  ctx.translate(sm.x, sm.y);
  ctx.lineWidth = 2.4; ctx.strokeStyle = INK;
  // Base shadow & tripod
  ctx.fillStyle = 'rgba(10,7,20,0.4)';
  ctx.beginPath(); ctx.ellipse(0, 14, 18, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#475569';
  ctx.beginPath(); ctx.roundRect(-14, -4, 28, 16, 5); ctx.fill(); ctx.stroke();
  // Yellow tech head
  ctx.fillStyle = '#facc15';
  ctx.beginPath(); ctx.arc(0, -10, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // Glowing cyan lens
  const pulse = 4 + Math.sin(time * 12) * 1.2;
  ctx.fillStyle = '#22d3ee';
  ctx.beginPath(); ctx.arc(Math.cos(sm.aim || 0) * 5, -10 + Math.sin(sm.aim || 0) * 5, pulse, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Life bar
  const bw = 34;
  ctx.fillStyle = INK; ctx.fillRect(sm.x - bw / 2 - 1, sm.y - 30, bw + 2, 6);
  ctx.fillStyle = '#38bdf8'; ctx.fillRect(sm.x - bw / 2, sm.y - 29, bw * clamp(sm.life / 20, 0, 1), 4);
}

function drawMonster(ctx, e, time) {
  if (e.isTurret) { drawTurret(ctx, e, time); return; }

  ctx.save();
  ctx.translate(e.x, e.y);

  // Real Transparent Boss PNGs for Cổ Thụ Ma Thần & Ma Vương Dung Nham!
  const bSprite = e.isBoss && e.bossSprite ? SpriteMgr.bossSprites[e.bossSprite] : null;
  if (bSprite && bSprite.complete && bSprite.naturalWidth > 0) {
    const hop = Math.abs(Math.sin(time * 4.5 + e.id * 10)) * 6;
    const targetH = 156;
    const targetW = targetH * (bSprite.naturalWidth / bSprite.naturalHeight);

    // Boss ground shadow & phase aura ring
    ctx.fillStyle = 'rgba(10, 7, 20, 0.5)';
    ctx.beginPath(); ctx.ellipse(0, 48, 54, 18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = e.phase >= 2 ? '#ef4444' : (e.bossSprite === 'treant' ? '#4ade80' : '#fb923c');
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.5 + Math.sin(time * 6) * 0.2;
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

  ctx.fillStyle = 'rgba(10, 7, 20, 0.36)';
  ctx.beginPath(); ctx.ellipse(0, 15, 15, 5.5, 0, 0, Math.PI * 2); ctx.fill();
  if (e.isBoss && e.phase >= 2) { ctx.shadowColor = '#ef4444'; ctx.shadowBlur = 18; }

  const hop = e.freeze > 0 ? 0 : Math.abs(Math.sin(time * 7 + e.id * 10)) * 4.5;
  const flash = e.hitFlash > 0;
  ctx.translate(0, -hop);

  if (e.mType === 'slime') {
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
    ctx.fillStyle = flash ? '#fff' : '#65a30d';
    ctx.beginPath(); ctx.roundRect(-9, -2, 18, 15, 5); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-11, -10); ctx.lineTo(-22, -15); ctx.lineTo(-10, -4); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(11, -10); ctx.lineTo(22, -15); ctx.lineTo(10, -4); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -10, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(-4, -10, 2.5, 0, Math.PI * 2); ctx.arc(4, -10, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#78350f'; ctx.fillRect(10, -18, 6, 20); ctx.strokeRect(10, -18, 6, 20);
  } else if (e.mType === 'skeleton') {
    ctx.fillStyle = flash ? '#fff' : '#e2e8f0';
    ctx.beginPath(); ctx.roundRect(-8, -2, 16, 14, 4); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -12, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = e.isAlly ? '#4ade80' : '#ef4444';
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
    ctx.fillStyle = flash ? '#fff' : (e.isBoss ? '#991b1b' : '#64748b');
    ctx.beginPath(); ctx.roundRect(-15, -16, 30, 28, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = e.isBoss ? '#fb923c' : '#38bdf8';
    ctx.fillRect(-7, -10, 5, 4); ctx.fillRect(2, -10, 5, 4); ctx.fillRect(-3, -2, 6, 8);
  } else {
    ctx.fillStyle = flash ? '#fff' : (e.isGoblin ? '#facc15' : '#312e81');
    ctx.beginPath(); ctx.roundRect(-11, -6, 22, 20, 6); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -14, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = e.isGoblin ? INK : '#f43f5e';
    ctx.fillRect(-6, -15, 4, 3); ctx.fillRect(2, -15, 4, 3);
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
  // Frozen Ice Crystal Block
  if (e.freeze > 0) {
    ctx.save();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.36)';
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(e.x - 19 * s, e.y - 22 * s, 38 * s, 38 * s, 8);
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  // Stun spinning stars
  if (e.stun > 0) {
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const a = time * 6 + i * 2.1;
      const sx = e.x + Math.cos(a) * 16 * s, sy = e.y - 28 * s + Math.sin(a) * 5;
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(sx, sy, 3.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  // Burn / Poison / Bleed badges
  if (e.burn > 0 || e.poison > 0 || e.bleed > 0) {
    let tags = '';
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

  if (pr.type === 'tree') {
    ctx.fillStyle = '#78350f'; ctx.fillRect(-7, -22, 14, 28); ctx.strokeRect(-7, -22, 14, 28);
    ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.arc(0, -34, 24, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#4ade80'; ctx.beginPath(); ctx.arc(-7, -40, 12, 0, Math.PI * 2); ctx.fill();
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
  } else if (pr.type === 'campfire') {
    ctx.fillStyle = '#78350f'; ctx.fillRect(-16, -2, 32, 7); ctx.strokeRect(-16, -2, 32, 7);
    const fl = Math.sin(time * 12) * 4;
    ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.moveTo(-12, 0); ctx.quadraticCurveTo(0, -34 + fl, 12, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.quadraticCurveTo(0, -20 - fl * 0.5, 6, 0); ctx.closePath(); ctx.fill();
  } else {
    ctx.fillStyle = '#64748b';
    ctx.beginPath(); ctx.moveTo(-20, 6); ctx.lineTo(-14, -14); ctx.lineTo(4, -18); ctx.lineTo(20, -6); ctx.lineTo(18, 6); ctx.closePath();
    ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}
