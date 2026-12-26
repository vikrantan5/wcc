// Procedural 3D cricket stadium: turf with mowed rings, clay pitch, creases,
// stumps with dislodging bails, boundary rope, animated LED ad ring, terraced
// stands with instanced crowd, floodlight towers and a jumbotron.

import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { Stadium as StadiumData } from "@/game/types";
import type { Director } from "@/game/director";

export type Quality = "low" | "medium" | "high";

const AD_BRANDS = ["ZENTRA AIR", "KRYO COLA", "VOLTEDGE", "NOVABANK", "HEXA TYRES", "SUNZARA", "ORBIT MOBILE", "TITANGEAR"];

function makeAdTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 2048;
  c.height = 96;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createLinearGradient(0, 0, 2048, 0);
  grad.addColorStop(0, "#0B132B");
  grad.addColorStop(0.5, "#13235c");
  grad.addColorStop(1, "#0B132B");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 2048, 96);
  ctx.font = "bold 44px sans-serif";
  ctx.textBaseline = "middle";
  const seg = 2048 / AD_BRANDS.length;
  AD_BRANDS.forEach((b, i) => {
    ctx.fillStyle = i % 2 === 0 ? "#F59E0B" : "#F8FAFC";
    ctx.fillText(b, i * seg + seg * 0.08, 50);
    ctx.fillStyle = "#10B981";
    ctx.fillText("✦", i * seg + seg * 0.86, 50);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

function drawBoard(canvas: HTMLCanvasElement, lines: string[]): void {
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#070D1E";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = "#F59E0B";
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);
  ctx.textAlign = "center";
  ctx.fillStyle = "#F59E0B";
  ctx.font = "bold 30px sans-serif";
  ctx.fillText("CRICKET LEGENDS 3D", canvas.width / 2, 48);
  ctx.font = "bold 52px monospace";
  lines.forEach((line, i) => {
    ctx.fillStyle = i === 0 ? "#FFFFFF" : "#10B981";
    ctx.fillText(line, canvas.width / 2, 118 + i * 58);
  });
}

function Jumbotron({ boardRef, position }: { boardRef?: React.RefObject<string[]>; position: [number, number, number] }) {
  const canvas = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 288;
    drawBoard(c, ["WELCOME", ""]);
    return c;
  }, []);
  const tex = useMemo(() => {
    const t = new THREE.CanvasTexture(canvas);
    return t;
  }, [canvas]);
  const last = useRef("");
  useFrame(() => {
    const text = boardRef?.current ?? [];
    const key = text.join("|");
    if (key !== last.current) {
      last.current = key;
      drawBoard(canvas, text);
      tex.needsUpdate = true;
    }
  });
  const yaw = Math.atan2(-position[0], -position[2]);
  return (
    <group position={position} rotation={[0, yaw, 0]}>
      <mesh position={[0, 0, -0.4]}>
        <boxGeometry args={[20, 11.5, 1]} />
        <meshStandardMaterial color="#0B132B" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0, 0.15]}>
        <planeGeometry args={[19, 10.5]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  );
}

function FloodLight({ x, z, night, quality }: { x: number; z: number; night: boolean; quality: Quality }) {
  const yaw = Math.atan2(-x, -z);
  return (
    <group position={[x, 0, z]} rotation={[0, yaw, 0]}>
      <mesh position={[0, 13, 0]} castShadow={false}>
        <cylinderGeometry args={[0.45, 0.8, 26, 8]} />
        <meshStandardMaterial color="#8A93A6" roughness={0.7} metalness={0.4} />
      </mesh>
      <mesh position={[0, 27.4, 0]}>
        <boxGeometry args={[7.5, 3.6, 0.8]} />
        <meshStandardMaterial color="#1B2540" roughness={0.5} metalness={0.6} />
      </mesh>
      <mesh position={[0, 27.4, 0.45]}>
        <planeGeometry args={[7, 3]} />
        <meshBasicMaterial color={night ? "#FFF7D6" : "#CBD5E1"} toneMapped={false} />
      </mesh>
      {night && quality !== "low" && (
        <spotLight position={[0, 27, 1]} angle={0.62} penumbra={0.7} intensity={quality === "high" ? 1.5 : 1.1} distance={340} decay={0} color="#EAF2FF" />
      )}
    </group>
  );
}

interface Seat {
  x: number;
  y: number;
  z: number;
  color: string;
}

