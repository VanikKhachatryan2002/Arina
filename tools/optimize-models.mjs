import {NodeIO} from "@gltf-transform/core";
import {ALL_EXTENSIONS} from "@gltf-transform/extensions";
import {draco,textureCompress} from "@gltf-transform/functions";
import draco3d from "draco3d";
import sharp from "sharp";
import {mkdir,readdir,readFile,writeFile,rename} from "node:fs/promises";
import {join,dirname} from "node:path";
import {fileURLToPath} from "node:url";

const root=fileURLToPath(new URL("../",import.meta.url));
const models=join(root,"public/models");
const backup=join(root,".model-backups",Date.now().toString());
const dry=process.argv.includes("--dry-run");
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  "draco3d.decoder":await draco3d.createDecoderModule({}),
  "draco3d.encoder":await draco3d.createEncoderModule({})
});
const size=n=>(n/1048576).toFixed(2)+" MiB";
let before=0,after=0;
function signature(doc){
  const r=doc.getRoot();
  return JSON.stringify([r.listNodes().map(n=>n.getName()),r.listSkins().map(s=>s.listJoints().length),
    r.listAnimations().map(a=>a.listChannels().length),r.listTextures().length,
    r.listMeshes().map(m=>m.listPrimitives().map(p=>[p.listSemantics().sort(),p.listTargets().length]))]);
}
for(const name of (await readdir(models,{recursive:true})).filter(n=>/\.glb$/i.test(n)).sort()){
  const file=join(models,name),source=await readFile(file);
  const doc=await io.readBinary(source),initial=signature(doc);
  const compressed=doc.getRoot().listExtensionsUsed().some(e=>e.extensionName==="KHR_draco_mesh_compression");
  const oversized=doc.getRoot().listTextures().some(t=>Math.max(...t.getSize())>1024);
  let result=source;
  if(!compressed||oversized){
    if(oversized)await doc.transform(textureCompress({encoder:sharp,resize:[1024,1024]}));
    await doc.transform(draco({quantizePosition:15,quantizeNormal:12,quantizeTexcoord:14}));
    const bytes=await io.writeBinary(doc);
    const check=await io.readBinary(bytes);
    if(signature(check)!==initial||check.getRoot().listTextures().some(t=>Math.max(...t.getSize())>1024))
      throw Error("Validation failed for "+name);
    if(bytes.length<source.length||oversized)result=bytes;
    if(!dry&&result!==source){
      const original=join(backup,name);
      await mkdir(dirname(original),{recursive:true});
      await writeFile(original,source,{flag:"wx"});
      await writeFile(file+".tmp",result,{flag:"wx"});
      await rename(file+".tmp",file);
    }
  }
  before+=source.length;after+=result.length;
  console.log(name,size(source.length),"->",size(result.length));
}
console.log(dry?"Dry run":"Total",size(before),"->",size(after));
if(!dry&&before!==after)console.log("Originals:",backup);
