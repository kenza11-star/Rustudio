import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canReplayRpc, readSseRpc } from '../lib/reliability.ts';

const bytes = (value) => new TextEncoder().encode(typeof value === 'string' ? value : JSON.stringify(value));
test('only explicit safe RPCs can be replayed after tunnel rotation', () => {
  for (const method of ['initialize', 'ping', 'tools/list']) {
    assert.equal(canReplayRpc('POST', bytes({ jsonrpc: '2.0', method, id: 1 })), true);
  }
  for (const method of ['tools/call', 'notifications/initialized', 'resources/read', 'custom/write']) {
    assert.equal(canReplayRpc('POST', bytes({ jsonrpc: '2.0', method, id: 1 })), false);
  }
  assert.equal(canReplayRpc('POST', bytes([{ jsonrpc: '2.0', method: 'ping' }])), false);
  assert.equal(canReplayRpc('POST', bytes('not-json')), false);
  assert.equal(canReplayRpc('DELETE'), false);
  assert.equal(canReplayRpc('GET'), true);
});
test('SSE returns matching id before connection closes, including split CRLF and UTF-8', { timeout: 1000 }, async () => {
  let cancelled = false;
  const event = bytes('data: {"jsonrpc":"2.0","id":2,"result":{"text":"日本"}}\r\n\r\n');
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(bytes('data: {"jsonrpc":"2.0","id":99,"result":{}}\n\n'));
      for (const byte of event) controller.enqueue(Uint8Array.of(byte));
    },
    cancel() { cancelled = true; }
  });
  const rpc = await readSseRpc(new Response(stream), 2);
  assert.deepEqual(rpc.result, { text: '日本' });
  assert.equal(cancelled, true);
});
test('SSE never substitutes another request result', async () => {
  const rpc = await readSseRpc(new Response('data: {"jsonrpc":"2.0","id":99,"result":{}}\n\n'), 2);
  assert.equal(rpc, null);
});
test('SSE handles multiline data and ignores malformed events', async () => {
  const rpc = await readSseRpc(new Response('data: broken\n\ndata: {"jsonrpc":"2.0",\ndata: "id":2,"result":{}}\n\n'), 2);
  assert.deepEqual(rpc.result, {});
});
test('SSE enforces bounded buffering', async () => {
  await assert.rejects(readSseRpc(new Response('x'.repeat(4 * 1024 * 1024 + 1)), 2), /exceeded/);
});
