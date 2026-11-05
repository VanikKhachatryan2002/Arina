import React, { Component, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, MeshReflectorMaterial, useTexture } from "@react-three/drei";
import * as THREE from "three";
import { GALLERY_BENCHES as BENCHES, stepGalleryMovement } from "./museum-navigation.mjs";

const BASE = import.meta.env.BASE_URL;
const BAYS = [-2, -10, -18, -26, -34, -42];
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
  ctx.fillText(String(index + 1).padStart(2, "0") + "  /  VANIK & ARINA", 28, 40);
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
      <meshStandardMaterial color="#e5dfd2" roughness={0.75} />
    </mesh>
    {Array.from({ length: 12 }, (_, i) => {
      const angle = i / 12 * Math.PI * 2;
      return <mesh key={i} position={[Math.cos(angle) * 0.232, 1.94, Math.sin(angle) * 0.232]}>
        <cylinderGeometry args={[0.012, 0.017, 2.95, 6]} />
        <meshStandardMaterial color="#d2cab8" roughness={0.9} />
      </mesh>;
    })}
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
  const texture = useTexture(asset(work.src));
  const { gl } = useThree();
  useEffect(() => { texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = gl.capabilities.getMaxAnisotropy(); }, [texture, gl]);
  const aspect = texture.image.width / texture.image.height;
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
      <meshStandardMaterial map={texture} roughness={0.72} />
    </mesh>
    <mesh position={[0, 0.92, 0.1]}>
      <planeGeometry args={[1.1, 0.275]} />
      <meshBasicMaterial map={plaque} />
    </mesh>
    <primitive object={target} />
    <Box position={[0, 3.94, 0.6]} size={[0.46, 0.06, 0.15]} color="#493f30" metalness={0.7} />
    <spotLight position={[0, 3.86, 1.2]} target={target} color="#ffe6bd" intensity={42} distance={8} angle={0.68} penumbra={0.95} decay={2} />
  </group>;
}

function Hall({ works, quality }) {
  const oak = useMemo(makeOak, []);
  useEffect(() => () => oak.dispose(), [oak]);
  return <>
    <color attach="background" args={["#d8cdb9"]} />
    <fog attach="fog" args={["#cfc5b1", 28, 82]} />
    <hemisphereLight args={["#fff5e3", "#9f8563", 1.15]} />
    <ambientLight intensity={0.22} />
    <directionalLight position={[2, 8, 3]} intensity={2.1} color="#fff0d5" castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-7} shadow-camera-right={7} shadow-camera-top={12} shadow-camera-bottom={-12} shadow-normalBias={0.035} />
    <Environment resolution={64}>
      <Lightformer form="rect" intensity={3} color="#fff2d9" position={[0, 8, -18]} rotation={[Math.PI / 2, 0, 0]} scale={[9, 40, 1]} />
      <Lightformer form="rect" intensity={1} color="#c8d5e5" position={[0, 3, 5]} scale={[8, 5, 1]} />
    </Environment>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -22]} receiveShadow>
      <planeGeometry args={[12, 56]} />
      {quality === "high" ? <MeshReflectorMaterial map={oak} bumpMap={oak} bumpScale={0.018} resolution={512} blur={[280, 90]} mixBlur={0.78} mixStrength={0.65} mirror={0.3} color="#c5a47c" metalness={0.12} roughness={0.32} depthScale={0.5} minDepthThreshold={0.6} maxDepthThreshold={1.4} /> : <meshPhysicalMaterial map={oak} bumpMap={oak} bumpScale={0.018} roughness={0.3} clearcoat={0.7} />}
    </mesh>
    {[-1, 1].map(side => <group key={side}>
      <Box position={[side * 6.12, 4.75, -22]} size={[0.24, 9.5, 56]} color="#e4dfd3" />
      <Box position={[side * 5.96, 0.2, -22]} size={[0.1, 0.4, 56]} color="#b8ac95" />
      <Box position={[side * 5.9, 0.43, -22]} size={[0.16, 0.08, 56]} color="#e5dccb" />
      <Box position={[side * 5.94, 3.75, -22]} size={[0.2, 0.16, 56]} color="#c9bea8" />
      <Box position={[side * 5.86, 3.89, -22]} size={[0.32, 0.12, 56]} color="#eee6d7" />
      <Box position={[side * 5.8, 0.025, -22]} size={[0.22, 0.02, 56]} color="#5e4128" />
      {[-6, -14, -22, -30, -38, -46, 5].map(z => <Column key={z} x={side * 5.5} z={z} />)}
    </group>)}
    <Arch z={-50} depth={56} color="#eee8dc" />
    {[-46, -38, -30, -22, -14, -6, 5].map(z => <Arch key={z} z={z} />)}
    <Box position={[0, 4.75, -50.15]} size={[12.5, 9.5, 0.3]} />
    <Box position={[0, 4.75, 6.15]} size={[12.5, 9.5, 0.3]} />
    {[-1, 1].map(side => <group key={side} position={[side * 2.15, 0, -49.94]}>
      <Box position={[0, 3.3, 0]} size={[0.12, 3.9, 0.05]} color="#b49b6b" metalness={0.45} />
      <Box position={[0, 5.25, 0]} size={[3.8, 0.06, 0.05]} color="#b49b6b" metalness={0.45} />
    </group>)}
    <mesh position={[0, 3.1, -49.9]}>
      <planeGeometry args={[3.6, 2.5]} />
      <meshStandardMaterial color="#c4bda9" roughness={0.4} metalness={0.15} />
    </mesh>
    <mesh position={[0, 3.1, -49.82]}>
      <torusGeometry args={[0.66, 0.025, 12, 80]} />
      <meshStandardMaterial color="#c4a666" metalness={0.8} roughness={0.2} />
    </mesh>
    <mesh position={[0, 3.1, -49.8]} rotation={[0, 0, -Math.PI / 4]}>
      <torusGeometry args={[0.38, 0.025, 12, 80]} />
      <meshStandardMaterial color="#e4c88a" metalness={0.8} roughness={0.2} />
    </mesh>
    {[-2, -18, -34, -46].map(z => <group key={z} position={[0, 7.5, z]}>
      <mesh><cylinderGeometry args={[0.7, 0.7, 0.045, 48]} /><meshStandardMaterial color="#a79061" metalness={0.6} /></mesh>
      <mesh position={[0, -0.04, 0]} rotation={[Math.PI / 2, 0, 0]}><circleGeometry args={[0.62, 48]} /><meshBasicMaterial color="#fff0ce" side={THREE.DoubleSide} /></mesh>
      <pointLight position={[0, -0.6, 0]} intensity={38} distance={18} color="#ffeccc" decay={2} />
    </group>)}
    {BENCHES.map(z => <Bench key={z} z={z} />)}
    {works.map(work => <Painting key={work.index} work={work} />)}
  </>;
}

