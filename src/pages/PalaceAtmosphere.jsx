import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

function seededRandom(seed = 42) {
  return () => { seed = seed * 16807 % 2147483647; return (seed - 1) / 2147483646; };
}

function glowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "rgba(255,245,218,1)");
  gradient.addColorStop(0.12, "rgba(255,231,183,.7)");
  gradient.addColorStop(0.4, "rgba(255,206,151,.13)");
  gradient.addColorStop(1, "rgba(255,196,151,0)");
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

function RepeatedSpheres({ items, roughness = 0.8, emissive = "#000000" }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const object = new THREE.Object3D();
    const color = new THREE.Color();
    items.forEach((item, index) => {
      object.position.set(...item.position);
      object.rotation.set(...(item.rotation || [0, 0, 0]));
      object.scale.set(...item.scale);
      object.updateMatrix();
      ref.current.setMatrixAt(index, object.matrix);
      ref.current.setColorAt(index, color.set(item.color));
    });
    ref.current.instanceMatrix.needsUpdate = true;
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [items]);
  return <instancedMesh ref={ref} args={[null, null, items.length]}>
    <sphereGeometry args={[1, 8, 6]} />
    <meshStandardMaterial roughness={roughness} emissive={emissive} emissiveIntensity={0.18} />
  </instancedMesh>;
}

export function Candle({ position, glow, tall = false }) {
  const height = tall ? 0.62 : 0.32;
  return <group position={position}>
    <mesh position={[0, height / 2, 0]}>
      <cylinderGeometry args={[0.065, 0.075, height, 12]} />
      <meshStandardMaterial color="#eee2c9" roughness={0.7} />
    </mesh>
    <mesh position={[0, height + 0.07, 0]} scale={[0.032, 0.09, 0.032]}>
      <sphereGeometry args={[1, 8, 8]} />
      <meshBasicMaterial color="#ffe0a1" toneMapped={false} />
    </mesh>
    <sprite position={[0, height + 0.07, 0]} scale={[0.65, 0.65, 0.65]}>
      <spriteMaterial map={glow} transparent opacity={0.55} depthWrite={false} toneMapped={false} />
    </sprite>
    <mesh position={[0, 0.025, 0]}>
      <cylinderGeometry args={[0.12, 0.14, 0.05, 16]} />
      <meshStandardMaterial color="#ba955e" metalness={0.75} roughness={0.3} />
    </mesh>
  </group>;
}

function Sky({ quality, glow }) {
  const positions = useMemo(() => {
    const random = seededRandom(9);
    const result = new Float32Array((quality === "high" ? 680 : 280) * 3);
    for (let i = 0; i < result.length; i += 3) {
      result[i] = (random() - 0.5) * 100;
      result[i + 1] = 12 + random() * 37;
      result[i + 2] = -100 + random() * 120;
    }
    return result;
  }, [quality]);
  return <>
    <points>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[positions, 3]} /></bufferGeometry>
      <pointsMaterial map={glow} color="#dce6ff" size={0.24} transparent opacity={0.9} depthWrite={false} fog={false} />
    </points>
    <group position={[-3.8, 9.5, -95]}>
      <sprite scale={[23,23,1]}><spriteMaterial map={glow} color="#aad4ff" transparent opacity={.29} blending={THREE.AdditiveBlending} depthWrite={false} fog={false}/></sprite>
      <mesh><sphereGeometry args={[1.84, 40, 24]} /><meshBasicMaterial color="#f0e7d5" fog={false} /></mesh>
      <sprite scale={[10, 10, 1]}><spriteMaterial map={glow} color="#c7d6ff" transparent opacity={0.23} depthWrite={false} fog={false} /></sprite>
      {[[-0.45, 0.36, 1.42, 0.27], [0.51, -0.31, 1.4, 0.32], [0.3, 0.72, 1.34, 0.16], [-0.64, -0.53, 1.29, 0.19]].map(([x, y, z, r], i) =>
        <mesh key={i} position={[x, y, z]}><circleGeometry args={[r, 20]} /><meshBasicMaterial color="#d4d0c7" transparent opacity={0.35} fog={false} /></mesh>)}
    </group>
  </>;
}

