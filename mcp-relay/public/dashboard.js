import {renderWorkflow} from "./workflow.js?v=8";
import {dailySeries} from "./dashboard-data.mjs?v=6";
const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=String(text);if(cls)x.className=cls;return x};
const fmt=n=>new Intl.NumberFormat("id-ID",{maximumFractionDigits:0}).format(n);
const time=n=>new Date(n).toLocaleString("id-ID",{dateStyle:"medium",timeStyle:"short"});
async function requestJson(url,options={},timeout=12000){const c=new AbortController();const outer=options.signal;const abort=()=>c.abort();if(outer?.aborted)c.abort();else outer?.addEventListener("abort",abort,{once:true});let expired=false;const timer=setTimeout(()=>{expired=true;c.abort()},timeout);try{const r=await fetch(url,{...options,signal:c.signal});const d=await r.json();return {r,d};}catch(e){if(expired)throw Error("Permintaan timeout.");throw e;}finally{clearTimeout(timer);outer?.removeEventListener("abort",abort);}}
let healthBusy=false,lastHealthy=0;
async function checkHealth(){
 if(healthBusy)return;healthBusy=true;const b=$("health-refresh");if(b)b.disabled=true;
 const badge=$("relay-status");if(!lastHealthy){badge.dataset.state="pending";badge.lastElementChild.textContent="Memeriksa relay";}
 try{const {r,d:h}=await requestJson("/api/health?probe=1",{cache:"no-store"});if(typeof h.ok!=="boolean")throw Error("Status tidak valid.");
 const ok=r.ok&&h.ok===true;if(ok)lastHealthy=Date.now();badge.dataset.state=ok?"ok":"error";badge.lastElementChild.textContent=ok?"Relay sehat":"Relay bermasalah";$("version").textContent=typeof h.version==="string"?"v"+h.version:"—";
 if($("health-gateway")){$("health-gateway").textContent=ok?"Healthy":"Periksa";$("health-storage").textContent=typeof h.storage==="string"?h.storage.toUpperCase():"—";$("health-tools").textContent=h.smartTools===true?"Aktif":h.smartTools===false?"Nonaktif":"—";$("health-memory").textContent=h.projectMemory===true?"Aktif":h.projectMemory===false?"Nonaktif":"—";$("health-message").textContent=ok?"Gateway dan penyimpanan merespons uji health.":"Uji health tidak berhasil."; $("health-time").textContent="Diperiksa "+time(Date.now());$("usage-state").textContent=h.usageEnabled===true?"AKTIF":"NONAKTIF";}
 if($("auth-info"))$("auth-info").textContent=h.usageEnabled===true?"Monitoring aktif. Gunakan token admin yang sudah dikonfigurasi.":"Monitoring belum diaktifkan atau konfigurasi belum lengkap.";
 }catch{badge.dataset.state="error";badge.lastElementChild.textContent=lastHealthy?"Status belum terverifikasi ulang":"Status tidak tersedia";if($("health-message")){$("health-message").textContent="Gateway tidak dapat diperiksa. Coba lagi.";for(const id of ["health-gateway","health-storage","health-tools","health-memory"])$(id).textContent="—";$("health-time").textContent="Pemeriksaan gagal";$("usage-state").textContent="TIDAK DIKETAHUI";}if($("auth-info"))$("auth-info").textContent="Status monitoring tidak dapat diperiksa.";}
 finally{healthBusy=false;if(b)b.disabled=false;}
}
if($("health-refresh"))$("health-refresh").addEventListener("click",checkHealth);
for(const b of document.querySelectorAll("[data-copy]"))b.addEventListener("click",async()=>{const value=location.origin+(b.dataset.copy==="native"?"/api/mcp/<your-connect-code>":"/api/gpt/openapi.json");try{await navigator.clipboard.writeText(value);$("copy-status").textContent=b.dataset.copy==="native"?"Format URL tersalin. Ganti placeholder dengan Connect Code milikmu.":"URL OpenAPI tersalin.";}catch{$("copy-status").textContent="Clipboard tidak tersedia. Salin URL secara manual.";}});


