import { lazy, Suspense, useState } from "react";
import ParcelMap from "./ParcelMap";
import { useReducedMotion } from "./motion";

const Scene3D = lazy(() => import("./Scene3D"));

/** 3D scene when the device allows it; the flat survey sketch otherwise (and while 3D loads). */
export default function HeroMap() {
  const reduce = useReducedMotion(); const [ready, setReady] = useState(false); const [failed, setFailed] = useState(false);
  const use3d = !reduce && !failed;
  const live = use3d && ready;
  return (
    <div className={`relative aspect-[560/440] w-full overflow-hidden rounded-md transition-all duration-700 ${live ? "border border-transparent" : "border border-paper/20 shadow-2xl shadow-black/25"}`}>
      <ParcelMap className={`absolute inset-0 block h-full w-full transition-opacity duration-700 ${live ? "opacity-0" : "opacity-100"}`} />
      {use3d && (
        <Suspense fallback={null}>
          <Scene3D className={`absolute inset-0 transition-opacity duration-700 ${ready ? "opacity-100" : "opacity-0"}`} onReady={() => setReady(true)} onFail={() => setFailed(true)} />
        </Suspense>
      )}
    </div>
  );
}
