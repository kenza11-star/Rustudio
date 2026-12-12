import {renderTopology} from "./topology.js?v=6";
import {normalizeUsage,dailySeries,groupClients,filterRows} from "./dashboard-data.mjs?v=6";
const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=String(text);if(cls)x.className=cls;return x};
const fmt=n=>new Intl.NumberFormat("id-ID",{maximumFractionDigits:0}).format(n);
const time=n=>new Date(n).toLocaleString("id-ID",{dateStyle:"medium",timeStyle:"short"});
async function requestJson(url,options={},timeout=12000){const c=new AbortController();const outer=options.signal;const abort=()=>c.abort();if(outer?.aborted)c.abort();else outer?.addEventListener("abort",abort,{once:true});let expired=false;const timer=setTimeout(()=>{expired=true;c.abort()},timeout);try{const r=await fetch(url,{...options,signal:c.signal});const d=await r.json();return {r,d};}catch(e){if(expired)throw Error("Permintaan timeout.");throw e;}finally{clearTimeout(timer);outer?.removeEventListener("abort",abort);}}
let healthBusy=false;
async function checkHealth(){
 if(healthBusy)return;healthBusy=true;const b=$("health-refresh");if(b)b.disabled=true;
 const badge=$("relay-status");badge.dataset.state="pending";badge.lastElementChild.textContent="Memeriksa relay";
 try{const {r,d:h}=await requestJson("/api/health?probe=1",{cache:"no-store"});if(typeof h.ok!=="boolean")throw Error("Status tidak valid.");
 const ok=r.ok&&h.ok===true;badge.dataset.state=ok?"ok":"error";badge.lastElementChild.textContent=ok?"Relay sehat":"Relay bermasalah";$("version").textContent=typeof h.version==="string"?"v"+h.version:"—";
 if($("health-gateway")){$("health-gateway").textContent=ok?"Healthy":"Periksa";$("health-storage").textContent=typeof h.storage==="string"?h.storage.toUpperCase():"—";$("health-tools").textContent=h.smartTools===true?"Aktif":h.smartTools===false?"Nonaktif":"—";$("health-memory").textContent=h.projectMemory===true?"Aktif":h.projectMemory===false?"Nonaktif":"—";$("health-message").textContent=ok?"Gateway dan penyimpanan merespons uji health.":"Uji health tidak berhasil."; $("health-time").textContent="Diperiksa "+time(Date.now());$("usage-state").textContent=h.usageEnabled===true?"AKTIF":"NONAKTIF";}
 if($("auth-info"))$("auth-info").textContent=h.usageEnabled===true?"Monitoring aktif. Gunakan token admin yang sudah dikonfigurasi.":"Monitoring belum diaktifkan atau konfigurasi belum lengkap.";
 }catch{badge.dataset.state="error";badge.lastElementChild.textContent="Status tidak tersedia";$("version").textContent="—";if($("health-message")){$("health-message").textContent="Gateway tidak dapat diperiksa. Coba lagi.";for(const id of ["health-gateway","health-storage","health-tools","health-memory"])$(id).textContent="—";$("health-time").textContent="Pemeriksaan gagal";$("usage-state").textContent="TIDAK DIKETAHUI";}if($("auth-info"))$("auth-info").textContent="Status monitoring tidak dapat diperiksa.";}
 finally{healthBusy=false;if(b)b.disabled=false;}
}
if($("health-refresh"))$("health-refresh").addEventListener("click",checkHealth);
for(const b of document.querySelectorAll("[data-copy]"))b.addEventListener("click",async()=>{const value=location.origin+(b.dataset.copy==="native"?"/api/mcp/<your-connect-code>":"/api/gpt/openapi.json");try{await navigator.clipboard.writeText(value);$("copy-status").textContent=b.dataset.copy==="native"?"Format URL tersalin. Ganti placeholder dengan Connect Code milikmu.":"URL OpenAPI tersalin.";}catch{$("copy-status").textContent="Clipboard tidak tersedia. Salin URL secara manual.";}});

