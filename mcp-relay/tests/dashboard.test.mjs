import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
const read=p=>readFileSync(new URL('../public/'+p,import.meta.url),'utf8');
test('overview and usage pages expose a shared navigable shell',()=>{for(const p of ['index.html','dashboard.html']){const s=read(p);assert.match(s,/href="\/dashboard\.html"/);assert.match(s,/href="\/"/);assert.match(s,/id="health-refresh"/);assert.match(s,/dashboard\.css/);assert.match(s,/dashboard\.js/);const ids=[...s.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length);}});
test('dashboard initially hides private analytics, requires a password and has no persistence',()=>{const s=read('dashboard.html'),js=read('dashboard.js');assert.match(s,/id="stats" hidden/);assert.match(s,/id="token" type="password"/);assert.doesNotMatch(js,/localStorage|sessionStorage|document\.cookie|innerHTML/);assert.match(js,/method:"GET"/);assert.match(js,/Authorization:"Bearer "\+current/);assert.doesNotThrow(()=>new Script(js));});
test('health is sourced from a real probe, no static operational status',()=>{assert.match(read('dashboard.js'),/\/api\/health\?probe=1/);assert.doesNotMatch(read('index.html'),/Gateway operational/);});