function Player({ running, setRunning, input, works, onNearby, destination, resetToken, onReady }) {
  const { camera, gl } = useThree();
  const angles = useRef({ yaw: 0, pitch: 0 });
  const velocity = useRef(new THREE.Vector2());
  const scratch = useMemo(() => ({ forward: new THREE.Vector3(), offset: new THREE.Vector3(), euler: new THREE.Euler(0, 0, 0, "YXZ") }), []);
  const timer = useRef(0);
  useEffect(() => { onReady(gl.domElement); return () => onReady(null); }, [gl, onReady]);
  useEffect(() => {
    if (destination) {
      camera.position.set(0, 1.65, destination.z);
      angles.current = { yaw: destination.side === -1 ? Math.PI / 2 : -Math.PI / 2, pitch: 0.08 };
    } else {
      camera.position.set(0, 1.65, 4.3);
      angles.current = { yaw: 0, pitch: 0.025 };
    }
    velocity.current.set(0, 0);
    scratch.euler.set(angles.current.pitch, angles.current.yaw, 0);
    camera.quaternion.setFromEuler(scratch.euler);
  }, [destination, resetToken, camera, scratch]);
  useEffect(() => {
    const element = gl.domElement;
    let dragging = false, lastX = 0, lastY = 0;
    const down = e => {
      if (!running || e.target !== element || document.pointerLockElement === element) return;
      dragging = true; lastX = e.clientX; lastY = e.clientY;
      element.setPointerCapture?.(e.pointerId);
    };
    const move = e => {
      if (!running) return;
      const locked = document.pointerLockElement === element;
      if (!locked && !dragging) return;
      const dx = locked ? e.movementX : e.clientX - lastX;
      const dy = locked ? e.movementY : e.clientY - lastY;
      angles.current.yaw -= dx * 0.0018;
      angles.current.pitch = clamp(angles.current.pitch - dy * 0.0018, -1.12, 1.12);
      lastX = e.clientX; lastY = e.clientY;
    };
    const up = () => { dragging = false; };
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
      stepGalleryMovement(camera.position, velocity.current, { x: x + input.current.touch.x, y: z + input.current.touch.y }, angles.current.yaw, dt);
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
    }
  });
  return null;
}

class SceneBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) return <div className="museum-failure"><h2>The gallery could not open.</h2><p>Your browser needs WebGL to explore this room. Try another browser or open the album instead.</p><a href="new-album.html">Open the album ↗</a></div>;
    return this.props.children;
  }
}