function buildCrowd(count: number, seed: number): Seat[] {
  const seats: Seat[] = [];
  const tiers = [
    { r0: 72, r1: 80, y0: 3.2, y1: 7.4 },
    { r0: 82, r1: 90, y0: 9.2, y1: 14 },
    { r0: 92, r1: 100, y0: 15.6, y1: 21 },
  ];
  const palette = ["#1D4ED8", "#F8FAFC", "#0F172A", "#F59E0B", "#DC2626", "#059669", "#E2E8F0", "#7C2D12", "#334155", "#FDE68A"];
  let s = seed;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
  for (const tier of tiers) {
    const rows = Math.floor((tier.r1 - tier.r0) / 1.15);
    for (let row = 0; row < rows; row++) {
      const r = tier.r0 + row * 1.15;
      const y = tier.y0 + ((tier.y1 - tier.y0) * row) / rows;
      const perRow = Math.floor((2 * Math.PI * r) / 0.8);
      for (let i = 0; i < perRow; i++) {
        const a = (i / perRow) * Math.PI * 2 + rnd() * 0.02;
        seats.push({ x: Math.cos(a) * r, y, z: Math.sin(a) * r, color: palette[Math.floor(rnd() * palette.length)] });
      }
    }
  }
  // deterministic downsample to the requested count
  const out: Seat[] = [];
  const step = seats.length / count;
  for (let i = 0; i < count; i++) out.push(seats[Math.floor(i * step)]);
  return out;
}

function Crowd({ count, excitementRef }: { count: number; excitementRef?: React.RefObject<number> }) {
  const seats = useMemo(() => buildCrowd(count, 20240607), [count]);
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    seats.forEach((s, i) => {
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.y = Math.atan2(-s.x, -s.z);
      dummy.scale.setScalar(0.9 + (i % 5) * 0.05);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, col.set(s.color));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [seats]);
  const bob = useRef(0);
  useFrame((state, dt) => {
    const m = ref.current;
    if (!m) return;
    const excite = excitementRef?.current ?? 0;
    bob.current += dt * (1.4 + excite * 6);
    m.position.y = Math.sin(bob.current) * (0.05 + excite * 0.35);
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, seats.length]} frustumCulled={false}>
      <boxGeometry args={[0.55, 0.8, 0.45]} />
      <meshLambertMaterial />
    </instancedMesh>
  );
}

