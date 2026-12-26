// The live match scene: stadium + all 11-a-side rigs + ball, driven every frame
// by the Director. Also owns the broadcast camera logic (follow, wicket,
// slow-motion replay).

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import type { FieldPos } from "@/game/engine";
import type { Director } from "@/game/director";
import type { Stadium as StadiumData, Weather } from "@/game/types";
import { Cricketer, makeCtl, skinFor, type Kit, type RigCtl } from "./Cricketer";
import { Stadium, type Quality } from "./Stadium";

interface SceneProps {
  director: Director;
  quality: Quality;
  stadium: StadiumData;
  night: boolean;
  weather: Weather;
  batKit: Kit;
  bowlKit: Kit;
  formation: FieldPos[];
  lefty: boolean;
  boardRef: React.RefObject<string[]>;
  excitementRef: React.RefObject<number>;
}

function SceneLights({ night, quality, weather }: { night: boolean; quality: Quality; weather: Weather }) {
  const sky = night ? "#04081A" : weather === "cloudy" ? "#9FAFC2" : "#8EC9EE";
  const mapSize = quality === "high" ? 2048 : 1024;
  return (
    <>
      <color attach="background" args={[sky]} />
      <fog attach="fog" args={[sky, 150, 420]} />
      <ambientLight intensity={night ? 0.5 : weather === "cloudy" ? 0.75 : 0.65} />
      <hemisphereLight args={[night ? "#2C3E6E" : "#BFD9F2", "#0E3B24", night ? 0.55 : 0.75]} />
      <directionalLight
        position={[34, 48, -24]}
        intensity={night ? 0.7 : weather === "cloudy" ? 0.9 : 1.6}
        color={night ? "#C7D5FF" : "#FFF3D6"}
        castShadow={quality !== "low"}
        shadow-mapSize-width={mapSize}
        shadow-mapSize-height={mapSize}
        shadow-camera-left={-45}
        shadow-camera-right={45}
        shadow-camera-top={45}
        shadow-camera-bottom={-45}
        shadow-camera-far={200}
      />
      {night && <pointLight position={[0, 18, 0]} intensity={0.35} distance={80} decay={0} color="#EAF2FF" />}
    </>
  );
}

