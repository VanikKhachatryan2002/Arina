import React, { Component, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {VisitButton,RideInvite} from "./SharedVisit.jsx";
import Emotions from "./Emotions.jsx";
import RunToggle from "./RunToggle.jsx";
import MuseumVisitors from "./MuseumVisitors.jsx";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, MeshReflectorMaterial } from "@react-three/drei";
import * as THREE from "three";
import { besideVisitor,GALLERY_BENCHES as BENCHES, stepGalleryMovement } from "./museum-navigation.mjs";

const BASE = import.meta.env.BASE_URL;
import { createMuseumCollection } from "./museum-collection.mjs";
import PalaceDetail from "./PalaceDetail.jsx";
import PalaceAtmosphere from "./PalaceAtmosphere.jsx";
import { joystickVector } from "./museum-input.mjs";
const clamp = THREE.MathUtils.clamp;
const formatDate = (date) => new Intl.DateTimeFormat("ru", { day: "numeric", month: "long", year: "numeric" }).format(new Date(date + "T12:00:00"));
const asset = (path) => BASE + path.replace(/^\//, "");

function makeOak() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext("2d");
  let seed = 17;
  const random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  for (let plank = 0; plank < 8; plank++) {
    const x = plank * 128;
    const lightness = 40 + random() * 12;
    ctx.fillStyle = "hsl(30, 39%, " + lightness + "%)";
    ctx.fillRect(x, 0, 128, 1024);
    for (let grain = 0; grain < 210; grain++) {
      const gx = x + random() * 128;
      ctx.strokeStyle = "rgba(62, 34, 13," + (0.025 + random() * 0.13) + ")";
      ctx.lineWidth = 0.4 + random() * 1.4;
      ctx.beginPath();
      for (let y = 0; y <= 1024; y += 16) {
        const dx = Math.sin(y * 0.008 + grain) * (1 + random() * 3);
        if (y === 0) ctx.moveTo(gx + dx, y); else ctx.lineTo(gx + dx, y);
      }
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(35, 21, 10, 0.55)";
    ctx.fillRect(x, 0, 1.5, 1024);
    const joint = (plank % 3) * 320 + 100;
    ctx.fillRect(x, joint, 128, 1.5);
    ctx.fillStyle = "rgba(255, 231, 191, 0.2)";
    ctx.fillRect(x + 2, 0, 1, 1024);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 7);
  texture.anisotropy = 8;
  return texture;
}

function makePlaque(title, date, index) {
  const canvas = document.createElement("canvas");
  canvas.width = 768; canvas.height = 192;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#eee7d8"; ctx.fillRect(0, 0, 768, 192);
  ctx.fillStyle = "#82704c"; ctx.font = "24px sans-serif";
  ctx.fillText(String(index + 1).padStart(2, "0") + "  /  ВАНИК И АРИНА", 28, 40);
  ctx.fillStyle = "#332f29"; ctx.font = "30px Georgia";
  const words = title.split(" ");
  let line = "", y = 85;
  for (const word of words) {
    if (ctx.measureText(line + word).width > 705 && line) {
      ctx.fillText(line.trim(), 28, y); y += 36; line = "";
    }
    line += word + " ";
  }
  ctx.fillText(line.trim(), 28, y);
  ctx.fillStyle = "#776b57"; ctx.font = "23px sans-serif";
  ctx.fillText(formatDate(date), 28, 174);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function Box({ position, size, color = "#e5dfd2", metalness = 0, roughness = 0.6, ...props }) {
  return <mesh position={position} castShadow receiveShadow {...props}>
    <boxGeometry args={size} />
    <meshStandardMaterial color={color} metalness={metalness} roughness={roughness} />
  </mesh>;
}

function Arch({ z, depth = 0.22, color = "#d8d0c0" }) {
  const shape = useMemo(() => {
    const s = new THREE.Shape();
    s.absarc(0, 3.65, depth > 1 ? 5.98 : 5.82, 0, Math.PI, false);
    s.lineTo(-6.22, 3.65);
    s.absarc(0, 3.65, 6.22, Math.PI, 0, true);
    s.closePath();
    return s;
  }, [depth]);
  return <mesh position={[0, 0, z]} receiveShadow>
    <extrudeGeometry args={[shape, { depth, bevelEnabled: false, curveSegments: 48 }]} />
    <meshStandardMaterial color={color} roughness={0.85} side={THREE.DoubleSide} />
  </mesh>;
}

function Column({ x, z }) {
  return <group position={[x, 0, z]}>
    <Box position={[0, 0.14, 0]} size={[0.78, 0.28, 0.78]} />
    <Box position={[0, 0.32, 0]} size={[0.61, 0.12, 0.61]} />
    <mesh position={[0, 1.94, 0]} castShadow receiveShadow>
      <cylinderGeometry args={[0.21, 0.27, 3.12, 24]} />
      <meshStandardMaterial color="#e9d5b8" roughness={0.75} />
    </mesh>
    <Box position={[0, 3.51, 0]} size={[0.55, 0.18, 0.55]} />
    <Box position={[0, 3.68, 0]} size={[0.78, 0.16, 0.78]} />
  </group>;
}

function Bench({ z }) {
  return <group position={[0, 0, z]}>
    <Box position={[0, 0.51, 0]} size={[2.7, 0.16, 0.8]} color="#322f26" roughness={0.35} />
    <Box position={[0, 0.4, 0]} size={[2.8, 0.12, 0.84]} color="#68472d" />
    {[-1.1, 1.1].flatMap(x => [-0.26, 0.26].map(d => <Box key={x + ":" + d} position={[x, 0.2, d]} size={[0.08, 0.4, 0.08]} color="#65513a" metalness={0.5} />))}
  </group>;
}

function Painting({ work }) {
  const { gl } = useThree();
  const [texture, setTexture] = useState(null);
  useEffect(() => {
    let cancelled = false, ownedTexture;
    new THREE.TextureLoader().load(asset(work.src), loaded => {
      if (cancelled) { loaded.dispose(); return; }
      ownedTexture = loaded;
      loaded.colorSpace = THREE.SRGBColorSpace;
      loaded.anisotropy = gl.capabilities.getMaxAnisotropy();
      setTexture(loaded);
    }, undefined, () => { /* Keep the readable plaque when artwork fails to load. */ });
    return () => { cancelled = true; ownedTexture?.dispose(); };
  }, [work.src, gl]);
  const aspect = texture ? texture.image.width / texture.image.height : 1.33;
  const height = Math.min(2.15, 2.9 / aspect);
  const width = height * aspect;
  const plaque = useMemo(() => makePlaque(work.label, work.date, work.index), [work.label, work.date, work.index]);
  useEffect(() => () => plaque.dispose(), [plaque]);
  const target = useMemo(() => { const o = new THREE.Object3D(); o.position.set(0, 2.25, 0); return o; }, []);
  const rotation = work.side === -1 ? Math.PI / 2 : -Math.PI / 2;
  return <group position={[work.side * 5.76, 0, work.z]} rotation={[0, rotation, 0]}>
    <Box position={[0, 2.4, 0]} size={[width + 0.35, height + 0.35, 0.13]} color="#47351d" />
    <Box position={[0, 2.4, 0.065]} size={[width + 0.28, height + 0.28, 0.1]} color="#ad8545" metalness={0.72} roughness={0.3} />
    <Box position={[0, 2.4, 0.126]} size={[width + 0.15, height + 0.15, 0.04]} color="#dec288" metalness={0.6} roughness={0.3} />
    <Box position={[0, 2.4, 0.155]} size={[width + 0.055, height + 0.055, 0.03]} color="#322315" />
    <mesh position={[0, 2.4, 0.18]}>
      <planeGeometry args={[width, height]} />
      <meshStandardMaterial map={texture || plaque} roughness={0.72} />
    </mesh>
    <mesh position={[0, 0.92, 0.1]}>
      <planeGeometry args={[1.1, 0.275]} />
      <meshBasicMaterial map={plaque} />
    </mesh>
    <primitive object={target} />
    <Box position={[0, 3.94, 0.6]} size={[0.46, 0.06, 0.15]} color="#493f30" metalness={0.7} />
    <spotLight position={[0, 3.86, 1.2]} target={target} color="#ffe6bd" intensity={31} distance={8} angle={0.68} penumbra={0.95} decay={2} />
  </group>;
}

function Hall({ works, quality, reducedMotion }) {
  const oak = useMemo(makeOak, []);
  useEffect(() => () => oak.dispose(), [oak]);
  return <>
    <color attach="background" args={["#090f22"]} />
    <fog attach="fog" args={["#11182c", 35, 110]} />
    <hemisphereLight args={["#abc7ff", "#4f3449", .38]} />
    <ambientLight intensity={0.085} />

    <directionalLight position={[3, 10, -18]} intensity={.58} color="#d4dfff" castShadow={quality === "high"} shadow-mapSize={[1024, 1024]} shadow-camera-left={-7} shadow-camera-right={7} shadow-camera-top={12} shadow-camera-bottom={-12} shadow-normalBias={0.035} />
    <Environment resolution={64}>
      <Lightformer form="rect" intensity={1.8} color="#b6caff" position={[0, 8, -18]} rotation={[Math.PI / 2, 0, 0]} scale={[9, 40, 1]} />
      <Lightformer form="rect" intensity={0.8} color="#ffe0b1" position={[0, 3, 5]} scale={[8, 5, 1]} />
    </Environment>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -22]} receiveShadow>
      <planeGeometry args={[12, 56]} />
      {quality === "high" ? <MeshReflectorMaterial map={oak} bumpMap={oak} bumpScale={0.018} resolution={512} blur={[280, 90]} mixBlur={0.78} mixStrength={0.65} mirror={0.3} color="#c5a47c" metalness={0.12} roughness={0.32} depthScale={0.5} minDepthThreshold={0.6} maxDepthThreshold={1.4} /> : <meshPhysicalMaterial map={oak} bumpMap={oak} bumpScale={0.018} roughness={0.3} clearcoat={0.7} />}
    </mesh>
    {[-1, 1].map(side => <group key={side}>
      <Box position={[side * 6.12, 4.75, -22]} size={[0.24, 9.5, 56]} color="#203e46" />
      <Box position={[side * 5.96, 0.2, -22]} size={[0.1, 0.4, 56]} color="#39271e" />
      <Box position={[side * 5.9, 0.43, -22]} size={[0.16, 0.08, 56]} color="#9a7747" />
      <Box position={[side * 5.94, 3.75, -22]} size={[0.2, 0.16, 56]} color="#765535" />
      <Box position={[side * 5.86, 3.89, -22]} size={[0.32, 0.12, 56]} color="#dfc99b" />
      <Box position={[side * 5.8, 0.025, -22]} size={[0.22, 0.02, 56]} color="#5e4128" />
      {[-6, -14, -22, -30, -38, -46, 5].map(z => <Column key={z} x={side * 5.5} z={z} />)}
    </group>)}
    <PalaceDetail high={quality==="high"}/>
    <PalaceAtmosphere quality={quality} reducedMotion={reducedMotion} />
    {[-46, -38, -30, -22, -14, -6, 5].map(z => <Arch key={z} z={z} />)}
    {[-1, 1].map(side => <Box key={side} position={[side * 4.65, 4.75, -50.15]} size={[3, 9.5, 0.3]} color="#21434b" />)}
    <Box position={[0, 7.8, -50.15]} size={[6.3, 3.4, 0.3]} color="#21434b" />
    <mesh position={[0, 3.05, -50]}><torusGeometry args={[3.08, 0.12, 8, 48, Math.PI]} /><meshStandardMaterial color="#bda477" metalness={0.65} roughness={0.35} /></mesh>
    <Box position={[0, 4.75, 6.15]} size={[12.5, 9.5, 0.3]} color="#203e46" />
    {BENCHES.map(z => <Bench key={z} z={z} />)}
    {works.map(work => <Painting key={work.index} work={work} />)}
  </>;
}