let usage=null,busy=false;
const count=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0;
function valid(d){return d&&["requests","toolCalls","httpErrors","connections","sessions","avgMs","activeSessions"].every(k=>count(d[k]))&&Array.isArray(d.providers)&&d.providers.every(p=>typeof p.client==="string"&&["requests","toolCalls","httpErrors","active"].every(k=>count(p[k])))&&Array.isArray(d.days)&&d.days.every(p=>typeof p.day==="string"&&count(p.requests)&&count(p.toolCalls));}
function renderTable(){if(!usage)return;const q=$("search").value.trim().toLowerCase(),list=usage.providers.filter(x=>x.client.toLowerCase().includes(q));$("row-count").textContent=list.length+" kategori client";const rows=$("rows");rows.replaceChildren();for(const p of list){const tr=el("tr");for(const v of [p.client,fmt(p.active),fmt(p.requests),fmt(p.toolCalls),fmt(p.httpErrors)])tr.append(el("td",v));rows.append(tr);}if(!list.length){const tr=el("tr"),td=el("td","Belum ada aktivitas yang cocok.","empty");td.colSpan=5;tr.append(td);rows.append(tr);}}
function render(d){
 renderWorkflow(d);
 const metrics=$("metrics");metrics.replaceChildren();
 for(const [label,n,unit] of [["Request",d.requests],["Tool call",d.toolCalls],["HTTP error*",d.httpErrors],["Koneksi relay",d.connections],["Sesi tercatat",d.sessions],["Rata-rata latensi",d.avgMs,"ms"]]){const box=el("div",undefined,"metric"),strong=el("strong",fmt(n));if(unit)strong.append(el("span",unit,"unit"));box.append(el("small",label),strong);metrics.append(box);}
 const days=dailySeries(d.days),chart=$("chart");chart.replaceChildren();const max=Math.max(1,...days.map(x=>x.requests));
 for(const x of days){const b=el("button");b.type="button";const desc=x.day+": "+fmt(x.requests)+" request · "+fmt(x.toolCalls)+" tool call";b.title=desc;b.setAttribute("aria-label",desc);const bar=el("span",undefined,"bar");bar.style.height=(x.requests/max*100)+"%";b.append(bar);b.onclick=()=>{$("chart-detail").textContent=desc;};chart.append(b);}
 $("chart-labels").replaceChildren(...[days[0],days[14],days[29]].map(x=>el("span",x.day.slice(5))));
 $("chart-detail").textContent=d.days.length?"Pilih batang untuk melihat detail.":"Belum ada aktivitas tercatat.";
 const clients=$("clients");clients.replaceChildren();const total=d.providers.reduce((n,x)=>n+x.requests,0);
 for(const x of d.providers){const line=el("div",undefined,"client-line"),track=el("div",undefined,"client-track"),fill=el("span",undefined,"client-fill");fill.style.width=(total?100*x.requests/total:0)+"%";track.append(fill);line.append(el("span",x.client),el("strong",fmt(x.requests)),track);clients.append(line);}if(!d.providers.length)clients.append(el("p","Belum ada client tercatat."));renderTable();
}
async function load(){if(busy)return;busy=true;$("refresh").disabled=true;try{const {r,d}=await requestJson("/api/monitor",{},12000);if(!r.ok||!valid(d))throw Error(d?.error||"Format monitoring tidak valid.");usage=d;$("topology-canvas").classList.remove("stale");render(d);$("stats").hidden=false;$("public-status").textContent="Pembaruan otomatis setiap 15 detik saat halaman terbuka.";$("updated").textContent="Diperbarui "+time(Date.now());$("load-status").textContent="";}catch(e){$("public-status").textContent=(usage?"Data terakhir ditampilkan · ":"")+(e.message||"Monitoring tidak tersedia.");$("live-time").textContent="Data tidak tersedia";$("topology-canvas").classList.add("stale");}finally{busy=false;$("refresh").disabled=false;}}
if($("topology-canvas")){
 $("relay-url").value=location.origin;
 for(const b of document.querySelectorAll("[data-copy-value]"))b.addEventListener("click",async()=>{const i=$(b.dataset.copyValue),value=i.value.trim();if(!value){$("copy-status").textContent="Tempel URL dari RuStudio terlebih dahulu.";return;}if(i.id==="mcp-url"){try{const u=new URL(value);if(u.origin!==location.origin||!/^\/(?:api\/)?mcp\/rs_[A-Za-z0-9]+$/.test(u.pathname)||u.search||u.hash||u.username||u.password)throw Error();}catch{$("copy-status").textContent="Gunakan Permanent MCP URL dari relay ini.";return;}}try{await navigator.clipboard.writeText(value);$("copy-status").textContent="URL tersalin.";}catch{$("copy-status").textContent="Clipboard tidak tersedia; salin manual.";}});
 $("refresh").addEventListener("click",load);$("search").addEventListener("input",renderTable);renderWorkflow(null);load();setInterval(()=>{if(!document.hidden)load();},15000);document.addEventListener("visibilitychange",()=>{if(!document.hidden){load();checkHealth();}});window.addEventListener("pagehide",()=>{$("mcp-url").value="";});
}
checkHealth();

setInterval(()=>{if(!document.hidden)void checkHealth();},60000);
