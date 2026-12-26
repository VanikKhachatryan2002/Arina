// Offline importer for our local tangent plane, in metres. See YEREVAN.md.
import fs from "node:fs";
const url="https://api.openstreetmap.org/api/0.6/map.json?bbox=44.506,40.173,44.519,40.182";
async function download(){
  const response=await fetch(url,{headers:{"User-Agent":"ArinaYerevanScene/1.0 local map"}});
  if(!response.ok)throw Error("OSM "+response.status);
  return response.json();
}
const source=process.argv[2]?JSON.parse(fs.readFileSync(process.argv[2],"utf8")):await download();
const nodes=new Map();
const tenth=n=>Math.round(n*10)/10;
function district([x,z]){
  return Math.hypot(x,z)<166||z>75&&z<332&&Math.abs(.738*x+.675*z-52)<58;
}
const buildings=[],fixtures=[],lanes=[],water=[];
for(const {type,id,lat,lon,tags} of source.elements){
  if(type!=="node")continue;
  const p=[tenth((44.51255-lon)*85150),tenth((lat-40.17768)*111100)];
  nodes.set(id,p);
  if(!tags||!district(p))continue;
  const kind=tags.highway||tags.amenity||tags.natural;
  if(["crossing","traffic_signals","street_lamp","bench","waste_basket","tree"].includes(kind))fixtures.push({id,kind,p});
}
const gallery=source.elements.find(e=>e.type==="relation"&&e.id===2983284);
const galleryOutline=gallery?.members.find(m=>m.role==="outer")?.ref;
if(!galleryOutline)throw Error("Missing gallery outline in the Republic Square extract");
for(const {type,id,nodes:ids,tags={}} of source.elements){
  if(type!=="way")continue;
  const points=ids.map(i=>nodes.get(i));
  if(points.some(p=>!p))throw Error("Missing OSM nodes in way "+id);
  if(!points.some(district))continue;
  if(id===1132931823)water.push({id,points});
  if(id===galleryOutline)buildings.push({id,points,levels:+gallery.tags["building:levels"]||null});
  if(id!==galleryOutline&&tags.building&&tags.building!=="construction"&&ids[0]===ids.at(-1)){
    buildings.push({id,points,levels:Number(tags["building:levels"])||null,material:tags["building:facade:material"],color:tags["building:facade:colour"]});
  }
  if(tags.lanes&&tags.highway)lanes.push({id,points,count:Number(tags.lanes),width:parseFloat(tags.width)||null});
}
if(!water.length||!buildings.some(w=>w.id===31664493))throw Error("Incomplete extract");
const map={source:url,credit:"© OpenStreetMap contributors, ODbL 1.0",buildings,fixtures,lanes,water};
fs.writeFileSync("src/pages/yerevan-center.json",JSON.stringify(map)+"\n");
console.log(buildings.length,fixtures.length,lanes.length);