function TouchPad({ input }) {
  const stop = () => { input.current.touch = { x: 0, y: 0 }; };
  return <div className="museum-touch" aria-label="Walking controls">
    {[["↑", 0, 1, "Walk forward"], ["←", -1, 0, "Walk left"], ["↓", 0, -1, "Walk backward"], ["→", 1, 0, "Walk right"]].map(([symbol, x, y, label]) =>
      <button key={label} aria-label={label} onPointerDown={e => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); input.current.touch = { x, y }; }} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}>{symbol}</button>)}
  </div>;
}

export default function MuseumPage() {
  const [works, setWorks] = useState(null);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [running, setRunning] = useState(false);
  const [entered, setEntered] = useState(false);
  const [collection, setCollection] = useState(false);
  const [story, setStory] = useState(null);
  const [nearby, setNearby] = useState(null);
  const [destination, setDestination] = useState(null);
  const [resetToken, setResetToken] = useState(0);
  const [quality, setQuality] = useState(() => window.matchMedia("(pointer: coarse)").matches ? "balanced" : "high");
  const [dragMode, setDragMode] = useState(false);
  const input = useRef({ keys: new Set(), touch: { x: 0, y: 0 } });
  const canvas = useRef(null);
  const closeButton = useRef(null);
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const onReady = useCallback(element => { canvas.current = element; setReady(Boolean(element)); }, []);
  const pause = useCallback(() => {
    if (document.pointerLockElement) document.exitPointerLock();
    input.current.keys.clear(); input.current.touch = { x: 0, y: 0 };
    setRunning(false);
  }, []);
  const enter = () => {
    setEntered(true); setRunning(true); setCollection(false); setStory(null);
    if (!coarse && canvas.current?.requestPointerLock) {
      try { const request = canvas.current.requestPointerLock(); request?.catch(() => setDragMode(true)); }
      catch { setDragMode(true); }
    } else setDragMode(true);
  };
  const inspect = useCallback(work => { pause(); setStory(work); }, [pause]);
  useEffect(() => {
    const controller = new AbortController();
    fetch(asset("album-data.json"), { signal: controller.signal })
      .then(r => { if (!r.ok) throw new Error("Unable to load artwork."); return r.json(); })
      .then(album => {
        // Six recent chapters, two works per bay. Keep a unique image in each frame.
        const seen = new Set();
        const chapters = album.spreads.filter(s => s.left?.src && s.right?.src).filter(s => {
          if (seen.has(s.left.src) || seen.has(s.right.src)) return false;
          seen.add(s.left.src); seen.add(s.right.src); return true;
        }).slice(-6);
        if (!chapters.length) throw new Error("No artwork was found in the album.");
        setWorks(chapters.flatMap((chapter, bay) => [-1, 1].map((side, offset) => ({
          ...chapter[side === -1 ? "left" : "right"], date: chapter.date,
          chapter: chapter.chapter, note: chapter.note, z: BAYS[bay], side, index: bay * 2 + offset,
        }))));
      }).catch(reason => { if (reason.name !== "AbortError") setError(reason.message); });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    const keydown = e => {
      if (e.code === "Escape") { pause(); setCollection(false); setStory(null); return; }
      if (!running || e.target instanceof HTMLButtonElement || e.target instanceof HTMLInputElement) return;
      if (["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) { e.preventDefault(); input.current.keys.add(e.code); }
      if (e.code === "KeyE" && nearby) inspect(nearby);
    };
    const keyup = e => input.current.keys.delete(e.code);
    const lockError = () => setDragMode(true);
    window.addEventListener("keydown", keydown); window.addEventListener("keyup", keyup);
    document.addEventListener("pointerlockerror", lockError);
    return () => { window.removeEventListener("keydown", keydown); window.removeEventListener("keyup", keyup); document.removeEventListener("pointerlockerror", lockError); };
  }, [running, nearby, pause, inspect]);
  useEffect(() => () => { if (document.pointerLockElement) document.exitPointerLock(); }, []);
  useEffect(() => {
    if (collection || story) closeButton.current?.focus();
  }, [collection, story]);
  useEffect(() => {
    if (ready && !running && !collection && !story) document.querySelector(".museum-enter")?.focus();
  }, [ready, running, collection, story]);
  const jump = work => {
    pause(); setDestination({ side: work.side, z: work.z }); setCollection(false); setEntered(true);
  };
  return <main className={"museum-page" + (running ? " is-walking" : "")}>
    <SceneBoundary>
      {works && <Canvas shadows dpr={[1, quality === "high" ? 1.7 : 1.2]} camera={{ fov: 62, near: 0.1, far: 100, position: [0, 1.65, 4.3] }} gl={{ antialias: true, powerPreference: "high-performance", toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }} fallback={<div className="museum-failure">WebGL is unavailable. <a href="new-album.html">Open the album</a></div>} onCreated={({ gl }) => { gl.domElement.setAttribute("aria-label", "Interactive 3D museum gallery"); }}>
        <Suspense fallback={null}>
          <Hall works={works} quality={quality} />
          <Player running={running} setRunning={setRunning} input={input} works={works} onNearby={setNearby} destination={destination} resetToken={resetToken} onReady={onReady} />
        </Suspense>
      </Canvas>}
    </SceneBoundary>
    <div className="museum-vignette" />
    <header className="museum-header">
      <a className="museum-brand" href="index.html" aria-label="Back to home"><span className="museum-mark">VA</span><span>THE GALLERY<small>VANIK & ARINA</small></span></a>
      <nav aria-label="Gallery"><span className="museum-private">A PRIVATE COLLECTION</span><button onClick={() => { pause(); setCollection(true); }}>Collection <span>↗</span></button>{running && <button onClick={pause}>Pause <span>Ⅱ</span></button>}</nav>
    </header>
    {!running && !collection && !story && <section className="museum-welcome">
      <div className="museum-eyebrow"><span />{entered ? "TAKE YOUR TIME" : "A MUSEUM OF OUR MEMORIES"}</div>
      <h1>{entered ? <>Stay a little<br /><em>longer.</em></> : <>A place for<br />our <em>forever.</em></>}</h1>
      <p>A quiet hall. A thousand feelings.<br />Walk through the moments that belong to us.</p>
      {error ? <p role="alert">{error} <a href="new-album.html">Open the album ↗</a></p> : <button className="museum-enter" onClick={enter} disabled={!ready}>{ready ? entered ? "Continue exploring" : "Enter the gallery" : "Preparing the gallery…"}<span>→</span></button>}
      <div className="museum-entry-help">{coarse ? "Swipe to look · Use arrows to walk" : "W A S D to walk · Mouse to look · Esc to pause"}</div>
      {entered && <button className="museum-reset" onClick={() => { setDestination(null); setResetToken(v => v + 1); }}>Return to the entrance ↺</button>}
    </section>}
    {running && <>
      <span className="museum-crosshair" aria-hidden="true" />
      <div className="museum-walk-hint">{coarse || dragMode ? "DRAG TO LOOK" : "MOUSE TO LOOK"}<span />{coarse ? "ARROWS TO WALK" : "W A S D TO WALK"}<span />{coarse ? "PAUSE ABOVE" : "ESC TO PAUSE"}</div>
      {nearby && <button className="museum-nearby" onClick={() => inspect(nearby)}><small>{String(nearby.index + 1).padStart(2, "0")} / THE COLLECTION</small><strong>{nearby.label}</strong><span>{coarse ? "Read this memory ↗" : "E · Read this memory"}</span></button>}
      {coarse && <TouchPad input={input} />}
    </>}
    <footer className="museum-footer"><span>EST. 2025 <i>—</i> STILL BECOMING</span><span>{works ? String(works.length).padStart(2, "0") : "…"} WORKS <i>/</i> ONE STORY</span></footer>
    {(collection || story) && <div className="museum-modal-backdrop" onClick={() => { setCollection(false); setStory(null); }}><section className={"museum-panel" + (story ? " museum-story" : "")} role="dialog" aria-modal="true" aria-labelledby="museum-panel-title" onClick={e => e.stopPropagation()} onKeyDown={e => {
      if (e.key !== "Tab") return;
      const items = [...e.currentTarget.querySelectorAll("button, a[href]")];
      if (e.shiftKey && document.activeElement === items[0]) { e.preventDefault(); items.at(-1)?.focus(); }
      else if (!e.shiftKey && document.activeElement === items.at(-1)) { e.preventDefault(); items[0]?.focus(); }
    }}>
      <button ref={closeButton} className="museum-close" aria-label="Close" onClick={() => { setCollection(false); setStory(null); }}>×</button>
      <div className="museum-eyebrow">VANIK & ARINA</div><h2 id="museum-panel-title">{story ? story.label : "The collection."}</h2>
      {story ? <><img className="museum-story-image" src={asset(story.src)} alt={story.label} /><p className="museum-story-date">{formatDate(story.date)} · {story.chapter}</p><div className="museum-letter">{story.note.split(/\n\s*\n/).map((p, i) => <p key={i}>{p}</p>)}</div></> :
        <><p className="museum-panel-intro">Choose a memory to find your place in the hall.</p><div className="museum-quality"><span>Floor reflections</span><button aria-pressed={quality === "high"} onClick={() => setQuality(q => q === "high" ? "balanced" : "high")}>{quality === "high" ? "On · high detail" : "Off · lighter rendering"}</button></div><div className="museum-collection-grid">{works?.map(work => <button key={work.index} onClick={() => jump(work)}><span className="museum-work-image"><img src={asset(work.src)} alt="" loading="lazy" /></span><small>{String(work.index + 1).padStart(2, "0")} / {formatDate(work.date)}</small><strong>{work.label}</strong><span className="museum-work-link">View in the hall ↗</span></button>)}</div></>}
    </section></div>}
  </main>;
}
