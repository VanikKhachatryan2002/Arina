import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";

function read(path){
  return readFileSync(new URL("../public/"+path,import.meta.url));
}
for(const person of ["Arina","Vanik"]){
  test(person+" motion tracks bind to every outfit",async()=>{
    const loader=new GLTFLoader();
    const load=async suffix=>(await loader.parseAsync(Uint8Array.from(read("motions/"+person+suffix+".glb")).buffer,"")).animations;
    const animations=await load("");
    assert.deepEqual(animations.map(c=>c.name).sort(),person==="Arina"?["Idle","Run","Walk"]:["Idle","Run"]);
    for(const file of readdirSync(new URL("../public/motions/",import.meta.url)).filter(f=>f.startsWith(person+"-"))){
      const suffix=file.slice(person.length,-4);
      const clips=await load(suffix);
      assert.deepEqual(clips.map(c=>c.name),[suffix.slice(1)]);
      animations.push(...clips);
    }
    const names=new Set(animations.map(c=>c.name));
    for(const name of ["Idle","Run","Dance1","Dance2","Dance3","BackFlip","HandstandFlip","AcrobaticFlip",
      ...(person==="Arina"?["Walk","CuteReaction"]:["BicepFlex","PushUp"])])assert.ok(names.has(name));
    const dir="models/people/"+person+"/";
    for(const file of readdirSync(new URL("../public/"+dir,import.meta.url)).filter(f=>f.endsWith(".glb"))){
      const asset=read(dir+file);
      const scene=JSON.parse(asset.toString("utf8",20,20+asset.readUInt32LE(12)));
      const bones=new Set(scene.skins[0].joints.map(i=>scene.nodes[i].name));
      for(const clip of animations){
        assert.ok(clip.duration>0);
        for(const track of clip.tracks)assert.ok(bones.has(track.name.split(".")[0]),file+" "+track.name);
      }
    }
  });
}
