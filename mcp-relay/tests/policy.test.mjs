import { test } from 'node:test';
import assert from 'node:assert/strict';
import { selectStorage, isAllowedTunnelHost } from '../lib/policy.ts';
test('production requires durable storage', () => {
  assert.equal(selectStorage(false, false, true), 'unconfigured');
  assert.equal(selectStorage(true, true, true), 'turso');
  assert.equal(selectStorage(false, true, true), 'upstash');
  assert.equal(selectStorage(false, false, false), 'memory');
});
test('only known RuStudio tunnel providers are accepted', () => {
  for (const host of ['sample.loca.lt', 'sample.localtunnel.me']) assert.equal(isAllowedTunnelHost(host), true);
  for (const host of ['localhost', 'example.com', 'sample.loca.lt.example.com', 'loca.lt', '127.0.0.1']) assert.equal(isAllowedTunnelHost(host), false);
});
