import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
test("compiled CommonJS production entrypoints load without TypeScript sources", {timeout:30000},()=>{
 const dir=mkdtempSync(join(process.cwd(),".runtime-smoke-"));
 try{
  const result=spawnSync(process.execPath,[require.resolve("typescript/bin/tsc"),"--noEmit","false","--outDir",dir,"--rootDir","."],{encoding:"utf8"});
  assert.equal(result.status,0,result.stdout+result.stderr);
  // A separate plain Node process avoids the test runner's TS module loader.
  const check=spawnSync(process.execPath,["-e","for(const p of process.argv.slice(1)){const m=require(p);if(typeof m.default!=='function')throw Error('Missing handler: '+p)}",...["api/health.js","api/mcp/[key].js","api/register.js","api/monitor.js","api/usage.js","api/gpt/call.js"].map(p=>join(dir,p))],{encoding:"utf8",env:{...process.env,NODE_OPTIONS:""}});
  assert.equal(check.status,0,check.stdout+check.stderr);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
