// Ambient menu background: floodlit night stadium, slow orbiting camera, a
// bowler jogging his warm-up lap, fielders playing catch, batter in stance.

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { Cricketer, makeCtl, skinFor } from "./Cricketer";
import { Stadium, type Quality } from "./Stadium";

const KIT_A = { primary: "#1D4ED8", secondary: "#F59E0B" };
const KIT_B = { primary: "#EF4444", secondary: "#0F172A" };

export function MenuScene({ quality, boardRef }: { quality: Quality; boardRef?: React.RefObject<string[]> }) {
  const bowlerCtl = useRef(makeCtl());
  const batterCtl = useRef(makeCtl());
  const keeperCtl = useRef(makeCtl());
  const fielderACtl = useRef(makeCtl());
  const fielderBCtl = useRef(makeCtl());
  const ballRef = useRef<THREE.Group>(null);
  const angle = useRef(0.8);
  const catchT = useRef(0);

  const stadium = useMemo(
    () => ({
      id: "menu",
      name: "Marine Drive Arena",
      city: "Mumbai",
      capacity: 52000,
      pitch: "hard",
      boundary_m: 66,
      night: true,
      atmosphere: 0.9,
      unlock_cost: 0,
      desc: "",
    }),
    [],
  );

  useFrame((state, delta) => {
    const dt = Math.min(0.05, delta);
    angle.current += dt * 0.055;
    state.camera.position.set(Math.cos(angle.current) * 60, 19, Math.sin(angle.current) * 60);
    state.camera.lookAt(0, 1.2, 0);

    // bowler jogging his warm-up lap around the boundary
    const bc = bowlerCtl.current;
    bc.runCycle += dt * 9;
    bc.runAmount = 1;
    bc.action = "stance";
    bc.bob += dt;

    // two fielders playing catch
    catchT.current = (catchT.current + dt) % 2.6;
    const f = catchT.current / 2.6;
    if (ballRef.current) {
      const ax = -16;
      const az = 22;
      const bx = 15;
      const bz = 18;
      ballRef.current.position.set(
        ax + (bx - ax) * f,
        1.2 + Math.sin(f * Math.PI) * 5.5,
        az + (bz - az) * f,
      );
    }
    const fa = fielderACtl.current;
    fa.action = f < 0.12 ? "catch" : "stance";
    fa.actionT = f < 0.12 ? 1 - f / 0.12 : 0;
    const fb = fielderBCtl.current;
    fb.action = f > 0.86 ? "catch" : "stance";
    fb.actionT = f > 0.86 ? (f - 0.86) / 0.14 : 0;

    const bc2 = batterCtl.current;
    bc2.bob += dt;
    bc2.action = "stance";
    const k = keeperCtl.current;
    k.bob += dt;
    k.action = "crouch";
  });

  return (
    <>
      <color attach="background" args={["#04081A"]} />
      <fog attach="fog" args={["#04081A", 150, 420]} />
      <ambientLight intensity={0.5} />
      <hemisphereLight args={["#2C3E6E", "#0E3B24", 0.55]} />
      <directionalLight position={[34, 48, -24]} intensity={0.75} color="#C7D5FF" castShadow={quality !== "low"} shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-camera-left={-45} shadow-camera-right={45} shadow-camera-top={45} shadow-camera-bottom={-45} shadow-camera-far={200} />

      <Stadium stadium={stadium} quality={quality} night director={null} boardRef={boardRef} />

      <group ref={ballRef} visible>
        <mesh>
          <sphereGeometry args={[0.11, 16, 12]} />
          <meshStandardMaterial color="#DC2626" roughness={0.35} />
        </mesh>
      </group>

      {/* bowler jogging the lap */}
      <group>
        <WarmupRunner ctlRef={bowlerCtl} />
      </group>

      {/* batter in stance at the crease */}
      <group position={[0.94, 0, 9.7]} rotation={[0, Math.PI - 0.3, 0]}>
        <Cricketer ctlRef={batterCtl} kit={KIT_A} bat helmet />
      </group>

      {/* keeper */}
      <group position={[0, 0, 12.6]} rotation={[0, Math.PI, 0]}>
        <Cricketer ctlRef={keeperCtl} kit={KIT_B} helmet />
      </group>

      {/* fielders playing catch */}
      <group position={[-16, 0, 22]} rotation={[0, Math.atan2(31, -4), 0]}>
        <Cricketer ctlRef={fielderACtl} kit={KIT_B} />
      </group>
      <group position={[15, 0, 18]} rotation={[0, Math.atan2(-31, -8), 0]}>
        <Cricketer ctlRef={fielderBCtl} kit={KIT_B} />
      </group>
    </>
  );
}

function WarmupRunner({ ctlRef }: { ctlRef: React.RefObject<ReturnType<typeof makeCtl>> }) {
  const root = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (!root.current) return;
    const lap = state.clock.elapsedTime * 0.16;
    root.current.position.set(Math.cos(lap) * 34, 0, Math.sin(lap) * 34);
    root.current.rotation.y = Math.atan2(-Math.sin(lap), Math.cos(lap)) + Math.PI / 2;
  });
  return (
    <group ref={root}>
      <Cricketer ctlRef={ctlRef} kit={{ primary: "#F59E0B", secondary: "#0B132B" }} />
    </group>
  );
}

export { skinFor };