function Player({ role, running, setRunning, input, works, onNearby, destination, resetToken, onReady, onPassage, onGarden }) {
  const { camera, gl } = useThree();
  const angles = useRef({ yaw: 0, pitch: 0 });
  const velocity = useRef(new THREE.Vector2());
  const scratch = useMemo(() => ({ forward: new THREE.Vector3(), offset: new THREE.Vector3(), euler: new THREE.Euler(0, 0, 0, "YXZ") }), []);
  const timer = useRef(0);
  useEffect(() => { onReady(gl.domElement); return () => onReady(null); }, [gl, onReady]);
  useEffect(() => {
    if (destination) {
      camera.position.set(destination.x ?? 0, 1.65, destination.z);
      angles.current = { yaw: destination.yaw ?? (destination.side === -1 ? Math.PI / 2 : -Math.PI / 2), pitch: destination.pitch ?? 0.08 };
    } else {
      camera.position.set(role ? (role==="vanik" ? -.88 : .88) : 0, 1.65, 2.65);
      angles.current = { yaw: 0, pitch: 0.025 };
    }
    velocity.current.set(0, 0);
    scratch.euler.set(angles.current.pitch, angles.current.yaw, 0);
    camera.quaternion.setFromEuler(scratch.euler);
  }, [destination, resetToken, camera, scratch, role]);
  useEffect(() => {
    const element = gl.domElement;
    let dragging = false, lastX = 0, lastY = 0, lookPointer = null;
    const down = e => {
      if (!running || e.target !== element || document.pointerLockElement === element) return;
      dragging = true; lookPointer = e.pointerId; lastX = e.clientX; lastY = e.clientY;
      element.setPointerCapture?.(e.pointerId);
    };
    const move = e => {
      if (!running) return;
      const locked = document.pointerLockElement === element;
      if (!locked && (!dragging || e.pointerId !== lookPointer)) return;
      const dx = locked ? e.movementX : e.clientX - lastX;
      const dy = locked ? e.movementY : e.clientY - lastY;
      angles.current.yaw -= dx * 0.0018;
      angles.current.pitch = clamp(angles.current.pitch - dy * 0.0018, -1.12, 1.12);
      lastX = e.clientX; lastY = e.clientY;
    };
    const up = e => { if (e.pointerId === lookPointer) { dragging = false; lookPointer = null; } };
    const lock = () => { if (!document.pointerLockElement && running) setRunning(false); };
    const blur = () => { input.current.keys.clear(); velocity.current.set(0, 0); setRunning(false); };
    element.addEventListener("pointerdown", down);
    document.addEventListener("pointermove", move);
    document.addEventListener("pointerup", up);
    document.addEventListener("pointercancel", up);
    document.addEventListener("pointerlockchange", lock);
    window.addEventListener("blur", blur);
    return () => {
      element.removeEventListener("pointerdown", down); document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerup", up); document.removeEventListener("pointercancel", up);
      document.removeEventListener("pointerlockchange", lock); window.removeEventListener("blur", blur);
    };
  }, [gl, running, setRunning, input]);
  useFrame((_, frameDelta) => {
    const dt = Math.min(frameDelta, 0.05);
    if (running) {
      const keys = input.current.keys;
      const x = Number(keys.has("KeyD") || keys.has("ArrowRight")) - Number(keys.has("KeyA") || keys.has("ArrowLeft"));
      const z = Number(keys.has("KeyW") || keys.has("ArrowUp")) - Number(keys.has("KeyS") || keys.has("ArrowDown"));
      stepGalleryMovement(camera.position, velocity.current, { x: x + input.current.touch.x, y: z + input.current.touch.y, run:input.current.run||keys.has("ShiftLeft")||keys.has("ShiftRight") }, angles.current.yaw, dt);
      scratch.euler.set(angles.current.pitch, angles.current.yaw, 0);
      camera.quaternion.setFromEuler(scratch.euler);
    } else velocity.current.set(0, 0);
    timer.current += dt;
    if (timer.current > 0.2) {
      timer.current = 0;
      camera.getWorldDirection(scratch.forward);
      let closest = null, distance = 5.4;
      for (const work of works) {
        scratch.offset.set(work.side * 5.76, 2.4, work.z).sub(camera.position);
        const d = scratch.offset.length();
        if (d < distance && scratch.offset.normalize().dot(scratch.forward) > 0.72) { closest = work; distance = d; }
      }
      onNearby(closest);
      onPassage(camera.position.z < -70 ? "next" : camera.position.z > 4.45 ? "previous" : null);
      onGarden(camera.position.z < -49.5);
    }
  });
  return null;
}

class SceneBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) return <div className="museum-failure"><h2>Не удалось открыть галерею.</h2><p>Для прогулки по галерее нужна поддержка WebGL. Попробуйте другой браузер или откройте альбом.</p><a href="new-album.html">Открыть альбом ↗</a></div>;
    return this.props.children;
  }
}

function TouchPad({ input }) {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const pointer = useRef(null);
  const move = e => {
    if (pointer.current !== e.pointerId) return;
    const vector = joystickVector(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
    input.current.touch = vector;
    setKnob({ x: vector.x * 29, y: -vector.y * 29 });
  };
  const stop = e => {
    if (e?.pointerId !== undefined && pointer.current !== e.pointerId) return;
    pointer.current = null; input.current.touch = { x: 0, y: 0 }; setKnob({ x: 0, y: 0 });
  };
  return <div className="museum-joystick-wrap">
    <button className="museum-joystick" aria-label="Джойстик: удерживай и веди пальцем для движения" onPointerDown={e => {
      e.preventDefault(); pointer.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); move(e);
    }} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}
      onKeyDown={e => { const arrows = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }; if (arrows[e.key]) { e.preventDefault(); const [x, y] = arrows[e.key]; input.current.touch = { x, y }; setKnob({ x: x * 29, y: -y * 29 }); } }} onKeyUp={() => stop()} onBlur={() => stop()}>
      <span className="museum-joystick-directions" aria-hidden="true">↑<span>←<i />→</span>↓</span>
      <span className="museum-joystick-knob" style={{ transform: "translate(" + knob.x + "px," + knob.y + "px)" }} />
    </button><span className="museum-joystick-label">ДВИЖЕНИЕ</span>
  </div>;
}