function GlassRoof() {
  const geometry = useMemo(() => {
    const positions = [], indices = [];
    const segments = 40;
    for (let i = 0; i <= segments; i++) {
      const angle = i / segments * Math.PI;
      positions.push(Math.cos(angle) * 6.04, 3.65 + Math.sin(angle) * 6.04, -50);
      positions.push(Math.cos(angle) * 6.04, 3.65 + Math.sin(angle) * 6.04, 6);
      if (i < segments) { const a = i * 2; indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices); geo.computeVertexNormals();
    return geo;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <>
    <mesh geometry={geometry}>
      <meshPhysicalMaterial color="#adc7e9" metalness={0.2} roughness={0.12} transparent opacity={0.13} side={THREE.DoubleSide} depthWrite={false} />
    </mesh>
    {[Math.PI / 6, Math.PI / 3, Math.PI / 2, 2 * Math.PI / 3, 5 * Math.PI / 6].map(angle =>
      <mesh key={angle} position={[Math.cos(angle) * 5.96, 3.65 + Math.sin(angle) * 5.96, -22]}>
        <boxGeometry args={[0.045, 0.045, 56]} />
        <meshStandardMaterial color="#a89978" metalness={0.7} roughness={0.36} />
      </mesh>)}
  </>;
}

function RoseGarden({ quality, glow, reducedMotion }) {
  const points = useRef();
  const roses = useMemo(() => {
    const random = seededRandom(27);
    const petals = [], leaves = [], stems = [], fallen = [];
    const colors = ["#b94b68", "#e9a5b5", "#d58099", "#f0d7d6"];
    const rows = quality === "high" ? 26 : 17;
    for (const side of [-1, 1]) {
      for (let row = 0; row < rows; row++) {
        for (let column = 0; column < 3; column++) {
          const x = side * (2.17 + column * .85 + random() * .64);
          const z = -51.2 - row / (rows - 1) * 20 + (random()-.5)*.75;
          const height = .74 + random() * .55 + column*.12;
          const color = colors[Math.floor(random() * colors.length)];
          stems.push({ position: [x, height / 2 + 0.2, z], scale: [0.017, height / 2, 0.017], color: "#365a3e" });
          for (let j = 0; j < 3; j++) leaves.push({ position: [x + (j % 2 ? 0.11 : -0.11), 0.35 + j * 0.2, z], scale: [0.18, 0.045, 0.07], rotation: [0, j * 1.8, 0.45], color: j % 2 ? "#395943" : "#4f6d4d" });
          const tilt=random()*.7;
          const size=.62+random()*.42;
          for (let j = 0; j < 19; j++) {
            const angle=j*2.4;
            const radius=(.025+.095*j/19)*size;
            const curl=j/19;
            petals.push({
              position:[x+Math.cos(angle)*radius,height+.26-curl*.063+Math.sin(angle)*tilt*radius,z+Math.sin(angle)*radius],
              scale:[(.053+curl*.061)*size,(.09-curl*.022)*size,.018*size],
              rotation:[.13+curl*.94,-angle-Math.PI/2,.17+tilt*.42],color
            });
          }
        }
      }
    }
    for (let i = 0; i < (quality === "high" ? 160 : 70); i++) {
      fallen.push({ position: [(random() - 0.5) * 3.4, 0.018, -5 - random() * 65], scale: [0.045, 0.008, 0.07], rotation: [0, random() * Math.PI, 0], color: colors[i % 3] });
    }
    return { petals, leaves, stems, fallen };
  }, [quality]);
  const fireflies = useMemo(() => {
    const random = seededRandom(45), data = new Float32Array((quality === "high" ? 65 : 22) * 3);
    for (let i = 0; i < data.length; i += 3) { data[i] = (random() - 0.5) * 8; data[i + 1] = 0.6 + random() * 2; data[i + 2] = -51 - random() * 21; }
    return data;
  }, [quality]);
  useFrame(({ clock }) => { if (points.current && !reducedMotion) points.current.position.y = Math.sin(clock.elapsedTime * 0.3) * 0.07; });
  return <>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.03, -62]}>
      <planeGeometry args={[12, 24]} /><meshStandardMaterial color="#343b3b" roughness={0.95} />
    </mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, -62]}>
      <planeGeometry args={[3.6, 24]} /><meshStandardMaterial color="#5a5450" roughness={0.58} metalness={0.08} />
    </mesh>
    {[-1, 1].map(side => <group key={side}>
      <mesh position={[side * 3.92, 0.09, -62]}><boxGeometry args={[3.7, 0.18, 23.5]} /><meshStandardMaterial color="#1a302b" roughness={1} /></mesh>
      <mesh position={[side * 1.9, 0.09, -62]}><boxGeometry args={[0.13, 0.18, 24]} /><meshStandardMaterial color="#a69c87" roughness={0.7} /></mesh>
      <mesh position={[side * 5.9, 0.8, -62]}><boxGeometry args={[0.3, 1.6, 24]} /><meshStandardMaterial color="#283b39" roughness={0.9} /></mesh>
      {[-52, -60, -68].map(z => <group key={z} position={[side * 1.94, 0.18, z]}>
        <mesh position={[0, 0.05, 0]}><boxGeometry args={[0.36, 0.1, 0.36]} /><meshStandardMaterial color="#57504c" /></mesh>
        <Candle position={[0, 0.1, 0]} glow={glow} tall />
      </group>)}
    </group>)}
    {Array.from({ length: 12 }, (_, i) => <mesh key={i} position={[0, 0.008, -51 - i * 2]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[3.6, 0.018]} /><meshStandardMaterial color="#888991" roughness={0.9} />
    </mesh>)}
    {[-52, -61, -70].map(z => <group key={z} position={[0, 0, z]}>
      <mesh position={[0, 2.55, 0]}><torusGeometry args={[2, 0.035, 6, 36, Math.PI]} /><meshStandardMaterial color="#b9a170" metalness={0.7} roughness={0.35} /></mesh>
      {[-2, 2].map(x => <mesh key={x} position={[x, 1.28, 0]}><cylinderGeometry args={[0.035, 0.05, 2.56, 8]} /><meshStandardMaterial color="#a58f69" metalness={0.7} roughness={0.4} /></mesh>)}
    </group>)}
    <RepeatedSpheres items={roses.petals} roughness={0.6} />
    <RepeatedSpheres items={roses.leaves} />
    <RepeatedSpheres items={roses.stems} />
    <RepeatedSpheres items={roses.fallen} roughness={0.8} />

    <points ref={points}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[fireflies, 3]} /></bufferGeometry>
      <pointsMaterial map={glow} color="#ffe1a0" size={0.13} transparent opacity={0.7} depthWrite={false} />
    </points>
    {[-51,-54,-57,-60,-63,-66,-69,-72].flatMap(z=>[-1,1].map(s=><sprite key={s+":"+z}
      position={[s*1.99,1.16,z+.21]} scale={[1.44,1.44,1]}>
      <spriteMaterial map={glow} color="#ffc775" transparent opacity={.56}
        depthWrite={false} blending={THREE.AdditiveBlending}/>
    </sprite>))}
    {[-52,-61,-70].flatMap(z=>[-1,1].map(side=><sprite key={side+":"+z} position={[side*2.12,1.14,z+.25]} scale={[2.35,2.35,1]}>
      <spriteMaterial map={glow} color="#ffb653" transparent opacity={.96} depthWrite={false} blending={THREE.AdditiveBlending}/>
    </sprite>))}
    <group position={[0,0,-76.8]}>
      <mesh><cylinderGeometry args={[2.2,2.38,.96,48]}/><meshStandardMaterial color="#797879"/></mesh>
      <mesh position={[0,.52,0]}><cylinderGeometry args={[2.1,2.1,.07,48]}/><meshStandardMaterial color="#417189" roughness={.21} metalness={.4}/></mesh>
      <mesh position={[0,1.15,0]}><cylinderGeometry args={[.13,.38,1.25,16]}/><meshStandardMaterial color="#d7c1a6"/></mesh>
      <mesh position={[0,1.67,0]}><cylinderGeometry args={[.9,.25,.31,32]}/><meshStandardMaterial color="#ceb9a3"/></mesh>
      <mesh position={[0,2.12,0]}><cylinderGeometry args={[.044,.1,.65,12]}/><meshStandardMaterial color="#a37c44"/></mesh>
      {Array.from({length:12},(_,i)=><group rotation={[0,i*Math.PI/6,0]} key={i}>
        <mesh><tubeGeometry args={[new THREE.QuadraticBezierCurve3(new THREE.Vector3(0,2.44,0),new THREE.Vector3(.81,3.01,0),new THREE.Vector3(1.44,.58,0)),18,.014,5,false]}/>
          <meshStandardMaterial color="#addbff" transparent opacity={.66} roughness={.15} metalness={.44}/>
        </mesh>
      </group>)}
      <pointLight position={[0,1,1.8]} intensity={8} distance={6} color="#ffd09d"/>
    </group>
    <mesh position={[0, 0.28, -73.7]}><boxGeometry args={[12, 0.56, 0.3]} /><meshStandardMaterial color="#b1a99b" /></mesh>
    {Array.from({ length: 15 }, (_, i) => <mesh key={i} position={[-5.6 + i * 0.8, 0.8, -73.7]}><cylinderGeometry args={[0.055, 0.08, 0.7, 8]} /><meshStandardMaterial color="#c6bdac" /></mesh>)}
    <mesh position={[0, 1.2, -73.7]}><boxGeometry args={[12, 0.12, 0.4]} /><meshStandardMaterial color="#c6bdac" /></mesh>
    <pointLight position={[0, 3.5, -68]} intensity={14} distance={14} color="#ffd8a8" decay={2} />
    <pointLight position={[0, 3.5, -54]} intensity={16} distance={14} color="#ffd8a8" decay={2} />
    <pointLight position={[0, 3.5, -60]} intensity={quality === "high" ? 23 : 18} distance={26} color="#e7bdac" decay={2} />
  </>;
}

