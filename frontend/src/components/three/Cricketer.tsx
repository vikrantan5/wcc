// Procedural low-poly cricketer — helmeted batter with bat, bowler with a
// windmill delivery action, keeper crouch, fielders with chase/catch poses.
// Animation is driven each frame from a mutable control object so the scene
// never re-renders for animation.

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";

export interface Kit {
  primary: string;
  secondary: string;
  skin: string;
}

export interface RigCtl {
  action: string; // stance | drive | cut | pull | sweep | loft | glance | defend | delivery | celebrate | bowledOut | catch | receive | jog
  actionT: number; // 0..1 progress through the action
  runCycle: number; // locomotion phase (radians, accumulates)
  runAmount: number; // 0..1 running intensity
  bob: number; // idle phase
}

export function makeCtl(): RigCtl {
  return { action: "stance", actionT: 0, runCycle: 0, runAmount: 0, bob: Math.random() * 6 };
}

const SKINS = ["#C68863", "#8D5524", "#E0AC69", "#68492C", "#F1C27D", "#A26646", "#B07B56", "#9C6B43"];

export function skinFor(i: number): string {
  return SKINS[i % SKINS.length];
}

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

export function Cricketer({ ctlRef, kit, bat = false, helmet = false, rootRef }: {
  ctlRef: React.RefObject<RigCtl>;
  kit: Kit;
  bat?: boolean;
  helmet?: boolean;
  rootRef?: React.RefObject<THREE.Group>;
}) {
  const inner = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const batRef = useRef<THREE.Group>(null);

  useFrame(() => {
    const c = ctlRef.current;
    if (!c || !inner.current) return;
    const t = c.bob;

    inner.current.rotation.y = 0; // yaw handled by parent
    const run = c.runAmount;

    // base pose
    let torsoX = 0.06 + run * 0.3;
    let armLX = run > 0.05 ? Math.sin(c.runCycle) * 0.9 * run : Math.sin(t * 1.3) * 0.06;
    let armRX = run > 0.05 ? -Math.sin(c.runCycle) * 0.9 * run : -Math.sin(t * 1.3) * 0.06;
    let armLZ = 0.12;
    let armRZ = -0.12;
    let legLX = run > 0.05 ? Math.sin(c.runCycle) * 0.85 * run : 0;
    let legRX = run > 0.05 ? -Math.sin(c.runCycle) * 0.85 * run : 0;
    let rootY = 0;
    let batX = bat ? -0.5 : 0;
    let batZ = bat ? 0.35 : 0;

    const at = easeInOut(Math.min(1, c.actionT));
    switch (c.action) {
      case "stance":
        if (bat) {
          batX = -0.9;
          batZ = 0.9;
          armRX = -0.7;
          armLX = -0.5;
        }
        break;
      case "drive":
      case "loft":
        batX = -2.1 + at * 3.1;
        batZ = 0.9 - at * 1.5;
        armRX = -2.1 + at * 2.9;
        armLX = -1.7 + at * 2.4;
        torsoX = 0.25 - at * 0.5;
        if (c.action === "loft") {
          batX = -2.3 + at * 3.6;
          rootY = Math.max(0, Math.sin(at * Math.PI)) * 0.18;
        }
        break;
      case "cut":
        batX = -1.6 + at * 2.4;
        batZ = 0.2 + at * 1.5;
        armRX = -1.4 + at * 2.1;
        armLX = -0.8 + at * 1.1;
        torsoX = 0.3 - at * 0.55;
        break;
      case "pull":
        batX = -1.9 + at * 2.6;
        batZ = -0.6 + at * 1.9;
        armRX = -1.9 + at * 2.5;
        armLX = -1.5 + at * 2.1;
        torsoX = 0.28 - at * 0.5;
        break;
      case "sweep":
        rootY = -0.28 * Math.sin(Math.min(1, at * 1.4) * Math.PI);
        batX = -1.4 + at * 2.2;
        batZ = 0.1 + at * 1.7;
        armRX = -1.2 + at * 2.0;
        torsoX = 0.5 - at * 0.6;
        break;
      case "glance":
        batX = -1.2 + at * 2.0;
        batZ = 0.7 - at * 2.1;
        armRX = -1.0 + at * 1.7;
        torsoX = 0.15;
        break;
      case "defend":
        batX = -0.7 + at * 1.1;
        batZ = 1.0 - at * 0.7;
        armRX = -0.6 + at * 0.8;
        armLX = -0.4 + at * 0.6;
        torsoX = 0.3;
        break;
      case "delivery": {
        // full windmill of the bowling arm
        const wind = c.actionT;
        armRX = -0.4 - wind * Math.PI * 2.1;
        armRZ = -0.05;
        armLX = -1.2 + wind * 1.4;
        torsoX = 0.15 + wind * 0.4;
        legLX = 0.5 - wind * 0.9;
        legRX = -0.4 + wind * 0.6;
        break;
      }
      case "celebrate":
        armLX = Math.PI - 0.3;
        armRX = Math.PI - 0.3;
        armLZ = 0.5;
        armRZ = -0.5;
        rootY = Math.abs(Math.sin(t * 6)) * 0.14;
        break;
      case "bowledOut":
        torsoX = 0.2 + at * 0.8;
        armLX = 0.4;
        armRX = 0.4;
        break;
      case "catch":
        armLX = -2.9;
        armRX = -2.9;
        armLZ = 0.35;
        armRZ = -0.35;
        rootY = Math.max(0, Math.sin(Math.min(1, c.actionT * 1.3) * Math.PI)) * 0.2;
        break;
      case "receive":
        armLX = -1.2;
        armRX = -1.2;
        break;
      case "crouch":
        rootY = -0.34;
        legLX = 0.85;
        legRX = 0.85;
        armLX = -1.15;
        armRX = -1.15;
        torsoX = 0.55;
        break;
      case "jog":
        legLX = Math.sin(c.runCycle) * 0.6;
        legRX = -Math.sin(c.runCycle) * 0.6;
        armLX = -Math.sin(c.runCycle) * 0.55;
        armRX = Math.sin(c.runCycle) * 0.55;
        break;
    }

    if (torso.current) torso.current.rotation.x = torsoX;
    if (armL.current) armL.current.rotation.set(armLX, 0, armLZ);
    if (armR.current) armR.current.rotation.set(armRX, 0, armRZ);
    if (legL.current) legL.current.rotation.x = legLX;
    if (legR.current) legR.current.rotation.x = legRX;
    if (inner.current) inner.current.position.y = rootY + (run > 0.05 ? Math.abs(Math.sin(c.runCycle)) * 0.05 : Math.sin(t * 2) * 0.012);
    if (batRef.current) {
      batRef.current.rotation.x = batX;
      batRef.current.rotation.z = batZ;
    }
  });

  return (
    <group ref={rootRef}>
      <group ref={inner}>
        {/* torso + head */}
        <group ref={torso} position={[0, 0.86, 0]}>
          <mesh position={[0, 0.22, 0]} castShadow>
            <capsuleGeometry args={[0.17, 0.42, 4, 12]} />
            <meshStandardMaterial color={kit.primary} roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.1, 0.08]}>
            <boxGeometry args={[0.3, 0.3, 0.12]} />
            <meshStandardMaterial color={kit.secondary} roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.62, 0]}>
            <sphereGeometry args={[0.13, 16, 12]} />
            <meshStandardMaterial color={kit.skin} roughness={0.65} />
          </mesh>
          {helmet ? (
            <mesh position={[0, 0.66, -0.02]}>
              <sphereGeometry args={[0.145, 16, 12, 0, Math.PI * 2, 0, Math.PI / 1.7]} />
              <meshStandardMaterial color={kit.primary} roughness={0.35} metalness={0.25} />
            </mesh>
          ) : (
            <mesh position={[0, 0.72, -0.01]}>
              <cylinderGeometry args={[0.135, 0.14, 0.05, 12]} />
              <meshStandardMaterial color={kit.secondary} roughness={0.6} />
            </mesh>
          )}
          {/* arms */}
          <group ref={armL} position={[-0.23, 0.42, 0]}>
            <mesh position={[0, -0.2, 0]} castShadow>
              <capsuleGeometry args={[0.05, 0.3, 4, 8]} />
              <meshStandardMaterial color={kit.primary} roughness={0.75} />
            </mesh>
            <mesh position={[0, -0.42, 0]}>
              <sphereGeometry args={[0.05, 8, 8]} />
              <meshStandardMaterial color={kit.skin} roughness={0.6} />
            </mesh>
          </group>
          <group ref={armR} position={[0.23, 0.42, 0]}>
            <mesh position={[0, -0.2, 0]} castShadow>
              <capsuleGeometry args={[0.05, 0.3, 4, 8]} />
              <meshStandardMaterial color={kit.primary} roughness={0.75} />
            </mesh>
            <mesh position={[0, -0.42, 0]}>
              <sphereGeometry args={[0.05, 8, 8]} />
              <meshStandardMaterial color={kit.skin} roughness={0.6} />
            </mesh>
            {bat && (
              <group ref={batRef} position={[0, -0.44, 0]}>
                <mesh position={[0, -0.1, 0]}>
                  <cylinderGeometry args={[0.018, 0.018, 0.22, 8]} />
                  <meshStandardMaterial color="#3B2A1A" roughness={0.8} />
                </mesh>
                <mesh position={[0, -0.5, 0.01]}>
                  <boxGeometry args={[0.105, 0.62, 0.04]} />
                  <meshStandardMaterial color="#E3C58B" roughness={0.55} />
                </mesh>
              </group>
            )}
          </group>
        </group>
        {/* legs */}
        <group ref={legL} position={[-0.1, 0.8, 0]}>
          <mesh position={[0, -0.38, 0]} castShadow>
            <capsuleGeometry args={[0.065, 0.52, 4, 8]} />
            <meshStandardMaterial color={bat ? "#F1F5F9" : kit.secondary} roughness={0.8} />
          </mesh>
          {bat && (
            <mesh position={[0, -0.45, 0.055]}>
              <boxGeometry args={[0.16, 0.5, 0.09]} />
              <meshStandardMaterial color="#F8FAFC" roughness={0.7} />
            </mesh>
          )}
        </group>
        <group ref={legR} position={[0.1, 0.8, 0]}>
          <mesh position={[0, -0.38, 0]} castShadow>
            <capsuleGeometry args={[0.065, 0.52, 4, 8]} />
            <meshStandardMaterial color={bat ? "#F1F5F9" : kit.secondary} roughness={0.8} />
          </mesh>
          {bat && (
            <mesh position={[0, -0.45, 0.055]}>
              <boxGeometry args={[0.16, 0.5, 0.09]} />
              <meshStandardMaterial color="#F8FAFC" roughness={0.7} />
            </mesh>
          )}
        </group>
      </group>
    </group>
  );
}
