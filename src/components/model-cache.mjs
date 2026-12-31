import {useLayoutEffect} from "react";
import {useGLTF} from "@react-three/drei";
import {disposeFinishes} from "../pages/showroom-model.mjs";

useGLTF.setDecoderPath(import.meta.env.BASE_URL+"draco/");

const entries=new Map();
function evict(url,entry){
  if(entry.users||entries.get(url)!==entry)return;
  entries.delete(url);
  clearTimeout(entry.timer);
  useGLTF.clear(url);
  const resources=new Set();
  for(const scene of entry.asset.scenes){
    disposeFinishes(scene);
    scene.traverse(node=>{
      if(!node.isMesh)return;
      resources.add(node.geometry);
      if(node.skeleton)resources.add(node.skeleton);
      for(const material of [node.material].flat()){
        resources.add(material);
        for(const value of Object.values(material))if(value?.isTexture)resources.add(value);
      }
    });
  }
  for(const resource of resources)resource.dispose();
}

// Keep the two most recently released files warm for rapid switches and StrictMode.
export function useModel(url){
  const asset=useGLTF(url);
  useLayoutEffect(()=>{
    const entry=entries.get(url)??{asset,users:0};
    entries.set(url,entry);
    clearTimeout(entry.timer);
    entry.users++;
    return ()=>{
      if(--entry.users)return;
      entries.delete(url);
      entries.set(url,entry);
      entry.timer=setTimeout(()=>evict(url,entry),30000);
      const idle=[...entries].filter(([,value])=>!value.users);
      for(const [key,value] of idle.slice(0,-2)){
        clearTimeout(value.timer);
        value.timer=setTimeout(()=>evict(key,value),500);
      }
    };
  },[asset,url]);
  return asset;
}
