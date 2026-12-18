import test from 'node:test';
import assert from 'node:assert/strict';
import { conversionRows, emptyFlow, visibleSteps } from '../src/lib/flow.js';

test('a new flow starts at zero', () => {
  const flow = emptyFlow();
  assert.equal(flow.steps.every((step) => step.count === 0), true);
  assert.equal(visibleSteps(flow).length, flow.steps.length);
});

test('conversion and drop-off follow the previous step', () => {
  const rows = conversionRows([
    { title: 'ورود', count: 100 },
    { title: 'ویرا', count: 40 },
    { title: 'پرو', count: 10 },
  ]);
  assert.equal(rows[0].rate, 100);
  assert.equal(rows[1].rate, 40);
  assert.equal(rows[1].drop, 60);
  assert.equal(rows[2].rate, 25);
  assert.equal(rows[2].drop, 75);
});

test('an empty previous step does not invent a conversion', () => {
  const rows = conversionRows([{ count: 0 }, { count: 4 }]);
  assert.equal(rows[1].rate, 0);
  assert.equal(rows[1].drop, 100);
});
