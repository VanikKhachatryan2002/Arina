import React,{useMemo} from "react";
import * as THREE from "three";

// Each pair is the inner and outer edge of a folded panel, in rig coordinates.
function Fold({rows,color}){
  const geometry=useMemo(()=>{
    const g=new THREE.BufferGeometry(),indices=[];
    for(let i=0;i<rows.length*2-2;i+=2)indices.push(i,i+1,i+2,i+2,i+1,i+3);
    g.setIndex(indices);
    g.setAttribute("position",new THREE.Float32BufferAttribute(rows.flat(),3));
    g.computeVertexNormals();
    return g;
  },[rows]);
  return <mesh geometry={geometry}><meshStandardMaterial color={color} side={THREE.DoubleSide} roughness={.92}/></mesh>;
}

function Trim({points,radius,color,metal=0}){
  const path=useMemo(()=>new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),[points]);
  return <mesh><tubeGeometry args={[path,28,radius,7,false]}/>
    <meshStandardMaterial color={color} metalness={metal} roughness={.52}/></mesh>;
}

// Continuous stand wraps the nape and tucks into the shoulder seam.
const stand=Array.from({length:25},(_,i)=>{
  const a=.78+i*(Math.PI-.78)/24;
  const x=Math.sin(a),z=Math.cos(a);
  return [.096*x,.69-.026*Math.max(z,0),-.052+.099*z,
          .132*x,.623,-.057+.122*z];
});
const collar=[
  [.031,.553,.095, .115,.526,.09],
  [.041,.58,.079, .104,.561,.066],
  [.052,.597,.063, .09,.594,.035],
  ...stand
];
const tuckedCollar=[
  [.023,.55,.11, .046,.521,.12],
  [.038,.573,.093, .055,.557,.1],
  [.044,.601,.081, .073,.595,.086],
  [.057,.662,.039, .085,.622,.048],
  ...stand
];
const buttons=[[.054,.137],[.135,.136],[.214,.135],[.295,.131],[.375,.115],[.454,.111],[.528,.087]];
const lapel=[
  [.002,.295,.146, .016,.31,.151],
  [.027,.394,.137, .107,.426,.128],
  [.05,.492,.119, .145,.513,.093],
  [.06,.523,.113, .108,.539,.097],
  [.066,.538,.104, .143,.546,.076],
  [.074,.57,.085, .122,.588,.054],
  [.083,.613,.03, .104,.632,.002]
];

export const VanikStyle=React.memo(function VanikStyle({home}){
  const points=home?collar:tuckedCollar;
  return <>
    {buttons.filter(([y])=>home||y>.31).map(([y,z])=>
      <mesh key={y} position={[0,y,z+(home ? .002:.013)]} scale={[.006,.006,.003]}>
        <sphereGeometry args={[1,12,8]}/><meshStandardMaterial color="#d7c4a6" roughness={.37}/>
      </mesh>)}
    {[-1,1].map(s=><group key={s} scale={[s,1,1]}>
      <Fold rows={points} color="#e4dac9"/>
      <Trim points={[points[0].slice(0,3),points[0].slice(3),points[1].slice(3)]} radius={.002} color="#b6a996"/>
      <Trim points={points.slice(0,4).map(r=>r.slice(0,3))} radius={.0014} color="#c8bba6"/>
      {!home&&<>
        <Fold rows={lapel} color="#383b43"/>
        <Trim points={lapel.map(row=>row.slice(0,3))} radius={.0025} color="#24252a"/>
        <Trim points={[[.098,.084,.113],[.128,.131,.097],[.161,.192,.069]]} radius={.007} color="#292b31"/>
        {[.055,.16,.264].map(y=><mesh key={y} position={[.065,y,.137]} scale={[.013,.013,.006]}>
          <sphereGeometry args={[1,16,10]}/><meshStandardMaterial color="#151619" roughness={.48}/>
        </mesh>)}
      </>}
    </group>)}
  </>;
});
