import React, { useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

const snow = "#eef5ff", wood = "#8c4835", gold = "#ffc577";
const shapes = {
  box: new THREE.BoxGeometry(),
  ball: new THREE.SphereGeometry(1, 24, 16),
  cone: new THREE.ConeGeometry(1, 1, 12),
  pillar: new THREE.CylinderGeometry(1, 1, 1, 24),
};

export function Piece({ kind = "box", p, s, c, r, glow = 0 }) {
  return <mesh position={p} scale={s} rotation={r} geometry={shapes[kind]}>
    <meshStandardMaterial color={c} emissive={c} emissiveIntensity={glow} />
  </mesh>;
}
export const Ball = props => <Piece kind="ball" {...props} />;
export const row = (n, draw) => Array.from({length:n}, (_, i) => <React.Fragment key={i}>{draw(i)}</React.Fragment>);

function Kitten({ pet, onPet, still }) {
  const head = useRef(), tail = useRef();
  useFrame(({clock}) => {
    const t = still ? 0 : clock.elapsedTime;
    head.current.rotation.z = pet ? -.22 : .065 * Math.sin(t * 1.5);
    tail.current.rotation.z = -.7 + .25 * Math.cos(t * 2);
  });
  return <group position={[-1.48,0,2.4]} onClick={e=>{e.stopPropagation(); onPet();}}>
    <Ball p={[0,.02,0]} s={[.88,.035,.53]} c="#817998" />
    <group ref={tail} position={[.35,.21,0]}>
      <Ball p={[0,.48,0]} s={[.15,.62,.16]} c={snow}/>
    </group>
    <Ball p={[0,.55,0]} s={[.49,.58,.44]} c={snow}/>
    {[-1,1].map(k=><Ball key={k} p={[k*.26,.16,.32]} s={[.23,.15,.23]} c={snow}/>)}
    <Ball p={[0,.87,0]} s={[.55,.19,.51]} c="#c52f49"/>
    <Piece p={[.3,.63,.46]} s={[.22,.53,.08]} r={[0,0,.28]} c="#ee4658"/>
    <group ref={head} position={[0,1.44,0]}>
      <Ball s={[.69,.61,.61]} c={snow}/>
      {[-1,1].map(k=><group key={k}>
        <Piece kind="cone" p={[k*.43,.48,0]} s={[.29,.67,.31]} r={[0,0,-k*.29]} c={snow}/>
        <Piece kind="cone" p={[k*.45,.52,.13]} s={[.17,.38,.19]} r={[0,0,-k*.29]} c="#ffa6ae"/>
        <Ball p={[k*.25,.02,.57]} s={[.083,pet?.018:.11,.066]} c="#201626"/>
        {!pet && <Ball p={[k*.25-.02,.06,.63]} s={.026} c="white" glow={1}/>}
        <Ball p={[k*.4,-.1,.48]} s={[.095,.045,.04]} c="#ffafb0"/>
        <Ball p={[k*.078,-.145,.588]} s={[.117,.098,.066]} c="white"/>
      </group>)}
      <Ball p={[0,-.08,.66]} s={[.064,.046,.035]} c="#a94b62"/>
    </group>
  </group>;
}

function Pane({x=0,y=1.65,w=1.12,h=1.5,night=false}) {
  return <group position={[x,y,0]}>
    <Piece s={[w+.2,h+.2,.15]} c="#542d31"/>
    <Piece p={[0,0,.09]} s={[w,h,.08]} c={night?"#45609a":gold} glow={night?.28:1.4}/>
    {night && <>
      <Ball p={[.91,1.12,.14]} s={[.32,.32,.02]} c="#ffebbc" glow={1}/>
      {row(35,i=><Ball p={[(i*13%31)/10-1.5,(i*11%34)/10-1.65,.15]} s={.018} c="white" glow={1}/>)}
      {row(6,i=><Piece kind="cone" p={[-1.24+.5*i,-1.25+i%3*.1,.16]} s={[.31,.95+i%3*.2,.018]} c="#183451"/>)}
    </>}
    <Piece p={[0,0,.19]} s={[w,.07,.07]} c={wood}/>
    <Piece p={[0,0,.19]} s={[.07,h,.07]} c={wood}/>
    <Piece p={[0,-h/2,.18]} s={[w+.36,.14,.36]} c={night?wood:snow}/>
  </group>;
}

function Cottage({ enter }) {
  return <group position={[.5,0,-2]} onClick={e=>{e.stopPropagation();enter();}}>
    <Piece p={[0,1.47,-1]} s={[5.4,2.94,2]} c={wood}/>
    {row(12,i=><Piece p={[0,.12+i*.24,0]} s={[5.55,.22,.09]} c={i%2?wood:"#a9593c"}/>)}
    <Piece kind="cone" p={[0,3.92,-1.5]} s={[3.69,2,3.69]} r={[0,Math.PI/4,0]} c="#77382c"/>
    <Piece p={[1.73,4,-1]} s={[.63,2,.65]} c="#733832"/>
    <Piece p={[1.73,5,-1]} s={[.78,.2,.78]} c={snow}/>
    {[-1,1].map(k=><group key={k}>
      <group position={[k*1.5,4.04,-.52]} rotation={[0,0,-k*.6]}>
        <Piece s={[3.78,.32,4.6]} c="#542638"/>
        <Piece p={[0,.27,0]} s={[4.1,.34,4.76]} c={snow}/>
        {row(10,i=><Ball p={[-1.79+i*.39,-.16,2.32]} s={.069} c={i%2?gold:"#fff2cf"} glow={2}/>)}
      </group>
      <Pane x={k*1.78}/>
    </group>)}
    <Piece p={[0,1.2,.1]} s={[1.44,2.4,.2]} c="#432030"/>
    <Piece p={[0,1.14,.2]} s={[1.24,2.28,.1]} c="#235054"/>
    <Ball p={[.45,1,.31]} s={.077} c={gold} glow={.55}/>
    {row(14,i=><Ball p={[.32*Math.cos(i*.45),1.62+.32*Math.sin(i*.45),.31]} s={.115} c={i%4?"#297856":"#e44143"}/>)}
    <Piece p={[0,.09,.5]} s={[1.8,.18,.88]} c="#c4b7c5"/>
    <pointLight position={[0,2.6,1.6]} intensity={10} color="#ff9944"/>
  </group>;
}

function Pines() {
  return [-1,1].map(k=><group key={k}>{row(8,i=><group position={[k*(4.42+i*1.28),0,i%3*2-3]} scale={.72+(i*7%5)*.115}>
    {row(3,j=><group position={[0,1.35+j*1.23,0]}>
      <Piece kind="cone" s={[1.4-j*.21,2.95,1.4-j*.21]} c="#13394b"/>
      <Piece kind="cone" p={[0,.26,0]} s={[1.36-j*.21,2.8,1.36-j*.21]} c={snow}/>
    </group>)}
  </group>)}</group>);
}

function Present({open,show}) {
  return <group position={[1.45,0,2]} rotation={[0,-.28,0]} onClick={e=>{e.stopPropagation();show();}}>
    <Piece p={[0,.59,0]} s={[1.54,1.17,1.45]} c="#9f2045"/>
    <Piece p={[0,.59,0]} s={[.27,1.18,1.48]} c={gold}/>
    <group position={[0,open?1.72:1.24,0]} rotation={[0,0,open?-.22:0]}>
      <Piece s={[1.68,.28,1.6]} c="#d73655"/>
      <Piece s={[.29,.3,1.63]} c={gold}/>
      {[-1,1].map(k=><mesh key={k} position={[k*.32,.31,0]} scale={[1,.57,1]} rotation={[0,0,k*.47]}>
        <torusGeometry args={[.32,.084,10,28]}/><meshStandardMaterial color={gold}/>
      </mesh>)}
    </group>
    {open && <pointLight position={[0,1.5,.52]} intensity={4} color={gold}/>}
  </group>;
}

function Room({still, open, show}) {
  const fire = useRef();
  useFrame(({clock})=>{
    if (!still) fire.current.scale.y = 1 + Math.sin(clock.elapsedTime*7)*.085;
  });
  return <>
    <Piece p={[0,4,-3.4]} s={[32,9,.25]} c="#68392e"/>
    {row(23,i=><Piece p={[i-11,4,-3.25]} s={[.96,9,.09]} c={i%2?"#8d503a":"#99583c"}/>)}
    <Pane x={1.93} y={3.05} w={3.1} h={3.5} night/>
    <Piece p={[-1.8,1.42,-2]} s={[3.35,2.84,1.86]} c="#a35c47"/>
    <Piece p={[-1.8,4.57,-2.6]} s={[2.45,4,.98]} c="#744137"/>
    <Piece p={[-1.8,1.07,-1]} s={[2.45,2.14,.19]} c="#241420"/>
    <Piece p={[-1.8,2.89,-2]} s={[3.77,.29,2.31]} c="#4d2630"/>
    <Piece p={[-1.8,.12,-.9]} s={[3.45,.24,1.1]} c="#643732"/>
    <group ref={fire} position={[-1.8,.22,-.8]}>
      {row(7,i=><Ball p={[(i-3)*.254,.37,0]} s={[.22,.45+(i*5%4)*.17,.2]} c={i%2?"#ffad26":"#ff4a06"} glow={1.5}/>)}
    </group>
    <pointLight position={[-1.66,1,.2]} intensity={16} color="#ff922e"/>
    {row(18,i=><Ball p={[-4.25+i*.5,5.78-.62*Math.cos(i*.83),-1]} s={.09} c={gold} glow={2}/>)}
    {row(4,i=><group position={[-3+i*.7,3.34,-1.6]}>
      <Piece kind="pillar" s={[.13,.62,.13]} c="#ffe4bb"/>
      <Ball p={[0,.42,0]} s={[.06,.13,.06]} c={gold} glow={2}/>
    </group>)}
    <Ball p={[0,.01,2]} s={[3.57,.04,2.44]} c="#bd6c5f"/>
    <Ball p={[0,.04,2]} s={[3.35,.025,2.28]} c="#87394c"/>
    <Present open={open} show={show}/>
  </>;
}

function Flower({index,selected,pick,still}) {
  const bloom = useRef();
  useFrame((_,dt)=>{
    const target = selected ? 1.28 : .81;
    bloom.current.scale.setScalar(still ? target : THREE.MathUtils.damp(bloom.current.scale.x,target,6,dt));
  });
  return <group position={[(index-1.5)*1.86,0,-.45]} onClick={e=>{e.stopPropagation();pick(index);}}>
    <Piece kind="pillar" p={[0,.48,0]} s={[.58,.96,.58]} c="#a55d51"/>
    <Piece kind="pillar" p={[0,.94,0]} s={[.66,.21,.66]} c="#e89469"/>
    <Piece kind="pillar" p={[0,1.73,0]} s={[.05,1.54,.05]} c="#339453"/>
    {[-1,1].map(k=><Ball key={k} p={[k*.28,1.58,0]} s={[.18,.47,.14]} r={[0,0,-k*.87]} c="#52ae69"/>)}
    <group ref={bloom} position={[0,2.56+index%2*.32,0]}>
      {row(8,i=><group rotation={[0,0,i*Math.PI/4]}>
        <Ball p={[0,.39,0]} s={[.23,.36,.17]} c={["#ff789c","#fff4da","#c695ff","#ffac48"][index]}/>
      </group>)}
      <Ball p={[0,0,.14]} s={.26} c={gold} glow={.3}/>
    </group>
  </group>;
}

function Butterfly({flower, still}) {
  const insect = useRef(), wings = useRef();
  useFrame(({clock},dt)=>{
    const t = still ? 0 : clock.elapsedTime;
    const target = flower < 0 ? Math.sin(t*.56)*2 : (flower-1.5)*1.86;
    const pos = insect.current.position;
    pos.x = still ? target : THREE.MathUtils.damp(pos.x,target,3,dt);
    pos.y = 4.16 + .16*Math.sin(t*2.1);
    wings.current.scale.x = .75 + .24*Math.cos(t*12);
  });
  return <group ref={insect} position={[0,4.16,.4]} rotation={[0,0,.26]}>
    <group ref={wings}>
      {[-1,1].map(k=><group key={k}>
        <Ball p={[.19*k,.1,0]} s={[.15,.25,.06]} r={[0,0,-k*.78]} c="#ffac53" glow={.55}/>
        <Ball p={[.16*k,-.14,0]} s={[.13,.14,.06]} c="#f67963" glow={.3}/>
        <Ball p={[.24*k,.17,.06]} s={.043} c="white"/>
      </group>)}
    </group>
    <Ball s={[.05,.22,.055]} c="#5a3224"/>
  </group>;
}

function Garden({pick, flower, still}) {
  return <>
    <Butterfly flower={flower} still={still}/>
    {row(11,i=><group position={[(i-5)*2.3,0,-4]}>
      <Piece p={[0,3.2,0]} s={[.09,6.4,.11]} c="#437576"/>
      <Piece p={[-(i-5)*.57,7.85,0]} s={[.1,Math.hypot(2.9,(i-5)*1.14),.1]} r={[0,0,Math.atan((i-5)*1.14/2.9)]} c="#589184"/>
      <Ball p={[0,4.68,0]} s={.09} c={gold} glow={2}/>
    </group>)}
    <Piece p={[0,9.3,-4]} s={[15,.14,.16]} c="#437576"/>
    <Piece p={[0,6.4,-4]} s={[32,.13,.12]} c="#437576"/>
    <Piece p={[0,4.86,-4]} s={[32,.13,.11]} c="#437576"/>
    {row(4,i=><Flower index={i} selected={flower===i} pick={pick} still={still}/>)}
    <pointLight position={[0,3,2]} intensity={9} color="#ffe4b9"/>
  </>;
}

function Flurries({still}) {
  const points = useRef();
  const coords = useMemo(()=>Float32Array.from({length:1800},(_,i)=>Math.random()*(i%3===0?30:16)-(i%3===0?15:6)),[]);
  useFrame(({clock})=> {
    if (still) return;
    points.current.position.x = Math.sin(clock.elapsedTime*.4)*.42;
    points.current.position.y = -(clock.elapsedTime*.42%16);
  });
  return <group ref={points}>
    {[0,16].map(y=><points key={y} position={[0,y,0]}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[coords,3]}/></bufferGeometry>
      <pointsMaterial color="white" size={2.5} transparent opacity={.76} sizeAttenuation={false}/>
    </points>)}
  </group>;
}