let token="",usage=null,inflight=null;
const labels=["Koneksi / sesi","Client","Jaringan (mask)","Request","Tool call","HTTP error","Terakhir aktif"];
function renderTable(){
 if(!usage)return;const list=filterRows(usage.rows,$("search").value);const rows=$("rows");rows.replaceChildren();$("row-count").textContent=fmt(list.length)+" dari "+fmt(usage.rows.length)+" kelompok sesi terbaru";
 for(const x of list){const tr=el("tr");[x.connection.slice(0,10)+" / "+x.session.slice(0,8),x.client,x.network,fmt(x.requests),fmt(x.toolCalls),fmt(x.httpErrors),time(x.lastSeen)].forEach((v,i)=>{const td=el("td",v);td.dataset.label=labels[i];tr.append(td)});rows.append(tr);}
 if(!list.length){const tr=el("tr"),td=el("td",usage.rows.length?"Tidak ada hasil pencarian.":"Belum ada aktivitas tercatat.","empty");td.colSpan=7;tr.append(td);rows.append(tr)}
}
function render(d){
 renderTopology(d.rows);
 const metrics=$("metrics");metrics.replaceChildren();
 for(const [label,n,unit] of [["Request",d.requests],["Tool call",d.toolCalls],["HTTP error",d.httpErrors],["Koneksi unik",d.connections],["Sesi",d.sessions],["Rata-rata latensi",d.avgMs,"ms"]]){const box=el("div",undefined,"metric"),strong=el("strong",fmt(n));if(unit)strong.append(el("span",unit,"unit"));box.append(el("small",label),strong);metrics.append(box)}
 const days=dailySeries(d.days),chart=$("chart");chart.replaceChildren();const max=Math.max(1,...days.map(x=>x.requests));
 for(const x of days){const button=el("button");button.type="button";const desc=x.day+": "+fmt(x.requests)+" request · "+fmt(x.toolCalls)+" tool call";button.title=desc;button.setAttribute("aria-label",desc);button.setAttribute("aria-pressed","false");const bar=el("span",undefined,"bar");bar.style.height=Math.min(100,x.requests/max*100)+"%";button.append(bar);button.addEventListener("click",()=>{for(const b of chart.children)b.setAttribute("aria-pressed","false");button.setAttribute("aria-pressed","true");$("chart-detail").textContent=desc;});chart.append(button)}
 const dates=$("chart-labels");dates.replaceChildren(...[days[0],days[14],days[29]].map(x=>el("span",x.day.slice(5))));
 $("chart-detail").textContent=d.days.length?"Pilih batang untuk melihat detail. Hari tanpa catatan ditampilkan sebagai nol.":"Belum ada aktivitas tercatat dalam periode ini.";
 const clients=$("clients");clients.replaceChildren();const grouped=groupClients(d.rows),total=grouped.reduce((n,x)=>n+x.requests,0);
 for(const x of grouped){const line=el("div",undefined,"client-line"),track=el("div",undefined,"client-track"),fill=el("span",undefined,"client-fill");fill.style.width=(total?100*x.requests/total:0)+"%";track.append(fill);line.append(el("span",x.client),el("strong",fmt(x.requests)),track);clients.append(line)}
 if(!grouped.length)clients.append(el("p","Belum ada client tercatat."));
 renderTable();
}
function lock(){renderTopology([],true);if(inflight)inflight.abort();inflight=null;token="";usage=null;$("stats").hidden=true;$("auth-panel").hidden=false;$("token").value="";$("search").value="";for(const id of ["metrics","chart","chart-labels","clients","rows"])$(id).replaceChildren();$("chart-detail").textContent="";$("row-count").textContent="—";$("updated").textContent="";$("status").textContent="";$("load-status").textContent="";$("unlock").disabled=false;$("refresh").disabled=false;$("token").focus();}
async function load(){
 if(!token||inflight)return;const ctrl=new AbortController();inflight=ctrl;const initial=!usage,feedback=$(initial?"status":"load-status");feedback.textContent="Memuat statistik…";$("unlock").disabled=true;$("refresh").disabled=true;
 try{const {r,d}=await requestJson("/api/usage",{headers:{Authorization:"Bearer "+token},cache:"no-store",credentials:"omit",signal:ctrl.signal},15000);if(!r.ok)throw Error(typeof d.error==="string"?d.error:"Gagal memuat statistik.");if(inflight!==ctrl)return;usage=normalizeUsage(d);render(usage);$("auth-panel").hidden=true;$("stats").hidden=false;$("updated").textContent="Diperbarui "+time(Date.now());feedback.textContent="";}
 catch(err){if(inflight!==ctrl)return;if(initial)token="";if(!initial&&/unauthorized|token tidak valid/i.test(err.message||"")){lock();$("status").textContent="Sesi tidak valid. Buka kembali dengan token admin.";return;}feedback.textContent=err.name==="TimeoutError"?"Permintaan timeout. Coba lagi.":err.message||"Gagal memuat statistik.";}
 finally{if(inflight===ctrl){inflight=null;$("unlock").disabled=false;$("refresh").disabled=false;}}
}
if($("auth")){$("auth").addEventListener("submit",e=>{e.preventDefault();if(inflight)return;token=$("token").value.trim();$("token").value="";load();});$("search").addEventListener("input",renderTable);$("refresh").addEventListener("click",load);$("lock").addEventListener("click",lock);window.addEventListener("pagehide",lock);setInterval(()=>{if(token&&usage&&!document.hidden&&!inflight)load();},60000);}
checkHealth();