export default function MuseumPage({visit,back}={}) {
  const [archive, setArchive] = useState(null);
  const meeting=visit?.meeting?.place==="museum"?visit.meeting.pose:null;
  const [room, setRoom] = useState(meeting?.[0]??0);
  const [query, setQuery] = useState("");
  const [passage, setPassage] = useState(null);
  const [inGarden, setInGarden] = useState(!!meeting&&meeting[2]<-49.5);
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const works = useMemo(() => archive?.works.filter(work => work.room === room) || null, [archive, room]);
  const roomStories = useMemo(() => archive?.stories.filter(story => story.room === room) || [], [archive, room]);
  const searchResults = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    return archive?.stories.filter(story => !term || [story.chapter, story.date, story.note, ...story.works.map(work => work.label)].some(value => value?.toLocaleLowerCase().includes(term))) || [];
  }, [archive, query]);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [running, setRunning] = useState(false);
  const [entered, setEntered] = useState(!!meeting);
  const [collection, setCollection] = useState(false);
  const [story, setStory] = useState(null);
  const [nearby, setNearby] = useState(null);
  const [destination, setDestination] = useState(()=>meeting?besideVisitor(meeting):null);
  const [resetToken, setResetToken] = useState(0);
  const [quality, setQuality] = useState(() => window.matchMedia("(pointer: coarse), (max-width: 768px)").matches ? "balanced" : "high");
  const [dragMode, setDragMode] = useState(false);
  const input = useRef({ keys: new Set(), touch: { x: 0, y: 0 } });
  const canvas = useRef(null);
  const closeButton = useRef(null);
  const coarse = window.matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 0;
  const onReady = useCallback(element => { canvas.current = element; setReady(Boolean(element)); }, []);
  const pause = useCallback(() => {
    if (document.pointerLockElement) document.exitPointerLock();
    input.current.keys.clear(); input.current.touch = { x: 0, y: 0 };
    setRunning(false);
  }, []);
  const cue=visit?.pair?.place==="museum"?visit.pair:null;
  const preview=visit?.solo?.[visit.role||"arina"]?.place==="museum"||visit?.museumPreview;
  const finishGesture=useCallback(point=>{
    setDestination(point);
    setResetToken(n=>n+1);
    input.current.keys.clear();
  },[]);
  useEffect(()=>{if(cue||preview)pause()},[cue,preview,pause]);
  useEffect(()=>()=>visit?.closePreview(),[]);
  const enter = () => {
    setEntered(true); setRunning(true); setCollection(false); setStory(null);
    if (!coarse && canvas.current?.requestPointerLock) {
      try { const request = canvas.current.requestPointerLock(); request?.catch(() => setDragMode(true)); }
      catch { setDragMode(true); }
    } else setDragMode(true);
  };
  const inspect = useCallback(work => { pause(); setCollection(false); setStory(work); }, [pause]);
  const changeRoom = useCallback(nextRoom => {
    if (!archive || nextRoom < 0 || nextRoom >= archive.roomCount) return;
    pause(); setNearby(null); setPassage(null); setInGarden(false); setRoom(nextRoom);
    setDestination(null); setResetToken(value => value + 1);
    setCollection(false); setStory(null); setEntered(true);
  }, [archive, pause]);
  useEffect(() => {
    const controller = new AbortController();
    fetch(asset("album-data.json"), { signal: controller.signal })
      .then(r => { if (!r.ok) throw new Error("Не удалось загрузить картины."); return r.json(); })
      .then(album => {
        const complete = createMuseumCollection(album);
        if (!complete.stories.length) throw new Error("В альбоме пока нет историй.");
        setArchive(complete);
      }).catch(reason => { if (reason.name !== "AbortError") setError("Не удалось загрузить истории. Попробуйте обновить страницу."); });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    const keydown = e => {
      if (cue || preview || document.querySelector("dialog[open]")) return;
      if(e.code==="KeyG"&&!e.repeat&&!story&&!collection){
        e.preventDefault();
        document.querySelector(".gallery-actions .emote-open")?.click();
        return;
      }
      if (e.code === "Escape") { pause(); setCollection(false); setStory(null); return; }
      if (!running || e.target instanceof HTMLButtonElement || e.target instanceof HTMLInputElement) return;
      if (["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight","ShiftLeft","ShiftRight"].includes(e.code)) { e.preventDefault(); input.current.keys.add(e.code); }
      if (e.code === "KeyE" && nearby) inspect(nearby);
      else if (e.code === "KeyE" && passage) changeRoom(room + (passage === "next" ? 1 : -1));
    };
    const keyup = e => input.current.keys.delete(e.code);
    const lockError = () => setDragMode(true);
    window.addEventListener("keydown", keydown); window.addEventListener("keyup", keyup);
    document.addEventListener("pointerlockerror", lockError);
    return () => { window.removeEventListener("keydown", keydown); window.removeEventListener("keyup", keyup); document.removeEventListener("pointerlockerror", lockError); };
  }, [running, nearby, pause, inspect, passage, room, changeRoom,cue,preview,story,collection]);
  useEffect(() => () => { if (document.pointerLockElement) document.exitPointerLock(); }, []);
  useEffect(() => {
    if (collection || story) closeButton.current?.focus();
  }, [collection, story]);
  useEffect(() => {
    if (ready && !running && !collection && !story&&!document.querySelector("dialog[open]")) document.querySelector(".museum-enter")?.focus();
  }, [ready, running, collection, story]);
  const jump = work => {
    pause(); setNearby(null); setPassage(null); setInGarden(false); setRoom(work.room);
    setDestination({ side: work.side, z: work.z }); setCollection(false); setStory(null); setEntered(true);
  };
  const visitGarden = () => {
    pause(); setNearby(null); setPassage(null); setInGarden(true);
    setDestination({ x:visit?.role?(visit.vanik?-.67:.67):0, z: -51, yaw: 0, pitch: 0.035 });
    setCollection(false); setStory(null); setEntered(true);
  };
  return <main className={"museum-page" + (running ? " is-walking" : "") + (inGarden ? " in-garden" : "")}>
    <SceneBoundary>
      {works && <Canvas shadows={quality === "high"} dpr={[1, quality === "high" ? 1.6 : 1.1]} camera={{ fov: 62, near: 0.1, far: 100, position: [0, 1.65, 4.3] }} gl={{ antialias: true, powerPreference: "high-performance", toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.12 }} fallback={<div className="museum-failure">WebGL недоступен. <a href="new-album.html">Открыть альбом</a></div>} onCreated={({ gl }) => { gl.domElement.setAttribute("aria-label", "Интерактивная трёхмерная музейная галерея"); }}>
        <Suspense fallback={null}>
          <Hall works={works} quality={quality} reducedMotion={reducedMotion} />
          <Player role={visit?.role} running={running} setRunning={setRunning} input={input} works={works} onNearby={setNearby} destination={destination} resetToken={resetToken} onReady={onReady} onPassage={setPassage} onGarden={setInGarden} />
          {visit&&<MuseumVisitors visit={visit} room={room} still={reducedMotion} onFinish={finishGesture}/>}

        </Suspense>
      </Canvas>}
    </SceneBoundary>
    <div className="museum-vignette" />
    {visit&&<RideInvite visit={visit} pause={pause}/>}
    {!cue&&!preview&&visit?.place==="museum"&&visit.peerHall!==null&&visit.peerHall<archive?.roomCount&&
     (visit.peerHall!==room||visit.peerGarden!==inGarden)&&
      <button className="museum-rejoin" onClick={()=>{
        const frame=visit.peer.current;
        if(frame?.place!=="museum"||frame.pose[0]>=archive.roomCount)return;
        changeRoom(frame.pose[0]);
        setDestination(besideVisitor(frame.pose));
        setInGarden(frame.pose[2]<-49.5);
      }}>
        {visit.vanik?"Арина":"Ваник"} · {visit.peerGarden?"розовый сад":"зал "+(visit.peerHall+1)} →</button>}
    <header className="museum-header">
      <a className="museum-brand" href={back?"./birthday-2026.html":"index.html"} onClick={e=>{if(back){e.preventDefault();pause();back()}}} aria-label={back?"Вернуться на площадь":"На главную"}><span className="museum-mark">ВА</span><span>ЛУННЫЙ ДВОРЕЦ<small>ВАНИК И АРИНА</small></span></a>
      <nav aria-label="Галерея" hidden={!!cue||preview}>{visit?<VisitButton visit={visit} onOpen={pause}/>:<span className="museum-private">ЛИЧНАЯ КОЛЛЕКЦИЯ</span>}<button onClick={() => { pause(); setCollection(true); }}>Коллекция <span>↗</span></button>{running && <button onClick={pause}>Пауза <span>Ⅱ</span></button>}</nav>
    </header>
    {archive && !cue&&!preview&& <aside className="museum-room-nav" aria-label="Залы галереи"><button aria-label="Предыдущий зал" disabled={room === 0} onClick={() => changeRoom(room - 1)}>←</button><span>ЗАЛ {String(room + 1).padStart(2, "0")} / {archive.roomCount}<small>{inGarden ? "Розовый сад" : <>Главы {roomStories[0]?.number}–{roomStories.at(-1)?.number}</>}</small></span><button aria-label="Следующий зал" disabled={room === archive.roomCount - 1} onClick={() => changeRoom(room + 1)}>→</button></aside>}
    {archive && !cue&&!preview&& <button className="museum-garden-link" onClick={inGarden?()=>changeRoom(room):visitGarden}>{inGarden?"В галерею":"Розовый сад"} <span>↗</span></button>}
    {visit&&ready&&((!story&&!collection)||cue)&&<div className="gallery-actions">
      {visit.museumPreview&&!cue&&<button className="emote-open preview-close" onClick={visit.closePreview}>Вернуться к прогулке</button>}
      {!preview&&<Emotions place="museum" visit={{...visit,room,roses:inGarden}} stop={pause}/>}
      {running&&<RunToggle control={input.current}/>}
    </div>}
    {!running && !collection && !story && !cue && !preview && <section className="museum-welcome">
      <div className="museum-eyebrow"><span />{entered ? "НЕ ТОРОПИСЬ" : "ЛУННЫЙ ДВОРЕЦ НАШЕЙ ЛЮБВИ"}</div>
      <h1>{inGarden ? <>Среди роз<br /><em>только мы.</em></> : entered ? <>Побудь<br /><em>со мной.</em></> : <>Наше<br /><em>навсегда.</em></>}</h1>
      <p>Под звёздным небом — наша история.<br />В конце пути тебя ждёт розовый сад.</p>
      {error ? <p role="alert">{error} <a href="new-album.html">Открыть альбом ↗</a></p> : <button className="museum-enter" onClick={enter} disabled={!ready}>{ready ? entered ? "Продолжить прогулку" : "Войти в галерею" : "Готовим галерею…"}<span>→</span></button>}
      <div className="museum-entry-help">{coarse ? "Джойстик слева — движение · Проводи вторым пальцем для обзора" : "W A S D — движение · Мышь — обзор · Esc — пауза"}</div>
      {back&&<button className="museum-reset plaza-back" onClick={()=>{pause();back()}}>← Вернуться на площадь</button>}
      {entered && <button className="museum-reset" onClick={() => changeRoom(0)}>Вернуться ко входу ↺</button>}
    </section>}
    {running && <>
      <span className="museum-crosshair" aria-hidden="true" />
      <div className="museum-walk-hint">{coarse || dragMode ? "ПРОВЕДИ ПАЛЬЦЕМ ДЛЯ ОБЗОРА" : "МЫШЬ — ОБЗОР"}<span />{coarse ? "ДЖОЙСТИК — ДВИЖЕНИЕ" : "WASD — ШАГ　 SHIFT — БЕГ　 G — ЭМОЦИИ"}<span />{coarse ? "ПАУЗА — ВВЕРХУ" : "ESC — ПАУЗА"}</div>
      {nearby && <button className="museum-nearby" onClick={() => inspect(nearby)}><small>{String(nearby.index + 1).padStart(2, "0")} / КОЛЛЕКЦИЯ</small><strong>{nearby.label}</strong><span>{coarse ? "Прочитать историю ↗" : "E · Прочитать историю"}</span></button>}
      {!nearby && passage && (passage === "next" ? room < archive.roomCount - 1 : room > 0) && <button className="museum-nearby" onClick={() => changeRoom(room + (passage === "next" ? 1 : -1))}><small>НАША ИСТОРИЯ ПРОДОЛЖАЕТСЯ</small><strong>{passage === "next" ? "Следующий зал" : "Предыдущий зал"}</strong><span>{coarse ? "Продолжить →" : "E · Продолжить"}</span></button>}
      {coarse && <TouchPad input={input} />}
    </>}
    <footer className="museum-footer"><span>С 2025 ГОДА <i>—</i> ИСТОРИЯ ПРОДОЛЖАЕТСЯ</span><span>ГЛАВ: {archive ? archive.stories.length : "…"} <i>/</i> ОДНА ИСТОРИЯ</span></footer>
    {(collection || story) && <div className="museum-modal-backdrop" onClick={() => { setCollection(false); setStory(null); }}><section className={"museum-panel" + (story ? " museum-story" : "")} role="dialog" aria-modal="true" aria-labelledby="museum-panel-title" onClick={e => e.stopPropagation()} onKeyDown={e => {
      if (e.key !== "Tab") return;
      const items = [...e.currentTarget.querySelectorAll("button:not(:disabled), a[href], input")];
      if (e.shiftKey && document.activeElement === items[0]) { e.preventDefault(); items.at(-1)?.focus(); }
      else if (!e.shiftKey && document.activeElement === items.at(-1)) { e.preventDefault(); items[0]?.focus(); }
    }}>
      <button ref={closeButton} className="museum-close" aria-label="Закрыть" onClick={() => { setCollection(false); setStory(null); }}>×</button>
      <div className="museum-eyebrow">ВАНИК И АРИНА</div><h2 id="museum-panel-title">{story ? story.label : "Коллекция."}</h2>
      {story ? <>
        <div className="museum-story-navigation">
          <button disabled={story.storyNumber <= 1} onClick={() => setStory(archive.stories[story.storyNumber - 2].works[0])}>← Предыдущая глава</button>
          <span>{story.storyNumber} / {archive.stories.length}</span>
          <button disabled={story.storyNumber >= archive.stories.length} onClick={() => setStory(archive.stories[story.storyNumber].works[0])}>Следующая глава →</button>
        </div>
        <p className="museum-story-date">{formatDate(story.date)} · {story.chapter}</p>
        <div className="museum-story-media">{archive.stories[story.storyNumber - 1].works.map(work => <figure key={work.index}>
          {work.video ? <video className="museum-story-image" controls playsInline preload="none" poster={asset(work.src)} src={asset(work.video)}><a href={asset(work.video)}>Открыть видео</a></video> : <img className="museum-story-image" src={asset(work.src)} alt={work.label} loading="lazy" />}
          <figcaption>{work.label}</figcaption>{work.video && <a className="museum-video-link" href={asset(work.video)} target="_blank" rel="noreferrer">Открыть видео в новой вкладке</a>}
        </figure>)}</div>
        <div className="museum-letter">{(story.note || "").split(/\n\s*\n/).map((p, i) => <p key={i}>{p}</p>)}</div>
        <button className="museum-view-story" onClick={() => jump(story)}>Посмотреть историю в зале {story.room + 1} ↗</button>
      </> : <>
        <p className="museum-panel-intro">Все главы — от первых слов до сегодняшнего дня. Прочитай историю здесь или найди её в галерее.</p>
        <label className="museum-search">Найти историю<input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Глава, дата или слово из воспоминаний…" /></label>
        <p className="museum-result-count" aria-live="polite">Найдено: {searchResults.length} из {archive?.stories.length || 0}</p>
        <div className="museum-quality"><span>Отражения на полу</span><button aria-pressed={quality === "high"} onClick={() => setQuality(q => q === "high" ? "balanced" : "high")}>{quality === "high" ? "Вкл. · больше деталей" : "Выкл. · ниже нагрузка"}</button></div>
        <div className="museum-collection-grid">{searchResults.map(chapter => <article key={chapter.id}>
          <button className="museum-story-card" onClick={() => inspect(chapter.works[0])}>
            <span className="museum-work-image"><img src={asset(chapter.works[0].src)} alt="" loading="lazy" /></span>
            <small>{String(chapter.number).padStart(2, "0")} / {formatDate(chapter.date)}</small>
            <strong>{chapter.chapter}</strong><span className="museum-work-link">Читать историю ↗</span>
          </button>
          <button className="museum-work-jump" onClick={() => jump(chapter.works[0])}>Посмотреть в зале {chapter.room + 1} ↗</button>
        </article>)}</div>
        {!searchResults.length && <p className="museum-panel-intro">Истории не найдены. Попробуй другое слово или номер главы.</p>}
      </>}
    </section></div>}
  </main>;
}
