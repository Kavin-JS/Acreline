import { useEffect, useRef } from "react";
import {
  BoxGeometry, BufferGeometry, CanvasTexture, ConeGeometry, CylinderGeometry, DirectionalLight, EdgesGeometry, ExtrudeGeometry, Float32BufferAttribute,
  Group, HemisphereLight, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Scene,
  Shape, SphereGeometry, SRGBColorSpace, Vector2, Vector3, WebGLRenderer,
} from "three";
import { CORNERS, HL, P, ROAD } from "./parcels";

const wx = (x: number) => (x - 280) / 40;
const wz = (y: number) => (y - 220) / 40;
const parse = (d: string) => d.split(" ").map((s) => s.split(",").map(Number) as [number, number]);
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOutBack = (t: number) => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

function labelTexture(n: string, a: string, strong = false) {
  const c = document.createElement("canvas"); c.width = 256; c.height = strong ? 192 : 128; const g = c.getContext("2d")!;
  g.textAlign = "center"; g.textBaseline = "middle";
  g.fillStyle = "#0A1F33"; g.font = `600 ${strong ? 56 : 46}px "Public Sans", sans-serif`; g.fillText(n, 128, 50);
  g.fillStyle = "#1E2A38"; g.font = `400 ${strong ? 38 : 34}px "Public Sans", sans-serif`; g.fillText(a, 128, 98);
  if (strong) {
    g.fillStyle = "#0A1F33"; g.beginPath(); g.roundRect(52, 128, 152, 46, 10); g.fill();
    g.fillStyle = "#F6F8FB"; g.font = '600 28px "Public Sans", sans-serif'; g.fillText("Your land", 128, 152);
  }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t;
}

function shadowTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d")!;
  const r = g.createRadialGradient(128, 128, 20, 128, 128, 128); r.addColorStop(0, "rgba(0,0,0,0.36)"); r.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = r; g.fillRect(0, 0, 256, 256); return new CanvasTexture(c);
}

