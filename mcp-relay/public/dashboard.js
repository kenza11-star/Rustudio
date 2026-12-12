"use strict";
const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=String(text);if(cls)x.className=cls;return x};
const fmt=n=>new Intl.NumberFormat("id-ID").format(Number(n)||0);
function render(d){
 const metrics=$("metrics");metrics.replaceChildren();
 for(const [label,n] of [["Requests",d.requests],["Tool calls",d.toolCalls],["HTTP errors",d.httpErrors],["Koneksi unik",d.connections],["Sesi",d.sessions],["Rata-rata (ms)",d.avgMs]]){const box=el("div",undefined,"metric");box.append(el("small",label),el("strong",fmt(n)));metrics.append(box)}
 const chart=$("chart");chart.replaceChildren();const max=Math.max(1,...d.days.map(x=>x.requests));
 for(const x of d.days){const row=el("div",undefined,"barrow"),track=el("div",undefined,"track"),fill=el("div",undefined,"fill");fill.style.width=Math.max(0,Math.min(100,x.requests/max*100))+"%";track.append(fill);row.append(el("small",x.day),track,el("span",fmt(x.requests)));chart.append(row)}
 if(!d.days.length)chart.append(el("p","Belum ada aktivitas tercatat."));
 const rows=$("rows");rows.replaceChildren();
 for(const x of d.rows){const tr=el("tr");for(const v of [x.connection.slice(0,10)+" / "+x.session.slice(0,8),x.client,x.network,fmt(x.requests),fmt(x.toolCalls),fmt(x.httpErrors),new Date(x.lastSeen).toLocaleString("id-ID")])tr.append(el("td",v));rows.append(tr)}
 if(!d.rows.length){const tr=el("tr"),td=el("td","Belum ada data");td.colSpan=7;tr.append(td);rows.append(tr)}
 $("stats").hidden=false;
}
$("auth").addEventListener("submit",async e=>{e.preventDefault();const token=$("token").value;$("token").value="";$("stats").hidden=true;$("status").textContent="Memuat statistik...";try{const r=await fetch("/api/usage",{headers:{Authorization:"Bearer "+token},cache:"no-store",credentials:"omit"});const d=await r.json();if(!r.ok)throw Error(d.error||"Gagal memuat.");render(d);$("status").textContent="Data diperbarui "+new Date().toLocaleTimeString("id-ID")+". Masukkan token kembali untuk refresh."}catch(err){$("status").textContent=err.message||"Gagal memuat."}});
