/* ============================================================================
   OBJECT POOLING ENGINE — ZERO-GC 60 FPS PARTICLES & BOUNCY FLOATING NUMBERS
   ============================================================================ */
const Pools = {
  particles: [],
  particleFree: [],
  floats: [],
  floatFree: [],
  MAX_PARTICLES: 420,
  MAX_FLOATS: 150,

  spawnParticle(x, y, vx, vy, life, color, size) {
    let p = this.particleFree.pop();
    if (!p) {
      if (this.particles.length >= this.MAX_PARTICLES) {
        p = this.particles.shift();
      } else {
        p = {};
      }
    }
    p.x = x; p.y = y; p.vx = vx; p.vy = vy;
    p.life = life; p.maxLife = life;
    p.color = color; p.size = size;
    this.particles.push(p);
    return p;
  },

  spawnFloat(x, y, text, color, size, life, isCrit = false) {
    let f = this.floatFree.pop();
    if (!f) {
      if (this.floats.length >= this.MAX_FLOATS) {
        f = this.floats.shift();
      } else {
        f = {};
      }
    }
    f.x = x; f.y = y;
    f.vx = isCrit ? rand(-48, 48) : rand(-16, 16);
    f.vy = isCrit ? -96 : -54;
    f.gravity = isCrit ? 175 : 55;
    f.text = text; f.color = color;
    f.size = size; f.life = life; f.maxLife = life;
    f.isCrit = isCrit;
    this.floats.push(f);
    return f;
  },

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.life -= dt;
      if (p.life <= 0) {
        const last = this.particles.pop();
        if (i < this.particles.length) this.particles[i] = last;
        this.particleFree.push(p);
      }
    }
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy += f.gravity * dt;
      f.life -= dt;
      if (f.life <= 0) {
        const last = this.floats.pop();
        if (i < this.floats.length) this.floats[i] = last;
        this.floatFree.push(f);
      }
    }
  },

  clear() {
    while (this.particles.length) this.particleFree.push(this.particles.pop());
    while (this.floats.length) this.floatFree.push(this.floats.pop());
  }
};