export function MatchScene(props: SceneProps) {
  const { director, formation, lefty, stadium } = props;
  const hand = lefty ? -1 : 1;

  const bowlerCtl = useRef<RigCtl>(makeCtl());
  const strikerCtl = useRef<RigCtl>(makeCtl());
  const nonStrikerCtl = useRef<RigCtl>(makeCtl());
  const keeperCtl = useRef<RigCtl>(makeCtl());
  const fielderCtls = useMemo(() => formation.map(() => makeCtl()), [formation]);
  const fielderRoots = useMemo(() => formation.map(() => ({ current: null as THREE.Group | null })), [formation]);

  const strikerRoot = useRef<THREE.Group | null>(null);
  const nonStrikerRoot = useRef<THREE.Group | null>(null);
  const bowlerRoot = useRef<THREE.Group | null>(null);
  const keeperRoot = useRef<THREE.Group | null>(null);
  const ballRef = useRef<THREE.Group>(null);
  const camLook = useRef(new THREE.Vector3(0, 1, 6));

  const ropeR = Math.max(56, stadium.boundary_m - 2);
  const strikerOrigin = new THREE.Vector3(0, 0, 9.7);

  const fielderBase = useMemo(
    () =>
      formation.map((f) => {
        const rad = (f.angle * Math.PI) / 180;
        const p = new THREE.Vector3(hand * Math.sin(rad) * f.dist, 0, strikerOrigin.z - Math.cos(rad) * f.dist);
        if (p.length() > ropeR - 3) p.setLength(ropeR - 3);
        return p;
      }),
    [formation, hand, ropeR],
  );

  const tmp = useRef(new THREE.Vector3());

  useFrame((state, delta) => {
    const dt = Math.min(0.05, delta);
    director.update(dt);
    const phase = director.phase;

    // ball
    if (ballRef.current) {
      ballRef.current.position.copy(director.ballPos);
      ballRef.current.visible = director.ballVisible;
      ballRef.current.rotation.z = director.ballRoll;
      ballRef.current.rotation.x = director.ballRoll * 0.6;
    }

    // ---- bowler ----
    const bc = bowlerCtl.current;
    if (phase === "runup") {
      bc.runAmount = 1;
      bc.runCycle += dt * 11;
      bc.action = "stance";
      bc.actionT = 0;
    } else if (phase === "delivery") {
      bc.runAmount = 0;
      bc.action = "delivery";
      bc.actionT = Math.min(1, director.t / Math.max(0.12, director.tA * 0.85));
    } else {
      bc.runAmount = 0;
      bc.action = "stance";
      bc.actionT = 0;
    }
    if (bowlerRoot.current) {
      const runZ = -17.8 + director.bowlerRun * 7.3;
      bowlerRoot.current.position.set(hand * 0.66, 0, runZ);
      bowlerRoot.current.rotation.y = Math.PI; // faces the batter (+z direction is model front; batter is at +z)
    }

    // ---- batters ----
    const setBatter = (root: React.RefObject<THREE.Group | null>, ctl: React.RefObject<RigCtl>, isStriker: boolean) => {
      if (!root.current) return;
      const side = isStriker ? hand : -hand;
      const rc = ctl.current;
      if (director.battersRunning && director.runCount > 0 && (isStriker || director.runProgress > 0)) {
        const p = Math.min(director.runCount, director.runProgress);
        const leg = Math.floor(p);
        const frac = p - leg;
        const going = (leg + (isStriker ? 0 : 1)) % 2 === 0;
        const z = going ? 9.7 - frac * 18.4 : -8.7 + frac * 18.4;
        root.current.position.set(side * 1.15, 0, z);
        root.current.rotation.y = going ? Math.PI : 0;
        rc.runAmount = 1;
        rc.runCycle += dt * 12;
        rc.action = "stance";
        rc.actionT = 0;
      } else if (isStriker) {
        root.current.position.set(hand * 0.94, 0, 9.7);
        root.current.rotation.y = Math.PI - hand * 0.3;
        rc.runAmount = 0;
        rc.action = director.batterAnim === "stance" ? "stance" : director.batterAnim;
        rc.actionT = director.batterAnimT;
      } else {
        root.current.position.set(-hand * 1.15, 0, -8.7);
        root.current.rotation.y = 0;
        rc.runAmount = 0;
        rc.action = "stance";
        rc.actionT = 0;
      }
    };
    setBatter(strikerRoot, strikerCtl, true);
    setBatter(nonStrikerRoot, nonStrikerCtl, false);

    // ---- keeper ----
    if (keeperRoot.current) {
      keeperRoot.current.position.set(0, 0, 12.6);
      keeperRoot.current.rotation.y = Math.PI;
    }
    const kc = keeperCtl.current;
    const keeperBall = director.result && (director.result.traj.kind === "keeper" || director.result.traj.kind === "edge") && (phase === "shot" || phase === "replay");
    kc.action = keeperBall ? (director.result?.wicket ? "catch" : "receive") : "crouch";
    kc.actionT = keeperBall ? Math.min(1, director.t / Math.max(0.2, director.shotDur)) : 0;
    kc.runAmount = 0;

    // ---- fielders ----
    formation.forEach((_, i) => {
      const root = fielderRoots[i];
      const ctl = fielderCtls[i];
      if (!root.current) return;
      const base = fielderBase[i];
      const active = director.fielderIndex === i && director.fielderTarget && (phase === "shot" || phase === "replay");
      if (active) {
        const f = Math.min(1, director.fielderProgress * 1.25);
        root.current.position.lerpVectors(base, director.fielderTarget!, f);
        ctl.runAmount = f < 0.95 ? 1 : 0;
        ctl.runCycle += dt * 10;
        ctl.action = director.fielderCatch && f > 0.72 ? "catch" : "stance";
        ctl.actionT = f > 0.72 ? Math.min(1, (director.t / Math.max(0.2, director.shotDur) - 0.7) * 3) : 0;
        root.current.rotation.y = Math.atan2(
          director.fielderTarget!.x - base.x,
          director.fielderTarget!.z - base.z,
        );
      } else {
        root.current.position.lerp(base, 1 - Math.exp(-3 * dt));
        ctl.runAmount = 0;
        ctl.action = "stance";
        ctl.actionT = 0;
        tmp.current.set(base.x * 0.2, 0, (base.z - 9.7) * 0.2);
        root.current.rotation.y = Math.atan2(tmp.current.x - base.x, tmp.current.z - base.z);
      }
    });

    // ---- excitement decay ----
    props.excitementRef.current = Math.max(0, props.excitementRef.current - dt * 0.45);

    // ---- camera ----
    const cam = state.camera;
    let pos = tmp.current.set(0, 8.6, -21.5);
    let look = camLook.current.set(0, 1, 6);
    if (phase === "shot" || phase === "replay") {
      const ball = director.ballPos;
      if (director.shotKind === "bowled") {
        pos = tmp.current.set(0, 1.7, 14.8);
        look = camLook.current.set(0, 0.5, 10);
      } else if (phase === "replay") {
        const side = Math.sign(director.shotTarget.x - director.contactPoint.x) || 1;
        pos = tmp.current.set(director.contactPoint.x + side * 6.2, 1.7, director.contactPoint.z + 3.2);
        look = camLook.current.copy(ball);
      } else if (director.camFollow) {
        pos = tmp.current.set(ball.x * 0.6, Math.max(2.6, ball.y + 3.6), Math.min(6, ball.z - 11));
        look = camLook.current.copy(ball);
      } else {
        pos = tmp.current.set(0, 8.6, -21.5);
        look = camLook.current.copy(ball);
      }
    } else if (phase === "delivery") {
      pos = tmp.current.set(0, 8.2, -20.2);
      look = camLook.current.set(0, 0.9, 7);
    }
    cam.position.lerp(pos, 1 - Math.exp(-4.2 * dt));
    cam.lookAt(look);
  });

  return (
    <>
      <SceneLights night={props.night} quality={props.quality} weather={props.weather} />
      <Stadium stadium={stadium} quality={props.quality} night={props.night} director={director} boardRef={props.boardRef} excitementRef={props.excitementRef} />

      {/* ball */}
      <group ref={ballRef} visible={false}>
        <mesh castShadow={props.quality !== "low"}>
          <sphereGeometry args={[0.11, 20, 16]} />
          <meshStandardMaterial color="#DC2626" roughness={0.35} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.111, 0.008, 6, 24]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.5} />
        </mesh>
      </group>

      {/* bowler */}
      <group ref={bowlerRoot}>
        <Cricketer ctlRef={bowlerCtl} kit={props.bowlKit} helmet={false} />
      </group>

      {/* striker */}
      <group ref={strikerRoot}>
        <Cricketer ctlRef={strikerCtl} kit={props.batKit} bat helmet />
      </group>
      {/* non-striker */}
      <group ref={nonStrikerRoot}>
        <Cricketer ctlRef={nonStrikerCtl} kit={props.batKit} helmet />
      </group>

      {/* keeper */}
      <group ref={keeperRoot}>
        <Cricketer ctlRef={keeperCtl} kit={props.bowlKit} helmet />
      </group>

      {/* fielders */}
      {formation.map((f, i) => (
        <group
          key={`${f.name}-${i}`}
          ref={(el) => {
            fielderRoots[i].current = el;
          }}
          position={fielderBase[i]}
        >
          <Cricketer ctlRef={{ current: fielderCtls[i] }} kit={props.bowlKit} />
        </group>
      ))}
    </>
  );
}