export default function Scene3D({ className = "", onReady, onFail }: { className?: string; onReady?: () => void; onFail?: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = host.current!; let disposed = false; let cleanup = () => {};
    (async () => {
      try { await Promise.race([document.fonts.load('600 40px "Public Sans"'), new Promise((r) => setTimeout(r, 1200))]); } catch { /* fall back to system sans */ }
      if (disposed) return;
      let renderer: WebGLRenderer;
      try { renderer = new WebGLRenderer({ antialias: true, alpha: true }); } catch { onFail?.(); return; }
      const canvas = renderer.domElement; canvas.style.cssText = "width:100%;height:100%;display:block";
      el.appendChild(canvas);

      const scene = new Scene(); const camera = new PerspectiveCamera(30, 1, 0.1, 100);
      scene.add(new HemisphereLight(0xffffff, 0xc9d9e3, 1.45));
      const sun = new DirectionalLight(0xffffff, 2.1); sun.position.set(-7, 11, 6); scene.add(sun);
      const dispose: { dispose(): void }[] = []; const track = <T extends { dispose(): void }>(o: T): T => (dispose.push(o), o);

      const shadow = new Mesh(track(new PlaneGeometry(21, 17)), track(new MeshBasicMaterial({ map: track(shadowTexture()), transparent: true, depthWrite: false })));
      shadow.rotation.x = -Math.PI / 2; shadow.position.y = -0.62; scene.add(shadow);
      const board = new Mesh(track(new BoxGeometry(15.2, 0.3, 12.2)), track(new MeshStandardMaterial({ color: 0xeef4f7, roughness: 1 }))); board.position.y = -0.15; scene.add(board);
      const base = new Mesh(track(new BoxGeometry(15.6, 0.22, 12.6)), track(new MeshStandardMaterial({ color: 0x061625, roughness: 1 }))); base.position.y = -0.41; scene.add(base);

      // Road: a ribbon along the same curve as the flat map
      const bez = (t: number): [number, number] => { const u = 1 - t, [a, b, c, d] = [ROAD.p0, ROAD.c1, ROAD.c2, ROAD.p3];
        return [u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0], u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1]]; };
      const N = 60, hw = 0.26, roadY = 0.27; const pos: number[] = [], idx: number[] = [], mid: { X: number; Z: number; ang: number }[] = [];
      for (let i = 0; i <= N; i++) {
        const t = i / N, [x, y] = bez(t), [x2, y2] = bez(Math.min(1, t + 0.002)), [x1, y1] = bez(Math.max(0, t - 0.002));
        const tx = wx(x2) - wx(x1), tz = wz(y2) - wz(y1), len = Math.hypot(tx, tz) || 1, nx = -tz / len, nz = tx / len, X = wx(x), Z = wz(y);
        pos.push(X + nx * hw, roadY, Z + nz * hw, X - nx * hw, roadY, Z - nz * hw); mid.push({ X, Z, ang: -Math.atan2(tz, tx) });
        if (i < N) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      }
      const rg = track(new BufferGeometry()); rg.setAttribute("position", new Float32BufferAttribute(pos, 3)); rg.setIndex(idx); rg.computeVertexNormals();
      scene.add(new Mesh(rg, track(new MeshStandardMaterial({ color: 0x1e2a38, roughness: 0.9 }))));
      const dg = track(new BoxGeometry(0.2, 0.01, 0.045)), dm = track(new MeshBasicMaterial({ color: 0xf6f8fb }));
      for (let i = 2; i < N - 1; i += 4) { const m = new Mesh(dg, dm); m.position.set(mid[i].X, roadY + 0.012, mid[i].Z); m.rotation.y = mid[i].ang; scene.add(m); }

      // Parcels
      type Item = { mesh: Mesh; label: Mesh | null; h: number; delay: number; hl: boolean };
      const items: Item[] = []; const small = el.clientWidth < 520;
      const addParcel = (d: string, color: number, h: number, delay: number, lx: number, ly: number, tex: CanvasTexture | null, hl = false) => {
        const pts = parse(d).map(([x, y]) => [wx(x), wz(y)] as [number, number]);
        const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
        const shape = new Shape(pts.map(([x, z]) => new Vector2(cx + (x - cx) * 0.955, -(cz + (z - cz) * 0.955))));
        const geo = track(new ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false }));
        const mat = track(new MeshStandardMaterial({ color, roughness: 0.8, emissive: hl ? 0xf2a93b : 0x000000, emissiveIntensity: 0 }));
        const mesh = new Mesh(geo, mat); mesh.rotation.x = -Math.PI / 2; mesh.scale.z = 0.001;
        mesh.add(new LineSegments(track(new EdgesGeometry(geo, 25)), track(new LineBasicMaterial({ color: hl ? 0xb7790f : 0x0a1f33, transparent: true, opacity: hl ? 0.95 : 0.45 }))));
        scene.add(mesh);
        let label: Mesh | null = null;
        if (tex && (!small || hl)) { label = new Mesh(track(new PlaneGeometry(2.2, hl ? 1.65 : 1.1)), track(new MeshBasicMaterial({ map: track(tex), transparent: true, depthWrite: false, opacity: 0 })));
          label.rotation.x = -Math.PI / 2; label.position.set(wx(lx), h, wz(ly)); scene.add(label); }
        items.push({ mesh, label, h, delay, hl });
        return mat;
      };
      P.forEach((p, i) => addParcel(p.d, parseInt(p.f.slice(1), 16), 0.14 + ((i * 37) % 5) * 0.03, i * 0.08, p.x, p.y + 7, labelTexture(p.n, p.a)));
      const hlMat = addParcel(HL.d, 0xf2a93b, 0.55, 0.65, 110, 214, labelTexture(HL.n, HL.a, true), true);

      // Survey stones at the highlighted plot's corners, and a pin above it
      const stoneGeo = track(new CylinderGeometry(0.1, 0.12, 0.3, 14)), capGeo = track(new SphereGeometry(0.11, 14, 10));
      const stoneMat = track(new MeshStandardMaterial({ color: 0xf6f8fb, roughness: 0.7 })), capMat = track(new MeshStandardMaterial({ color: 0xb7790f, roughness: 0.5 }));
      const stones = CORNERS.map(([x, y]) => { const g = new Group(); const s = new Mesh(stoneGeo, stoneMat); s.position.y = 0.15; const c = new Mesh(capGeo, capMat); c.position.y = 0.34; g.add(s, c); g.position.set(wx(x), 0.55, wz(y)); g.scale.setScalar(0.001); scene.add(g); return g; });
      const pin = new Group(); pin.position.set(wx(108), 0.55, wz(212)); pin.scale.setScalar(0.001);
      const gem = new Mesh(track(new ConeGeometry(0.2, 0.46, 4)), track(new MeshStandardMaterial({ color: 0xf2a93b, roughness: 0.35, emissive: 0xf2a93b, emissiveIntensity: 0.25 })));
      gem.rotation.x = Math.PI; gem.position.y = 1.15; pin.add(gem); scene.add(pin);

      // Camera rig: slow drift + pointer parallax + scroll-driven flatten
      const target = new Vector3(0.45, 0.15, 0.25); const st = { px: 0, py: 0, sx: 0, sy: 0 };
      const onMove = (e: PointerEvent) => { st.px = (e.clientX / window.innerWidth - 0.5) * 2; st.py = (e.clientY / window.innerHeight - 0.5) * 2; };
      window.addEventListener("pointermove", onMove, { passive: true });
      let dist = 29.2, raf = 0; const t0 = performance.now();
      const resize = () => { const w = el.clientWidth || 1, h = el.clientHeight || 1; renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w < 520 ? 1.5 : 2)); renderer.setSize(w, h, false); camera.aspect = w / h; dist = 29.2 * Math.max(1, 1.28 / camera.aspect); camera.updateProjectionMatrix(); };
      const ro = new ResizeObserver(resize); ro.observe(el); resize();

      const frame = (now: number) => {
        raf = requestAnimationFrame(frame);
        const t = (now - t0) / 1000; st.sx += (st.px - st.sx) * 0.06; st.sy += (st.py - st.sy) * 0.06;
        const p = easeInOut(clamp(window.scrollY / 430));
        const az = -0.42 + Math.sin(t * 0.35) * 0.09 + st.sx * 0.14 + p * 0.4, elv = lerp(0.72, 1.3, p) - st.sy * 0.05, d = dist * (1 + p * 0.1);
        camera.position.set(target.x + d * Math.cos(elv) * Math.sin(az), target.y + d * Math.sin(elv), target.z + d * Math.cos(elv) * Math.cos(az)); camera.lookAt(target);
        const flat = 1 - 0.65 * p;
        for (const it of items) {
          const k = easeOutBack(clamp((t - it.delay) / 0.9)), hh = Math.max(0.001, it.h * k * flat);
          it.mesh.scale.z = hh; if (it.label) { it.label.position.y = hh + 0.012; (it.label.material as MeshBasicMaterial).opacity = clamp(k); }
        }
        hlMat.emissiveIntensity = 0.1 + 0.12 * (0.5 + 0.5 * Math.sin(t * 2.2));
        const hh = 0.55 * Math.max(0.001, easeOutBack(clamp((t - 0.65) / 0.9))) * flat;
        stones.forEach((s, i) => { s.position.y = hh; s.scale.setScalar(Math.max(0.001, easeOutBack(clamp((t - 1.25 - i * 0.08) / 0.5)))); });
        pin.position.y = hh + Math.sin(t * 2) * 0.07; gem.rotation.y = t * 1.1; pin.scale.setScalar(Math.max(0.001, easeOutBack(clamp((t - 1.6) / 0.6))));
        renderer.render(scene, camera);
      };
      const stop = () => { if (raf) { cancelAnimationFrame(raf); raf = 0; } };
      const go = () => { if (!raf) raf = requestAnimationFrame(frame); };
      const io = new IntersectionObserver(([e]) => (e.isIntersecting && !document.hidden ? go() : stop()), { threshold: 0 }); io.observe(el);
      const vis = () => (document.hidden ? stop() : go()); document.addEventListener("visibilitychange", vis);
      go(); onReady?.();

      cleanup = () => {
        stop(); io.disconnect(); ro.disconnect(); window.removeEventListener("pointermove", onMove); document.removeEventListener("visibilitychange", vis);
        dispose.forEach((d) => d.dispose()); renderer.dispose(); renderer.forceContextLoss(); canvas.remove();
      };
    })();
    return () => { disposed = true; cleanup(); };
  }, []);
  return <div ref={host} className={className} aria-hidden="true" />;
}
