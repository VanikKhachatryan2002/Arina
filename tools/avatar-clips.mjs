// Extract only animation buffers. Each Avaturn export also embeds a full textured person.
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
const shared={Idle:"WhiteTshirt",Run:"Run",Dance1:"Dancing",Dance2:"Dancing2",Dance3:"Dancing3",AcrobaticFlip:"AcrobaticFlip",BackFlip:"BackAcrobaticFlip",HandstandFlip:"HandstandFlip"};
mkdirSync("public/motions",{recursive:true});
for(const person of ["Arina","Vanik"]){
  const clips=person==="Arina"?{...shared,Walk:"ModelWalk",CuteReaction:"CuteReaction"}:{...shared,BicepFlex:"BicepFlex",PushUp:"PushUp"};
  const {Idle,Walk,Run,...optional}=clips;
  exportClips(person,Object.fromEntries(Object.entries({Idle,Walk,Run}).filter(([,file])=>file)));
  for(const [name,file] of Object.entries(optional))exportClips(person,{[name]:file},"-"+name);
}

function exportClips(person,clips,suffix=""){
  const out={asset:{version:"2.0"},nodes:[],animations:[],accessors:[],bufferViews:[],scenes:[{nodes:[]}],scene:0};
  const chunks=[];
  let offset=0;
  for(const [name,suffix] of Object.entries(clips)){
    // Neither base avatar contains an idle. Use the supplied idle take for both rigs.
    const actor=name==="Idle"?"Vanik":person;
    const bytes=readFileSync("public/models/people/"+actor+"/"+actor+suffix+".glb");
    const end=20+bytes.readUInt32LE(12);
    const data=JSON.parse(bytes.toString("utf8",20,end));
    const ids=new Map();
    function copy(index){
      if(ids.has(index))return ids.get(index);
      const accessor=data.accessors[index],view=data.bufferViews[accessor.bufferView];
      // glTF Transform may pack many channel accessors into a single view.
      if(view.byteStride||accessor.componentType!==5126)throw Error("Expected contiguous float animation tracks");
      const start=end+8+(view.byteOffset||0)+(accessor.byteOffset||0);
      const length=4*accessor.count*({SCALAR:1,VEC3:3,VEC4:4}[accessor.type]);
      chunks.push(bytes.subarray(start,start+length));
      const bufferView=out.bufferViews.push({buffer:0,byteOffset:offset,byteLength:length})-1;
      offset+=length;
      const id=out.accessors.push({...accessor,bufferView,byteOffset:0})-1;
      ids.set(index,id);
      return id;
    }
    for(const anim of data.animations){
      anim.name=name;
      for(const s of anim.samplers){s.input=copy(s.input);s.output=copy(s.output)}
      for(const {target} of anim.channels){
        const bone=data.nodes[target.node].name.replace(/^mixamorig[:_]?/i,"");
        let index=out.nodes.findIndex(n=>n.name===bone);
        if(index<0){index=out.nodes.push({name:bone})-1;out.scenes[0].nodes.push(index)}
        target.node=index;
      }
      out.animations.push(anim);
    }
  }
  out.buffers=[{byteLength:offset}];
  const json=Buffer.from(JSON.stringify(out));
  const size=Math.ceil(json.length/4)*4;
  const header=Buffer.alloc(20+size+8,32);
  [0x46546c67,2,header.length+offset,size,0x4e4f534a].forEach((n,i)=>header.writeUInt32LE(n,i*4));
  json.copy(header,20);
  header.writeUInt32LE(offset,20+size);
  header.writeUInt32LE(0x004e4942,24+size);
  writeFileSync("public/motions/"+person+suffix+".glb",Buffer.concat([header,...chunks]));
}
