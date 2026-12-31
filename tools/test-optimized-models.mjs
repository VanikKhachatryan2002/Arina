import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import sharp from "sharp";

test("published GLBs use Draco, with textures no larger than 1024 per side",async()=>{
  const dir=new URL("../public/models/",import.meta.url);
  const files=readdirSync(dir,{recursive:true}).filter(file=>file.endsWith(".glb"));
  assert.ok(files.length>0);
  for(const file of files){
    const bytes=readFileSync(new URL(file.replaceAll("\\","/"),dir));
    const end=20+bytes.readUInt32LE(12);
    const json=JSON.parse(bytes.toString("utf8",20,end));
    if(json.meshes?.length)assert.ok(json.extensionsUsed?.includes("KHR_draco_mesh_compression"),file);
    for(const image of json.images??[]){
      const view=json.bufferViews[image.bufferView];
      const start=end+8+(view.byteOffset??0);
      const {width,height}=await sharp(bytes.subarray(start,start+view.byteLength)).metadata();
      assert.ok(width<=1024&&height<=1024,file);
    }
  }
});
