import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBirdPose,
  computeWingKinematics,
  computeTailFeathers,
  computeGoldenHaloSpec,
  generateBinaryWakeGlyphs,
} from './birdAnimation';

test('computeBirdPose frames bird across center-right sky and animates slow-motion wingbeats', () => {
  const p0 = computeBirdPose(0, 1440, 900, false);
  const pQuarter = computeBirdPose(1.05, 1440, 900, false);

  assert.ok(p0.centerX > 1440 * 0.40 && p0.centerX < 1440 * 0.65);
  assert.notEqual(
    Math.round(Math.sin(p0.wingPhase) * 100),
    Math.round(Math.sin(pQuarter.wingPhase) * 100)
  );
});

test('computeBirdPose stays stationary when prefersReducedMotion is enabled', () => {
  const r0 = computeBirdPose(0, 1440, 900, true);
  const r5 = computeBirdPose(5, 1440, 900, true);

  assert.equal(r0.centerX, r5.centerX);
  assert.equal(r0.centerY, r5.centerY);
  assert.equal(r0.wingPhase, r5.wingPhase);
});

test('computeWingKinematics generates long swept wings with internal feather rays and swallow tail', () => {
  const up = computeWingKinematics(-Math.PI / 2, false);
  const down = computeWingKinematics(Math.PI / 2, false);
  const tail = computeTailFeathers(0.4);

  assert.equal(up.featherRays.length, 9);
  assert.equal(tail.length, 5);
  assert.ok(down.tip.y - up.tip.y > 0.6, 'Swept wing tip moves cleanly across wingbeat');
});

test('computeGoldenHaloSpec and generateBinaryWakeGlyphs emit breathing dot aura and 0/1 digits', () => {
  const pose = computeBirdPose(1.5, 1440, 900, false);
  const halo0 = computeGoldenHaloSpec(1440, 900, 0, false);
  const halo2 = computeGoldenHaloSpec(1440, 900, 1.4, false);
  const glyphs = generateBinaryWakeGlyphs(1440, 900, pose, 1.5, false);

  assert.notEqual(Math.round(halo0.radius), Math.round(halo2.radius));
  assert.ok(glyphs.length >= 80);
  assert.ok(glyphs.every((g) => g.char === '0' || g.char === '1'));
  assert.ok(glyphs.some((g) => g.tone === 'cyan'));
});
