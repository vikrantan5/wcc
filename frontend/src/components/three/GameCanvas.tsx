// Canvas wrapper: quality-aware dpr/shadows/antialias.

import { Canvas } from "@react-three/fiber";
import type { Quality } from "./Stadium";

export function GameCanvas({ quality, children }: { quality: Quality; children: React.ReactNode }) {
  const dpr: [number, number] | number = quality === "high" ? [1, 2] : quality === "medium" ? [1, 1.5] : 1;
  return (
    <Canvas
      shadows={quality !== "low"}
      dpr={dpr}
      gl={{ antialias: quality !== "low", powerPreference: "high-performance" }}
      camera={{ fov: 40, near: 0.1, far: 700, position: [0, 9, -22] }}
      style={{ position: "absolute", inset: 0 }}
    >
      {children}
    </Canvas>
  );
}
