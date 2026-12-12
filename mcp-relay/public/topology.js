import {topology,layoutGraph} from "./topology-data.mjs?v=6";
const NS="http://www.w3.org/2000/svg";
const make=(tag,attrs={},content)=>{const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(content!==undefined)n.textContent=content;return n;};
const $=id=>document.getElementById(id);
const icons={
 gateway:"M4 19 16 5l12 14H4Z",
 user:"M16 15a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm-10 11v-3a10 10 0 0 1 20 0v3",
 ChatGPT:"M16 4a6 6 0 0 1 5 3 6 6 0 0 1 7 7 6 6 0 0 1-2 9 6 6 0 0 1-10 5 6 6 0 0 1-9-4 6 6 0 0 1-4-10 6 6 0 0 1 6-9l7 4 7-4M9 5v15l7 4 7-4V10M3 14l13 7 12-7M7 24l9-5V9",
 Claude:"M16 3v26M3 16h26M7 7l18 18M25 7 7 25M11 4l10 24M28 11 4 21",
 Codex:"M5 9l8 7-8 7m12 0h10",
 Gemini:"M16 2c1 8 6 13 14 14-8 1-13 6-14 14C15 22 10 17 2 16 10 15 15 10 16 2Z",
 Antigravity:"M4 24 16 5l12 19M10 24l6-9 6 9",
 Unknown:"M11 11a5 5 0 1 1 7 4c-2 1-2 3-2 4m0 5h.01"
};
const colors={ChatGPT:"#83c9ad",Claude:"#d6a184",Codex:"#d8d8df",Gemini:"#83a9e9",Antigravity:"#aab8ff",Unknown:"#a0a0a0"};
let graph=null,view=null,svg=null,world=null,scale=1,tx=0,ty=0,drag=null,selection=null;
function transform(){if(world)world.setAttribute("transform","translate("+tx+" "+ty+") scale("+scale+")");$("topology-zoom").textContent=Math.round(scale*100)+"%";}
function fit(){if(!svg||!view)return;const w=svg.clientWidth||360,h=svg.clientHeight||440;scale=Math.min(1.15,w/(view.width+30),h/(view.height+30));tx=(w-view.width*scale)/2;ty=(h-view.height*scale)/2;transform();}
function zoom(factor,x,y){if(!svg)return;const w=svg.clientWidth,h=svg.clientHeight;x=x??w/2;y=y??h/2;const next=Math.max(.15,Math.min(3,scale*factor));tx=x-(x-tx)*next/scale;ty=y-(y-ty)*next/scale;scale=next;transform();}
function select(title,detail){$("topology-detail-title").textContent=title;$("topology-detail").textContent=detail;}
function edge(x1,y1,x2,y2,active,label){const mid=(x1+x2)/2;const p=make("path",{d:"M "+x1+" "+y1+" C "+mid+" "+y1+" "+mid+" "+y2+" "+x2+" "+y2,class:"flow-edge"+(active?" recent":""),"marker-end":"url(#flow-arrow)"});p.append(make("title",{},label));world.append(p);}
function node(x,y,name,sub,kind,detail,active){
 const g=make("g",{transform:"translate("+x+" "+y+")",class:"flow-node"+(active?" recent":""),tabindex:0,role:"button","aria-label":name+", "+sub});
 const circular=kind==="user";g.append(circular?make("circle",{r:30,class:"flow-shape"}):make("rect",{x:-34,y:-31,width:68,height:62,rx:8,class:"flow-shape"}));
 const icon=make("path",{d:icons[kind]||"M6 10h20v15H6ZM11 5v5m10-5v5M11 17h1m8 0h1",transform:"translate(-16 -16)",fill:"none",stroke:colors[kind]||"#d7d7d7","stroke-width":kind==="Claude"?2.1:1.8,"stroke-linecap":"round","stroke-linejoin":"round"});g.append(icon);
 if(kind!=="gateway")g.append(make("circle",{cx:-34,cy:0,r:4,class:"flow-port"}));
 if(kind!=="user")g.append(make("circle",{cx:34,cy:0,r:4,class:"flow-port"}));
 g.append(make("text",{y:49,class:"flow-label","text-anchor":"middle"},name),make("text",{y:66,class:"flow-sub","text-anchor":"middle"},sub));
 const action=()=>{selection=name;select(name,detail);for(const n of world.querySelectorAll(".flow-node"))n.classList.toggle("selected",n===g);};g.addEventListener("click",action);g.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();action();}});world.append(g);
}
const recent=t=>Date.now()-t<=5*60000&&t>0;
export function renderTopology(rows,locked=false){
 const host=$("topology-canvas");if(!host)return;
 graph=topology(locked?[]:rows);view=layoutGraph(graph);
 const preserve=!locked&&graph.clients.length>0&&svg&&svg.dataset.unlocked==="true";host.replaceChildren();svg=make("svg",{class:"flow-svg","aria-label":"Peta koneksi MCP, gateway ke client AI ke koneksi pseudonim",role:"group"});svg.dataset.unlocked=String(!locked);const defs=make("defs");const marker=make("marker",{id:"flow-arrow",viewBox:"0 0 10 10",refX:9,refY:5,markerWidth:5,markerHeight:5,orient:"auto-start-reverse"});marker.append(make("path",{d:"M0 0 10 5 0 10Z",fill:"#929292"}));defs.append(marker);svg.append(defs);world=make("g");svg.append(world);host.append(svg);
 const cm=new Map(view.clients.map(x=>[x.name,x])),um=new Map(view.connections.map(x=>[x.id,x]));
 for(const c of view.clients)edge(view.root.x+34,view.root.y,c.x-34,c.y,recent(c.lastSeen),c.name+": "+c.requests+" request");
 for(const l of graph.links){const c=cm.get(l.client),u=um.get(l.connection);edge(c.x+34,c.y,u.x-34,u.y,recent(l.lastSeen),l.requests+" request");}
 node(view.root.x,view.root.y,"RuStudio MCP","Gateway","gateway","Relay permanen di Vercel. Data aktivitas berasal dari Turso. Status perangkat tidak diketahui.",false);
 for(const c of view.clients)node(c.x,c.y,c.name,c.requests.toLocaleString("id-ID")+" request",c.name,"Client perkiraan · "+c.requests+" request · terakhir "+new Date(c.lastSeen).toLocaleString("id-ID"),recent(c.lastSeen));
 for(const u of view.connections)node(u.x,u.y,"User "+u.id.slice(0,6),u.sessions+" sesi","user","ID koneksi pseudonim "+u.id+" · "+u.requests+" request · terakhir "+new Date(u.lastSeen).toLocaleString("id-ID")+". Bukan identitas orang.",recent(u.lastSeen));
 if(!graph.clients.length){world.append(make("text",{x:445,y:view.height/2-8,class:"flow-label","text-anchor":"middle"},locked?"Aktivitas terkunci":"Belum ada koneksi tercatat"),make("text",{x:445,y:view.height/2+14,class:"flow-sub","text-anchor":"middle"},locked?"Buka statistik dengan token admin":"Node muncul saat data penggunaan tersedia"));}
 $("topology-count").textContent=locked?"Private":graph.clients.length+" client · "+graph.connections.length+" koneksi";
 select("Topology","Pilih node untuk melihat detail. Garis terang = aktivitas tercatat dalam 5 menit terakhir, bukan status online langsung.");
 svg.addEventListener("wheel",e=>{e.preventDefault();const r=svg.getBoundingClientRect();zoom(e.deltaY<0?1.12:1/1.12,e.clientX-r.left,e.clientY-r.top);},{passive:false});
 svg.addEventListener("pointerdown",e=>{if(e.target.closest(".flow-node"))return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,tx,ty};svg.setPointerCapture(e.pointerId);svg.classList.add("dragging");});
 svg.addEventListener("pointermove",e=>{if(drag?.id!==e.pointerId)return;tx=drag.tx+e.clientX-drag.x;ty=drag.ty+e.clientY-drag.y;transform();});
 const end=e=>{if(drag?.id===e.pointerId){drag=null;svg.classList.remove("dragging");}};svg.addEventListener("pointerup",end);svg.addEventListener("pointercancel",end);if(preserve)transform();else fit();
}
if($("topology-canvas")){$("topology-in").addEventListener("click",()=>zoom(1.2));$("topology-out").addEventListener("click",()=>zoom(1/1.2));$("topology-fit").addEventListener("click",fit);window.addEventListener("resize",fit);renderTopology([],true);}