function View({place,still,pet,onPet,enter,open,show,flower,pick}) {
  const size = useThree(s=>s.size);
  const room = place===1;
  return <>
    <FitCamera zoom={Math.min(size.width/8.6,size.height/12.6)}/>
    <fog attach="fog" args={[room?"#643333":"#243762",16,32]}/>
    <hemisphereLight args={[room?"#ffe0af":"#ebefff","#dbadce",room?1.55:1.85]}/>
    <directionalLight position={[5,8,4]} intensity={1.78} color={room?"#ffcc92":"#edefff"}/>
    <Piece p={[0,-.16,0]} s={[96,.32,65]} c={room?"#9a533a":place===2?"#498375":"#bccfed"}/>
    {!room && <>
      <Pines/>
      <Ball p={[-2.82,4.75,-8]} s={.53} c="#fff3cf" glow={2}/>
      <Flurries still={still}/>
    </>}
    {place===0 && <><Cottage enter={enter}/>{row(11,i=><Ball p={[.51+i*.12+(-1)**i*.13,.005,-.5+i*.64]} s={[.09,.012,.16]} c="#97aed2"/>)}</>}
    {room && <Room still={still} open={open} show={show}/>}
    {place===2 && <Garden pick={pick} flower={flower} still={still}/>}
    <Kitten pet={pet} onPet={onPet} still={still}/>
  </>;
}

function FitCamera({zoom}) {
  const camera = useThree(s=>s.camera);
  React.useLayoutEffect(()=>{
    camera.zoom=zoom;
    camera.lookAt(0,2.88,0);
    camera.updateProjectionMatrix();
  },[camera,zoom]);
  return null;
}

export default function WinterGift(props) {
  return <Canvas orthographic camera={{position:[0,5.6,15],near:.1,far:70}} dpr={[1,1.5]}
    frameloop={props.still?"demand":"always"} fallback={props.backup}>
    <View {...props}/>
  </Canvas>;
}
