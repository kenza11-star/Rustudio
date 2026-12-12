// Group actual recorded rows. A connection is a pseudonym, not a person.
export function topology(rows){
 const clients=new Map(),connections=new Map(),links=new Map();
 for(const r of rows){
  if(!r||typeof r.connection!=="string"||typeof r.client!=="string")continue;
  const name=r.client==="ChatGPT / OpenAI"?"ChatGPT":r.client==="Gemini / Google"?"Gemini":r.client;
  const c=clients.get(name)||{name,requests:0,lastSeen:0};c.requests+=r.requests;c.lastSeen=Math.max(c.lastSeen,r.lastSeen);clients.set(name,c);
  const u=connections.get(r.connection)||{id:r.connection,requests:0,lastSeen:0,sessions:new Set()};u.requests+=r.requests;u.lastSeen=Math.max(u.lastSeen,r.lastSeen);u.sessions.add(r.session);connections.set(r.connection,u);
  const key=JSON.stringify([name,r.connection]);const l=links.get(key)||{client:name,connection:r.connection,requests:0,lastSeen:0};l.requests+=r.requests;l.lastSeen=Math.max(l.lastSeen,r.lastSeen);links.set(key,l);
 }
 return {clients:[...clients.values()].sort((a,b)=>a.name.localeCompare(b.name)),connections:[...connections.values()].sort((a,b)=>b.lastSeen-a.lastSeen||a.id.localeCompare(b.id)).map(x=>({...x,sessions:x.sessions.size})),links:[...links.values()]};
}
export function layoutGraph(g){
 const spacing=118, height=Math.max(420,Math.max(g.clients.length,g.connections.length)*spacing+110);
 const column=(items,x)=>items.map((v,i)=>({...v,x,y:height/2+(i-(items.length-1)/2)*spacing}));
 return {width:910,height,root:{x:110,y:height/2},clients:column(g.clients,445),connections:column(g.connections,790)};
}
