import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULTS, THEMES, isValid, withDefaults } from '../extension/settings.js';

test('nothing stored gives the defaults', () => {
  assert.deepEqual(withDefaults({}), DEFAULTS);
});

test('keeps valid values and replaces the others', () => {
  const stored = { minutes: 3, corner: 'middle', background: 'red', font: "x'; color: red", size: 4000, unknown: 1 };
  assert.deepEqual(withDefaults(stored), { ...DEFAULTS, minutes: 3 });
});

test('accepts font names with spaces, digits and accents', () => {
  for (const font of ['Barlow Condensed', 'Source Sans 3', 'Élégante']) assert.ok(isValid('font', font), font);
});

test('defaults and every theme are valid', () => {
  for (const colours of [DEFAULTS, ...Object.values(THEMES)])
    for (const [name, value] of Object.entries(colours)) assert.ok(isValid(name, value), `${name} ${value}`);
});

test('validates opacity range and flash boolean', () => {
  for (const valid of [40, 65, 100]) assert.ok(isValid('opacity', valid), String(valid));
  for (const invalid of [0, 39, 101, Number.NaN, '80']) assert.equal(isValid('opacity', invalid), false);
  assert.equal(isValid('flash', true), true);
  assert.equal(isValid('flash', false), true);
  for (const invalid of [1, 'true', null]) assert.equal(isValid('flash', invalid), false);
});

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (one, other) => {
  const [dark, light] = [luminance(one), luminance(other)].sort((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
};

test('every theme is readable in its three states', () => {
  for (const [name, theme] of Object.entries(THEMES)) {
    assert.ok(contrast(theme.text, theme.background) >= 4.5, `${name} text`);
    assert.ok(contrast(theme.warning, theme.background) >= 4.5, `${name} warning`);
    assert.ok(contrast(theme.overText, theme.overBackground) >= 4.5, `${name} over time`);
  }
});
