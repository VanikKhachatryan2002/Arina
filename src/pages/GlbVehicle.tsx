import React,{Suspense,useEffect,useMemo} from "react";
import {useModel} from "../components/model-cache.mjs";
import {useFrame} from "@react-three/fiber";
import {modelUrl,vehicles} from "../data/vehicles";
import {cars} from "./vehicles.mjs";
import {prepareShowroomModel} from "./showroom-model.mjs";

type Props={
  model:number;
  preview?:string;
  driver?:{speed:number;steer?:number;slip?:number};
  fallback:React.ReactNode;
  children?:React.ReactNode;
};

class VehicleBoundary extends React.Component<Pick<Props,"fallback"|"children">>{
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true}}
  render(){return this.state.failed?this.props.fallback:this.props.children}
}

function Instance({model,preview,driver}:Omit<Props,"fallback">){
  const entry=vehicles[model];
  const file=preview||entry.file;
  const {scene}=useModel(modelUrl(file));
  const unit=useMemo(()=>prepareShowroomModel(scene,cars[model],file==="vulkan.glb",!preview&&entry.reverse),
    [scene,model,file,entry,preview]);
  useEffect(()=>()=>unit.dispose(),[unit]);
  useFrame((_,dt)=>{
    if(!driver)return;
    for(const pivot of unit.steering)pivot.rotation.y=-(driver.steer||0)*.47+(driver.slip||0)*.9;
    for(const wheel of unit.wheels)wheel.rotation.x+=driver.speed*dt/(cars[model].radius||.36);
  });
  return <primitive object={unit.root} dispose={null}/>;
}

export function GlbVehicle({fallback,children,...props}:Props){
  return <VehicleBoundary key={props.preview||props.model} fallback={fallback}>
    <Suspense fallback={null}>
      <Instance {...props}/>
      {children}
    </Suspense>
  </VehicleBoundary>;
}
