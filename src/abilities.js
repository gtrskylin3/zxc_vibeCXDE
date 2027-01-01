// One game metre corresponds to 62.5 Dota units, one enemy HP to 40 damage.
export const unit = 16 / 1000,
  damageScale = 40;
export const razes = [
  { id: "near", key: "KeyZ", name: "Ближний", distance: 200 * unit },
  { id: "mid", key: "KeyX", name: "Средний", distance: 450 * unit },
  { id: "far", key: "KeyC", name: "Дальний", distance: 700 * unit },
];
export const radius = 250 * unit;
const levels = [
  { base: 90, bonus: 50, slow: 0.12 },
  { base: 160, bonus: 60, slow: 0.13 },
  { base: 230, bonus: 70, slow: 0.14 },
  { base: 300, bonus: 80, slow: 0.15 },
];

export function inRaze(enemy, x, z) {
  if (!enemy.root.visible || enemy.dead || enemy.invulnerable || enemy.p.y > 2)
    return false;
  // Include targets exactly on the rim despite rounding of the 11.2 m range.
  return (enemy.p.x - x) ** 2 + (enemy.p.z - z) ** 2 <= radius ** 2 + 1e-8;
}

export class AbilityProgress {
  constructor() {
    this.reset(0);
  }
  reset(completed) {
    this.level = Math.min(4, Math.floor(completed / 5));
    this.scepter = completed >= 25;
    this.factor = 0.9 ** Math.max(0, Math.floor(completed / 5) - 5);
    this.remaining = { near: 0, mid: 0, far: 0, blink: 0, requiem: 0 };
  }
  defeatBoss(wave) {
    if (wave <= 20) this.level = wave / 5;
    if (wave < 30) return;
    this.factor *= 0.9;
    for (const id in this.remaining) this.remaining[id] *= 0.9;
  }
  collectScepter() {
    this.scepter = true;
    this.remaining.requiem = Math.max(
      0,
      this.remaining.requiem - 30 * this.factor,
    );
  }
  castTime(seconds) {
    return seconds * (this.scepter ? 0.45 : 1);
  }
  recharge(id, seconds) {
    this.remaining[id] = seconds * this.factor;
  }
  tick(dt) {
    for (const id in this.remaining) {
      const left = this.remaining[id] - dt;
      this.remaining[id] = left < 1e-8 ? 0 : left;
    }
  }
}

export const abilities = new AbilityProgress();

// All three casts share a debuff on the target, but have independent cooldowns.
export function razeHit(enemy, level) {
  const { base, bonus, slow } = levels[level - 1];
  const stacks = enemy.raze?.stacks ?? 0;
  enemy.raze = {
    stacks: stacks + 1,
    remaining: 8,
    speed: Math.max(0.1, 1 - (stacks + 1) * slow),
  };
  return (base + bonus * stacks) / damageScale;
}

export function tickSlow(enemy, dt) {
  if (enemy.raze && (enemy.raze.remaining -= dt) <= 0) enemy.raze = null;
}
