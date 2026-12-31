import fs from "node:fs";
const source="https://api.openstreetmap.org/api/0.6/map.json?bbox=44.513,40.180,44.521,40.184";
const {elements}=JSON.parse(fs.readFileSync(process.argv[2],"utf8"));
const nodes=new Map();
const tenth=x=>Math.round(x*10)/10;
for(const e of elements)if(e.type==="node")nodes.set(e.id,[tenth((44.51255-e.lon)*85150),tenth((e.lat-40.17768)*111100)]);
const ways=new Map(elements.filter(e=>e.type==="way").map(e=>[e.id,e]));
const points=id=>ways.get(id).nodes.map(i=>nodes.get(i));
const prev=JSON.parse(fs.readFileSync("src/pages/yerevan-center.json","utf8"));
const buildings=[];
for(const [id,{tags={},nodes:ids}] of ways){
  if(!tags.building||ids[0]!==ids.at(-1)||prev.buildings.some(b=>b.id===id))continue;
  const p=points(id);
  if(!p.some(([x,z])=>z>343&&z<595&&Math.abs(.74*x+.67*z-49)<68||x>-210&&x<-139&&z>270&&z<370))continue;
  buildings.push({id,points:p,levels:Number(tags["building:levels"])||null});
}
const map={source,credit:prev.credit,buildings,approach:points(1253192546).slice(0,-2),
  tumanyan:[...points(430415466).slice(0,-1),...points(134193298).slice(0,-1),...points(1534661984),...points(134193308).slice(1)],
  square:points(84795434),pool:points(49770050),avenue:points(1181099232)};
fs.writeFileSync("src/pages/abovyan-north.json",JSON.stringify(map)+"\n");
console.log(buildings.length,map.approach,map.tumanyan);
