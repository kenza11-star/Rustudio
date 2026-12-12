import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appendGatewayTools, findTools, validateBatch, executeReadBatch, parseRpc, runGatewayTool } from '../lib/gateway.ts';
const native = [{ name: 'get_tree', description: 'read instances', inputSchema: { type: 'object' } }, { name: 'bulk_set_property', description: 'edit properties', inputSchema: { type: 'object', required: ['paths'] } }];
test('all native tools and schemas stay identical; gateway tools are additive', () => {
  const rpc = { jsonrpc: '2.0', id: 'test', result: { tools: native, extension: true } };
  const out = appendGatewayTools(rpc, 'test');
  assert.deepEqual(out.result.tools.slice(0, native.length), native);
  assert.equal(out.result.tools.length, native.length + 2);
  assert.equal(out.result.extension, true);
  assert.equal(appendGatewayTools(rpc, 'different'), rpc);
  const page = { ...rpc, result: { ...rpc.result, nextCursor: 'next' } };
  assert.equal(appendGatewayTools(page, 'test'), page);
});
test('discovery ranks names and preserves complete matching schemas', () => {
  assert.deepEqual(findTools(native, { query: 'bulk set property', limit: 1 }).tools, [native[1]]);
  assert.deepEqual(findTools(native, { query: 'get_tree', namesOnly: true }).tools, [{name:'get_tree'}]);
  assert.deepEqual(findTools(native, { query: 'nonsense' }).tools, []);
});
test('batch rejects writes, screenshot side effects and malformed arguments before execution', () => {
  for (const name of ['run_luau','set_source','save_to_roblox','screenshot','gateway_read_batch']) assert.throws(() => validateBatch({ calls: [{name}] }));
  assert.throws(() => validateBatch({ calls: [{name:'get_tree', arguments: []}] }));
  assert.throws(() => validateBatch({ calls: [{name:'get_tree', knownHash:'bad'}] }));
});
test('read batch retains exact full results, stops on errors, never replays', async () => {
  const calls = validateBatch({ calls: [{name:'get_tree'},{name:'get_source',arguments:{path:'Workspace.A'}},{name:'get_tree'}] });
  const seen = [];
  const full = {content:[{type:'text',text:'full content'}],isError:false,structuredContent:{x:2}};
  const out = await executeReadBatch(calls, async(name) => { seen.push(name); return name==='get_source' ? {isError:true,content:[{type:'text',text:'permission denied'}]} : full; });
  assert.deepEqual(seen,['get_tree','get_source']);
  assert.deepEqual(out.results[0].result,full);
  assert.equal(out.failed,true);
  assert.equal(out.remaining,1);
});
test('delta omits only a successful identical result; argument changes invalidate hash', async () => {
  const a = validateBatch({calls:[{name:'get_source',arguments:{path:'A'}}]});
  const invoke = async()=>({content:[{type:'text',text:'source'}],isError:false});
  const first = await executeReadBatch(a,invoke);
  const hash = first.results[0].hash;
  const same = await executeReadBatch([{...a[0],knownHash:hash}],invoke);
  assert.equal(same.results[0].status,'unchanged');
  assert.equal('result' in same.results[0],false);
  const diff = await executeReadBatch([{...a[0],knownHash:hash,arguments:{path:'B'}}],invoke);
  assert.equal(diff.results[0].status,'ok');
});
test('RPC parser ignores notifications and arrays', () => {
  const bytes=x=>new TextEncoder().encode(JSON.stringify(x));
  assert.equal(parseRpc(bytes({jsonrpc:'2.0',method:'tools/list'})),null);
  assert.equal(parseRpc(bytes([{jsonrpc:'2.0',id:1,method:'tools/list'}])),null);
  assert.deepEqual(parseRpc(bytes({jsonrpc:'2.0',id:7,method:'tools/list'})),{id:7,method:'tools/list',params:{}});
});
test('gateway calls native catalog instead of fabricated schemas', async () => {
  let count=0;
  const out=await runGatewayTool('gateway_find_tools',{query:'get_tree'},async(method,params)=>{assert.equal(method,'tools/list');count++;return {tools:native};});
  assert.equal(count,1);
  assert.deepEqual(JSON.parse(out.content[0].text).tools,[native[0]]);
});
