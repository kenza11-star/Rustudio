"use strict";
const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=String(text);if(cls)x.className=cls;return x};
const fmt=n=>Number.isFinite(Number(n))?new Intl.NumberFormat("id-ID",{maximumFractionDigits:1}).format(Number(n)):"—";
const put=(id,value)=>{const node=$(id);if(node)node.textContent=value};
const dateTime=n=>Number.isFinite(Number(n))&&Number(n)>0?new Date(Number(n)).toLocaleString("id-ID"):"—";
let healthBusy=false,usageConfigured;
function feature(id,value){const n=$(id);if(!n)return;n.textContent=value===true?"Aktif":value===false?"Nonaktif":"—";n.dataset.state=value===true?"ok":"neutral"}
function healthState(state,label,detail){$("top-state").dataset.state=state;put("top-label",label);const symbol=$("status-symbol");if(symbol)symbol.dataset.state=state;put("health-title",label);put("health-detail",detail)}
async function health(){
 if(healthBusy)return;healthBusy=true;$("health-refresh").disabled=true;healthState("pending","Memeriksa","Menjalankan pemeriksaan koneksi penyimpanan.");
 try{const r=await fetch("/api/health?probe=1",{cache:"no-store",credentials:"omit",signal:AbortSignal.timeout(10000)});const d=await r.json();if(typeof d.ok!=="boolean")throw Error("Invalid health response");
 const ok=r.ok&&d.ok;healthState(ok?"ok":"error",ok?"Gateway operational":"Gateway bermasalah",ok?"Relay merespons dan penyimpanan lolos pemeriksaan.":"Pemeriksaan gateway atau penyimpanan gagal.");put("checked-at",new Date().toLocaleTimeString("id-ID"));
 put("storage-value",typeof d.storage==="string"?({turso:"Turso",upstash:"Upstash",memory:"Memory",unconfigured:"Belum diatur"}[d.storage]||d.storage):"—");put("version-value",d.version||"—");put("footer-version",d.version?"v"+d.version:"Versi belum diketahui");usageConfigured=d.usageEnabled===true;put("usage-value",d.usageEnabled===true?"Aktif":d.usageEnabled===false?"Nonaktif":"—");feature("smart-value",d.smartTools);feature("memory-value",d.projectMemory);feature("turso-value",d.tursoConfigured);feature("upstash-value",d.upstashConfigured);
 if($("auth-hint"))put("auth-hint",usageConfigured?"Masukkan token dashboard untuk melihat data penggunaan.":"Monitoring belum diaktifkan. Konfigurasi admin diperlukan di Vercel.");
 }catch{healthState("error","Status tidak tersedia","Gateway tidak dapat diperiksa. Gunakan refresh untuk mencoba kembali.");put("checked-at",new Date().toLocaleTimeString("id-ID"));}finally{healthBusy=false;$("health-refresh").disabled=false}
}
$("health-refresh").addEventListener("click",health);health();
if($("mcp-template")){
 const urls={mcp:location.origin+"/api/mcp/<connect-code>",openapi:location.origin+"/api/gpt/openapi.json"};
 put("mcp-template",urls.mcp);put("openapi-template",urls.openapi);
 for(const button of document.querySelectorAll("[data-copy]"))button.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(urls[button.dataset.copy]);put("copy-status","Tersalin. Template MCP masih memerlukan Connect Code pribadi.")}catch{put("copy-status","Gagal menyalin. Pilih dan salin URL secara manual.")}});
}
let token="",data=null,range=30,loading=false;
function renderChart(){
 const node=$("chart");node.replaceChildren();if(!data||!data.days.length){node.append(el("div","Belum ada aktivitas harian tercatat.","empty"));return}
 const cutoff=new Date();cutoff.setUTCDate(cutoff.getUTCDate()-range+1);const first=cutoff.toISOString().slice(0,10);const days=data.days.filter(x=>x.day>=first).sort((a,b)=>a.day.localeCompare(b.day));if(!days.length){node.append(el("div","Tidak ada data tercatat untuk rentang ini.","empty"));return}
 const byDay=new Map(days.map(x=>[x.day,x]));const plot=el("div",undefined,"plot");const max=Math.max(1,...days.flatMap(x=>[Number(x.requests)||0,Number(x.toolCalls)||0]));let last=first;
 for(let i=0;i<range;i++){const day=new Date(cutoff);day.setUTCDate(day.getUTCDate()+i);last=day.toISOString().slice(0,10);const row=byDay.get(last);const col=el("div",undefined,"plot-col");col.title=last+" · "+(row?fmt(row.requests)+" request / "+fmt(row.toolCalls)+" tool call":"Tidak ada catatan");col.setAttribute("aria-label",col.title);for(const [v,cls] of [[row?.requests,"bar"],[row?.toolCalls,"bar tools"]]){const bar=el("div",undefined,cls);bar.style.height=Math.max(0,Math.min(100,(Number(v)||0)/max*100))+"%";col.append(bar)}plot.append(col)}
 const axis=el("div",undefined,"axis");axis.append(el("span",first),el("span",last));node.append(plot,axis,el("p","Puncak harian: "+fmt(max)+" · Hari tanpa catatan ditampilkan kosong.","plot-caption"));
}
function renderRows(){
 const query=$("filter").value.trim().toLowerCase();const rows=data.rows.filter(x=>[x.connection,x.session,x.client,x.network].some(v=>String(v??"").toLowerCase().includes(query)));const body=$("rows");body.replaceChildren();
 for(const x of rows){const tr=el("tr");for(const v of [String(x.connection).slice(0,10)+" / "+String(x.session).slice(0,8),x.client,x.network,fmt(x.requests),fmt(x.toolCalls),fmt(x.httpErrors),dateTime(x.lastSeen)])tr.append(el("td",v));body.append(tr)}
 if(!rows.length){const tr=el("tr"),td=el("td",query?"Tidak ada hasil pencarian.":"Belum ada data aktivitas.");td.colSpan=7;tr.append(td);body.append(tr)}
 put("row-count",fmt(rows.length)+" dari "+fmt(data.rows.length)+" kelompok sesi ditampilkan");
}
function render(){
 const metrics=$("metrics");metrics.replaceChildren();for(const [label,n] of [["Total request",data.requests],["Tool calls",data.toolCalls],["HTTP errors",data.httpErrors],["Koneksi unik",data.connections],["Sesi tercatat",data.sessions],["Latensi rata-rata (ms)",data.avgMs]]){const card=el("div",undefined,"metric");card.append(el("small",label),el("strong",fmt(n)));metrics.append(card)}
 renderChart();renderRows();$("locked").hidden=true;$("locked-info").hidden=true;$("stats").hidden=false;put("data-updated","Diperbarui "+new Date().toLocaleTimeString("id-ID")+" · 30 hari");
}
function lock(message){token="";data=null;$("token").value="";$("filter").value="";$("metrics").replaceChildren();$("rows").replaceChildren();$("chart").replaceChildren();$("stats").hidden=true;$("locked").hidden=false;$("locked-info").hidden=false;put("status",message||"Statistik terkunci. Token tidak disimpan secara persisten.")}
async function loadUsage(){
 if(loading||!token)return;loading=true;$("unlock-button").disabled=true;$("usage-refresh").disabled=true;const current=token;put("status","Memuat statistik…");
 try{const r=await fetch("/api/usage",{method:"GET",headers:{Authorization:"Bearer "+current},cache:"no-store",credentials:"omit",signal:AbortSignal.timeout(10000)});const d=await r.json();if(current!==token)return;if(!r.ok)throw Error(d.error||"Statistik tidak tersedia.");if(!Array.isArray(d.rows)||!Array.isArray(d.days))throw Error("Respons statistik tidak valid.");data=d;render()}catch(err){if(current===token)lock(err.message||"Gagal memuat statistik.")}finally{loading=false;$("unlock-button").disabled=false;$("usage-refresh").disabled=false}
}
if($("auth")){
 $("auth").addEventListener("submit",e=>{e.preventDefault();token=$("token").value;$("token").value="";loadUsage()});
 $("usage-refresh").addEventListener("click",loadUsage);$("lock-button").addEventListener("click",()=>lock());$("filter").addEventListener("input",()=>{if(data)renderRows()});
 for(const n of [7,30])$("range"+n).addEventListener("click",()=>{range=n;$("range7").setAttribute("aria-pressed",String(n===7));$("range30").setAttribute("aria-pressed",String(n===30));renderChart()});
 window.addEventListener("pagehide",()=>lock());
}