function Terraces() {
  const tiers = [
    { r: 76, h: 7, y: 5.2 },
    { r: 86, h: 8, y: 11.4 },
    { r: 96, h: 9, y: 18.2 },
  ];
  return (
    <group>
      {tiers.map((t, i) => (
        <mesh key={i} position={[0, t.y, 0]}>
          <cylinderGeometry args={[t.r, t.r - 4, t.h, 72, 1, true]} />
          <meshStandardMaterial color="#101A3C" side={THREE.DoubleSide} roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

function Stumps({ position, director, animated }: { position: [number, number, number]; director?: Director | null; animated?: boolean }) {
  const groupRef = useRef<THREE.Group>(null);
  const bailsRef = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!animated || !director) return;
    const s = director.stumpsShake;
    if (groupRef.current) groupRef.current.rotation.x = -s * (0.4 + Math.random() * 0.1);
    if (bailsRef.current) {
      bailsRef.current.position.y = s * 1.1;
      bailsRef.current.rotation.z = s * 2.4;
    }
  });
  const xs = [-0.11, 0, 0.11];
  return (
    <group position={position}>
      <group ref={groupRef}>
        {xs.map((x, i) => (
          <mesh key={i} position={[x, 0.355, 0]} castShadow>
            <cylinderGeometry args={[0.02, 0.02, 0.71, 8]} />
            <meshStandardMaterial color="#E8C15A" roughness={0.4} />
          </mesh>
        ))}
        <group ref={bailsRef} position={[0, 0.73, 0]}>
          <mesh position={[-0.055, 0, 0]}>
            <cylinderGeometry args={[0.011, 0.011, 0.1, 6]} />
            <meshStandardMaterial color="#F59E0B" />
          </mesh>
          <mesh position={[0.055, 0, 0]}>
            <cylinderGeometry args={[0.011, 0.011, 0.1, 6]} />
            <meshStandardMaterial color="#F59E0B" />
          </mesh>
        </group>
      </group>
    </group>
  );
}

export interface StadiumProps {
  stadium: StadiumData;
  quality: Quality;
  night: boolean;
  director?: Director | null;
  boardRef?: React.RefObject<string[]>;
  excitementRef?: React.RefObject<number>;
}

export function Stadium({ stadium, quality, night, director, boardRef, excitementRef }: StadiumProps) {
  const adTex = useMemo(() => makeAdTexture(), []);
  const ropeR = Math.max(56, stadium.boundary_m - 2);
  const crowdCount = quality === "high" ? 9000 : quality === "medium" ? 4200 : 1500;

  useFrame((_, dt) => {
    adTex.offset.x += dt * 0.015;
  });

  return (
    <group>
      {/* turf: base + mowed rings + 30-yard circle */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow={quality !== "low"}>
        <circleGeometry args={[ropeR + 26, 72]} />
        <meshStandardMaterial color="#0A4E30" roughness={1} />
      </mesh>
      {Array.from({ length: 7 }).map((_, i) => {
        const outer = ropeR - 1 - i * ((ropeR - 10) / 7);
        const inner = Math.max(9, outer - (ropeR - 10) / 7);
        return (
          <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]} receiveShadow={quality !== "low"}>
            <ringGeometry args={[inner, outer, 72]} />
            <meshStandardMaterial color={i % 2 === 0 ? "#0D5C3A" : "#0B5234"} roughness={1} />
          </mesh>
        );
      })}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[27.2, 27.5, 64]} />
        <meshBasicMaterial color="#F8FAFC" transparent opacity={0.28} />
      </mesh>

      {/* pitch square + strip + creases */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
        <circleGeometry args={[16, 40]} />
        <meshStandardMaterial color="#0F5C38" roughness={1} />
      </mesh>
      <mesh position={[0, 0.03, 0]} receiveShadow={quality !== "low"}>
        <boxGeometry args={[3.2, 0.06, 24.4]} />
        <meshStandardMaterial color="#C2A374" roughness={1} />
      </mesh>
      {[8.84, -8.84].map((z) => (
        <mesh key={z} position={[0, 0.065, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[3.2, 0.06]} />
          <meshBasicMaterial color="#F8FAFC" />
        </mesh>
      ))}
      {[-1.55, 1.55].map((x) =>
        [8.84, 10.06, -8.84, -10.06].map((z) => (
          <mesh key={`${x}-${z}`} position={[x, 0.065, (z + (z > 0 ? 0.6 : -0.6)) / 1]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.05, 1.3]} />
            <meshBasicMaterial color="#F8FAFC" />
          </mesh>
        )),
      )}
      {/* worn patches */}
      {[9, -9].map((z) => (
        <mesh key={z} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.062, z]}>
          <circleGeometry args={[1.2, 24]} />
          <meshStandardMaterial color="#AD8F62" roughness={1} />
        </mesh>
      ))}

      {/* stumps */}
      <Stumps position={[0, 0.06, 10.06]} director={director} animated />
      <Stumps position={[0, 0.06, -10.06]} />

      {/* boundary rope */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.07, 0]}>
        <torusGeometry args={[ropeR, 0.09, 8, 96]} />
        <meshStandardMaterial color="#F8FAFC" roughness={0.6} />
      </mesh>

      {/* LED advertising ring */}
      <mesh position={[0, 0.85, 0]}>
        <cylinderGeometry args={[ropeR + 2.4, ropeR + 2.4, 1.7, 96, 1, true]} />
        <meshBasicMaterial map={adTex} side={THREE.BackSide} toneMapped={false} />
      </mesh>

      {/* sight screens */}
      {[1, -1].map((s) => (
        <mesh key={s} position={[0, 3, s * (ropeR + 5.5)]}>
          <boxGeometry args={[13, 6, 0.7]} />
          <meshStandardMaterial color="#EDF2F7" roughness={0.9} />
        </mesh>
      ))}

      {/* pavilion */}
      <group position={[-(ropeR + 10), 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <mesh position={[0, 4, 0]}>
          <boxGeometry args={[26, 8, 12]} />
          <meshStandardMaterial color="#152052" roughness={0.7} />
        </mesh>
        <mesh position={[0, 8.6, 0]}>
          <boxGeometry args={[27, 1.2, 13]} />
          <meshStandardMaterial color="#F59E0B" roughness={0.5} metalness={0.3} />
        </mesh>
      </group>

      <Terraces />
      <Crowd count={crowdCount} excitementRef={excitementRef} />

      {/* floodlights */}
      {[
        [62, 62],
        [-62, 62],
        [62, -62],
        [-62, -62],
      ].map(([x, z], i) => (
        <FloodLight key={i} x={x} z={z} night={night} quality={quality} />
      ))}

      <Jumbotron boardRef={boardRef} position={[0, 12, ropeR + 14]} />
    </group>
  );
}
