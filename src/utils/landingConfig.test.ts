import test from 'node:test';
import assert from 'node:assert/strict';
import {
  shouldBypassLandingScreen,
  resolveInitialTab,
  resolveBirdFrameIntervalMs,
  LANDING_PREVIEW_MODES,
} from './landingConfig';

test('shouldBypassLandingScreen respects autostart, skipLanding, and deep links', () => {
  assert.equal(shouldBypassLandingScreen(''), false);
  assert.equal(shouldBypassLandingScreen('?foo=bar'), false);
  assert.equal(shouldBypassLandingScreen('?autostart=1'), true);
  assert.equal(shouldBypassLandingScreen('?skipLanding=1'), true);
  assert.equal(shouldBypassLandingScreen('?view=carecompass'), true);
  assert.equal(shouldBypassLandingScreen('?tab=saathi-chat'), true);
  assert.equal(shouldBypassLandingScreen('?view=unknown-route'), false);
});

test('resolveInitialTab returns valid SmritiSaathi tabs and falls back to dashboard', () => {
  assert.equal(resolveInitialTab(''), 'dashboard');
  assert.equal(resolveInitialTab('?view=games'), 'games');
  assert.equal(resolveInitialTab('?tab=caregiver'), 'caregiver');
  assert.equal(resolveInitialTab('?view=invalid-tab'), 'dashboard');
});

test('resolveBirdFrameIntervalMs animates cleanly unless prefersReducedMotion is enabled', () => {
  assert.equal(resolveBirdFrameIntervalMs(false, true), 0);
  assert.equal(resolveBirdFrameIntervalMs(true, true), 0);
  assert.equal(resolveBirdFrameIntervalMs(true, false), 85);
  assert.equal(resolveBirdFrameIntervalMs(false, false), 16);
});

test('LANDING_PREVIEW_MODES expose complete non-empty modules targeting valid app tabs', () => {
  assert.equal(LANDING_PREVIEW_MODES.length, 3);
  for (const mode of LANDING_PREVIEW_MODES) {
    assert.ok(mode.headline.length > 5);
    assert.ok(mode.items.length === 3);
    assert.ok(mode.metrics.length === 2);
  }
});
