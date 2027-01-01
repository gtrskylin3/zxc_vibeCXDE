import test from "node:test";
import assert from "node:assert/strict";
import {
  inRaze,
  AbilityProgress,
  razeHit,
  tickSlow,
  razes,
  radius,
} from "../src/abilities.js";

function close(value, expected) {
  assert.ok(Math.abs(value - expected) < 1e-8, value + " != " + expected);
}

test("Shadowraze unlocks after boss 5 and has four levels", () => {
  const skills = new AbilityProgress();
  skills.reset(4);
  assert.equal(skills.level, 0);
  for (const wave of [5, 10, 15, 20, 25]) {
    skills.defeatBoss(wave);
    assert.equal(skills.level, Math.min(wave / 5, 4));
  }
  assert.equal(skills.scepter, false);
  assert.deepEqual(
    razes.map((r) => r.key),
    ["KeyZ", "KeyX", "KeyC"],
  );
  razes.forEach((r, i) => close(r.distance, [3.2, 7.2, 11.2][i]));
  assert.equal(radius, 4);
});

test("each target gains a refreshed eight-second debuff, preserving previous stacks", () => {
  for (const level of [1, 2, 3, 4]) {
    const target = {},
      base = [90, 160, 230, 300][level - 1],
      bonus = [50, 60, 70, 80][level - 1];
    close(razeHit(target, level), base / 40);
    tickSlow(target, 7);
    close(razeHit(target, level), (base + bonus) / 40);
    tickSlow(target, 2);
    close(razeHit(target, level), (base + 2 * bonus) / 40);
    close(target.raze.speed, 1 - (3 * (11 + level)) / 100);
    close(razeHit({}, level), base / 40);
    tickSlow(target, 8);
    assert.equal(target.raze, null);
    close(razeHit(target, level), base / 40);
  }
});

test("Scepter shortens casts and current Requiem cooldown only on pickup", () => {
  const skills = new AbilityProgress();
  skills.defeatBoss(25);
  close(skills.castTime(0.55), 0.55);
  skills.recharge("requiem", 100);
  skills.recharge("far", 10);
  skills.collectScepter();
  close(skills.castTime(0.55), 0.2475);
  close(skills.castTime(1.67), 0.7515);
  close(skills.remaining.requiem, 70);
  close(skills.remaining.far, 10);
});

test("boss reductions compound on running and future cooldowns and agree with practice", () => {
  const skills = new AbilityProgress();
  skills.reset(29);
  skills.recharge("near", 10);
  skills.tick(2);
  skills.recharge("mid", 10);
  skills.recharge("blink", 8);
  skills.recharge("requiem", 70);
  skills.defeatBoss(30);
  close(skills.remaining.near, 7.2);
  close(skills.remaining.mid, 9);
  close(skills.remaining.blink, 7.2);
  close(skills.remaining.requiem, 63);
  close(skills.remaining.far, 0);
  skills.defeatBoss(35);
  skills.recharge("far", 10);
  close(skills.remaining.far, 8.1);
  const practice = new AbilityProgress();
  practice.reset(35);
  close(skills.factor, practice.factor);
  skills.reset(0);
  assert.equal(skills.level, 0);
  assert.equal(skills.factor, 1);
  assert.equal(skills.scepter, false);
  assert.ok(Object.values(skills.remaining).every((value) => value === 0));
});

test("the shared edge of all three circles counts, hidden and airborne targets do not", () => {
  const enemy = { root: { visible: true }, p: { x: 0, y: 0, z: -7.2 } };
  for (const raze of razes) assert.ok(inRaze(enemy, 0, -raze.distance));
  enemy.p.x = 0.1;
  assert.equal(inRaze(enemy, 0, -razes[2].distance), false);
  enemy.invulnerable = true;
  assert.equal(inRaze(enemy, 0, -7.2), false);
  enemy.invulnerable = false;
  enemy.p.y = 5;
  assert.equal(inRaze(enemy, 0, -7.2), false);
});
