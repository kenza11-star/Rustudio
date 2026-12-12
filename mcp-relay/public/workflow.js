const $=id=>document.getElementById(id),NS="http://www.w3.org/2000/svg";
const make=(t,a={},v)=>{const e=document.createElementNS(NS,t);for(const [k,x] of Object.entries(a))e.setAttribute(k,String(x));if(v!==undefined)e.textContent=v;return e;};
const names={"ChatGPT / OpenAI":"GPT","Gemini / Google":"Gemini"};
const providers=["Claude","ChatGPT / OpenAI","Codex","Gemini / Google","Antigravity","Cursor","Windsurf","MCP Inspector","Unknown"];
const colors={"Claude":"#c66a3b","ChatGPT / OpenAI":"#167d66","Codex":"#252e39","Gemini / Google":"#396fce","Antigravity":"#3048a6","Cursor":"#343a40","Windsurf":"#007e80","MCP Inspector":"#667085","Unknown":"#777"};
const icons={user:"M16 14a5 5 0 1 0 0-10 5 5 0 0 0 0 10ZM6 27v-3a10 10 0 0 1 20 0v3Z",router:"M8 8h16v16H8ZM12 3v5m8-5v5M3 12h5m-5 8h5m4 4v5m8-5v5m4-17h5m-5 8h5",mcp:"M3 10 16 3l13 7-13 7L3 10Zm0 6 13 7 13-7M3 22l13 7 13-7",studio:"M5 4h15l6 6v6l-6 5 8 8h-8l-10-10v10H5ZM10 9v7h9l3-3-3-4Z",Claude:"M16 3v26M3 16h26M7 7l18 18M25 7 7 25M11 4l10 24M28 11 4 21",Codex:"M5 9l8 7-8 7m12-7h10",Gemini:"M16 2c1 8 6 13 14 14-8 1-13 6-14 14C15 22 10 17 2 16 10 15 15 10 16 2Z",Antigravity:"M4 24 16 5l12 19M10 24l6-9 6 9",GPT:"M16 4a6 6 0 0 1 5 3 6 6 0 0 1 7 7 6 6 0 0 1-2 9 6 6 0 0 1-10 5 6 6 0 0 1-9-4 6 6 0 0 1-4-10 6 6 0 0 1 6-9l7 4 7-4M9 5v15l7 4 7-4V10M3 14l13 7 12-7M7 24l9-5V9"};
let zoom=1,svg=null,width=1120,height=520,fitted=false;
function size(){if(svg){svg.style.width=fitted?(zoom*100)+"%":"max("+(zoom*100)+"%, "+Math.round(zoom*760)+"px)";svg.style.height="auto";$("topology-zoom").textContent=Math.round(zoom*100)+"%";}}
function line(parent,x1,y1,x2,y2,active=false,arrow=false){const m=(x1+x2)/2;parent.append(make("path",{d:"M"+x1+" "+y1+" C"+m+" "+y1+" "+m+" "+y2+" "+x2+" "+y2,class:"wf-line"+(active?" active":""),...(arrow?{"marker-end":"url(#wf-arrow)"}:{})}));}
function node(parent,x,y,w,h,label,sub,kind,color,active=false){const g=make("g",{transform:"translate("+x+" "+y+")",class:"wf-node"+(active?" live":"")});g.append(make("rect",{width:w,height:h,rx:9,fill:"#fff",stroke:color,"stroke-width":1.5}));const icon=icons[kind]||"M6 10h20v15H6ZM11 5v5m10-5v5M11 17h1m8 0h1";g.append(make("path",{d:icon,transform:"translate(13 "+((h-32)/2)+")",fill:"none",stroke:color,"stroke-width":2,"stroke-linecap":"round","stroke-linejoin":"round"}));g.append(make("text",{x:57,y:sub?h/2-2:h/2+5,class:"wf-title"},label));if(sub)g.append(make("text",{x:57,y:h/2+17,class:"wf-sub"},sub));parent.append(g);return g;}
function port(p,x,y){p.append(make("circle",{cx:x,cy:y,r:5,fill:"#fff",stroke:"#777f8a","stroke-width":1.4}));}
export function renderWorkflow(d){
 const host=$("topology-canvas");if(!host)return;
 const active=d?.activeSessions??0,shown=Math.min(active,20),overflow=active>shown,slots=shown+(overflow?1:0),mid=Math.max(185,slots*69/2+44);height=Math.max(520,mid*2+205);width=1120;
 const top=mid-40,routerX=330,mcpX=680,studioX=875;
 svg=make("svg",{viewBox:"0 0 "+width+" "+height,role:"img","aria-label":"Sesi anonim menuju AI Router, MCP dan RuStudio",class:"wf-svg"});const defs=make("defs"),marker=make("marker",{id:"wf-arrow",viewBox:"0 0 10 10",refX:9,refY:5,markerWidth:7,markerHeight:7,orient:"auto"});marker.append(make("path",{d:"M0 0 10 5 0 10Z",fill:"#67717e"}));defs.append(marker);svg.append(defs);const g=make("g");svg.append(g);host.replaceChildren(svg);
 const set=new Map((d?.providers??[]).map(p=>[p.client,p]));const recent=(d?.providers??[]).filter(x=>x.active>0);
 $("live-active").textContent=d?String(active):"—";$("live-providers").textContent=d?(recent.map(x=>names[x.client]||x.client).join(", ")||"Tidak ada"):"—";$("live-time").textContent=d?new Date().toLocaleTimeString("id-ID"):"Menunggu";$("topology-count").textContent=d?active+" sesi aktif":"Menunggu data";
 for(let i=0;i<slots;i++){const y=mid-(slots-1)*69/2+i*69;line(g,218,y,routerX,mid,true);node(g,34,y-25,184,50,i===shown?"+"+(active-shown)+" sesi":"User "+(i+1),"", "user","#527aa3",true);port(g,218,y);}
 if(!slots)g.append(make("text",{x:126,y:mid-5,"text-anchor":"middle",class:"wf-title"},d?"Belum ada sesi aktif":"Memuat sesi"),make("text",{x:126,y:mid+16,"text-anchor":"middle",class:"wf-sub"},"Node muncul otomatis"));
 line(g,590,mid,mcpX,mid,active>0,true);line(g,815,mid,studioX,mid,active>0,true);
 const visible=providers.filter(p=>p!=="Unknown"||set.has(p)).filter(p=>!["Windsurf","MCP Inspector"].includes(p)||set.has(p));
 const start=Math.max(35,(width-(visible.length*115-15))/2),step=115,py=Math.max(mid+145,slots*69+76),branchY=py-30;
 for(let i=0;i<visible.length;i++){const p=visible[i],x=start+i*step,cx=x+50,isActive=(set.get(p)?.active??0)>0;g.append(make("path",{d:"M460 "+(top+80)+" V"+(branchY-8)+" Q460 "+branchY+" 452 "+branchY+" H"+cx+" V"+py,class:"wf-line provider"+(isActive?" active":"")}));}
 node(g,routerX,top,260,80,"AI Router","Client AI terdeteksi","router","#7056a3",active>0);port(g,routerX,mid);port(g,590,mid);port(g,460,top+80);
 node(g,mcpX,top+7,135,66,"MCP","Relay","mcp","#37835c",active>0);port(g,mcpX,mid);port(g,815,mid);
 node(g,studioX,top+7,208,66,"RuStudio","Tujuan MCP","studio","#d05282",active>0);port(g,studioX,mid);
 for(let i=0;i<visible.length;i++){const p=visible[i],x=start+i*step,c=colors[p],a=set.get(p)?.active??0,kind=names[p]||p;const n=make("g",{transform:"translate("+x+" "+py+")",opacity:a?1:.58});n.append(make("rect",{width:100,height:85,rx:9,fill:"#fff",stroke:a?c:"#b9bec7","stroke-width":a?1.6:1}));n.append(make("path",{d:icons[kind]||"M6 10h20v15H6ZM11 5v5m10-5v5",transform:"translate(34 10)",fill:"none",stroke:c,"stroke-width":2,"stroke-linecap":"round","stroke-linejoin":"round"}));n.append(make("text",{x:50,y:60,"text-anchor":"middle",class:"wf-provider"},names[p]||p),make("text",{x:50,y:75,"text-anchor":"middle",class:"wf-sub"},a?a+" sesi":"Tidak aktif"));g.append(n);port(g,x+50,py);}
 size();
}
if($("topology-canvas")){$("topology-in").onclick=()=>{zoom=Math.min(3,zoom*1.2);size()};$("topology-out").onclick=()=>{zoom=Math.max(.5,zoom/1.2);size()};$("topology-fit").onclick=()=>{zoom=1;fitted=true;size();$("topology-canvas").scrollTo(0,0);};}