export default function PalaceAtmosphere({ quality, reducedMotion }) {
  const glow = useMemo(glowTexture, []);
  useEffect(() => () => glow.dispose(), [glow]);
  return <>
    <Sky quality={quality} glow={glow} />
    <GlassRoof />
    <RoseGarden quality={quality} glow={glow} reducedMotion={reducedMotion} />
    {[-1, 1].flatMap(side => [-6, -22, -38].map(z => <group key={side + ":" + z} position={[side * 5, 0, z + 1.2]}>
      <mesh position={[0, 0.36, 0]}><cylinderGeometry args={[0.21, 0.27, 0.72, 12]} /><meshStandardMaterial color="#d3c6ad" roughness={0.55} /></mesh>
      <Candle position={[0, 0.74, 0]} glow={glow} tall />
    </group>))}
    {[-10, -26, -42].map(z => <group key={z} position={[0, 6.9, z]}>
      <mesh position={[0, 1.2, 0]}><cylinderGeometry args={[0.013, 0.013, 2.4, 6]} /><meshStandardMaterial color="#c9af7c" metalness={0.7} /></mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.8, 0.035, 6, 32]} /><meshStandardMaterial color="#c9af7c" metalness={0.8} roughness={0.3} /></mesh>
      {Array.from({ length: quality === "high" ? 8 : 5 }, (_, i) => {
        const a = i / (quality === "high" ? 8 : 5) * Math.PI * 2;
        return <Candle key={i} position={[Math.cos(a) * 0.8, 0, Math.sin(a) * 0.8]} glow={glow} />;
      })}
      <pointLight position={[0, -0.4, 0]} intensity={30} distance={16} color="#ffd3a1" decay={2} />
    </group>)}
  </>;
}
