import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

function isSoftwareWebGL(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    if (!ext) return false;
    const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || "");
    return /swiftshader|llvmpipe|software|mesa offscreen|basic render/i.test(renderer);
  } catch {
    return false;
  }
}

function createCanopyPanelGeometry(
  uStart: number,
  uEnd: number,
  archRadius: number,
  archSpan: number,
  chordHalf: number,
  segmentsU = 8,
  segmentsV = 14
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iu = 0; iu <= segmentsU; iu++) {
    const u = uStart + ((uEnd - uStart) * iu) / segmentsU;
    const angle = (u - 0.5) * archSpan;
    const baseX = Math.sin(angle) * archRadius;
    const baseY = Math.cos(angle) * archRadius - archRadius * 0.72;

    // Slight airfoil taper toward wingtips
    const tipFactor = 1 - Math.pow(Math.abs(u - 0.5) * 2, 2.2) * 0.32;
    const cellInflation = Math.sin((iu / segmentsU) * Math.PI) * 0.085 * tipFactor;

    for (let iv = 0; iv <= segmentsV; iv++) {
      const v = iv / segmentsV;
      const z = (v - 0.5) * chordHalf * 2 * tipFactor;
      const camber = Math.sin(v * Math.PI) * (0.14 * tipFactor) + cellInflation * Math.sin(v * Math.PI);

      // Rotate inflation outward along the radial normal of the arch
      const nx = Math.sin(angle);
      const ny = Math.cos(angle);
      const x = baseX + nx * camber;
      const y = baseY + ny * camber;

      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = segmentsV + 1;
  for (let iu = 0; iu < segmentsU; iu++) {
    for (let iv = 0; iv < segmentsV; iv++) {
      const a = iu * stride + iv;
      const b = (iu + 1) * stride + iv;
      const c = (iu + 1) * stride + (iv + 1);
      const d = iu * stride + (iv + 1);
      indices.push(a, d, b, b, d, c);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function getCanopyEdgePoint(
  u: number,
  v: number,
  archRadius: number,
  archSpan: number,
  chordHalf: number
): THREE.Vector3 {
  const angle = (u - 0.5) * archSpan;
  const baseX = Math.sin(angle) * archRadius;
  const baseY = Math.cos(angle) * archRadius - archRadius * 0.72;
  const tipFactor = 1 - Math.pow(Math.abs(u - 0.5) * 2, 2.2) * 0.32;
  const z = (v - 0.5) * chordHalf * 2 * tipFactor;
  const camber = Math.sin(v * Math.PI) * (0.14 * tipFactor);
  return new THREE.Vector3(baseX + Math.sin(angle) * camber, baseY + Math.cos(angle) * camber, z);
}

interface ParachuteThreeCanvasProps {
  className?: string;
}

export const ParachuteThreeCanvas: React.FC<ParachuteThreeCanvasProps> = ({
  className = "",
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      return;
    }

    const gl = renderer.getContext();
    const softwareGl = isSoftwareWebGL(gl);
    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    renderer.setPixelRatio(softwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.setAttribute("aria-hidden", "true");
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 60);
    camera.position.set(0.35, 0.55, 6.2);
    camera.lookAt(0, -0.15, 0);

    // Balanced daylight monochrome studio lighting
    const ambient = new THREE.AmbientLight(0xffffff, 0.65);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.85);
    keyLight.position.set(4.2, 6.5, 5.2);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xf5f5f5, 0.9);
    rimLight.position.set(-4.8, 2.2, -3.5);
    scene.add(rimLight);

    // Master assembly matching the monochrome parachute logo proportions
    const rootGroup = new THREE.Group();
    rootGroup.position.set(0, 0.18, 0);
    scene.add(rootGroup);

    const parachuteGroup = new THREE.Group();
    rootGroup.add(parachuteGroup);

    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];

    const cellPalette = [
      0x141414,
      0x1a1a1a,
      0x121212,
      0x171717,
      0x1f1f1f,
      0x3a3a3a,
      0xd4d4d4,
      0xc2c2c2,
      0x2b2b2b,
    ];

    const archRadius = 1.62;
    const archSpan = Math.PI * 0.68;
    const chordHalf = 0.64;
    const numCells = cellPalette.length;

    const ribMaterial = new THREE.MeshStandardMaterial({
      color: 0xe5e5e5,
      roughness: 0.42,
      metalness: 0.2,
    });
    materials.push(ribMaterial);

    // Build 9 sculptural parafoil canopy cells + seam ribs
    for (let i = 0; i < numCells; i++) {
      const uStart = i / numCells;
      const uEnd = (i + 1) / numCells;
      const cellGeo = createCanopyPanelGeometry(uStart, uEnd, archRadius, archSpan, chordHalf);
      geometries.push(cellGeo);

      const isLightCell = cellPalette[i] > 0x909090;
      const cellMat = new THREE.MeshStandardMaterial({
        color: cellPalette[i],
        roughness: isLightCell ? 0.48 : 0.36,
        metalness: isLightCell ? 0.12 : 0.32,
        side: THREE.DoubleSide,
      });
      materials.push(cellMat);

      const cellMesh = new THREE.Mesh(cellGeo, cellMat);
      cellMesh.position.y = 1.15;
      parachuteGroup.add(cellMesh);

      if (i > 0) {
        const ribPoints: THREE.Vector3[] = [];
        for (let s = 0; s <= 12; s++) {
          const p = getCanopyEdgePoint(uStart, s / 12, archRadius, archSpan, chordHalf);
          p.y += 1.15;
          ribPoints.push(p);
        }
        const ribCurve = new THREE.CatmullRomCurve3(ribPoints);
        const ribGeo = new THREE.TubeGeometry(ribCurve, 20, 0.011, 6, false);
        geometries.push(ribGeo);
        const ribMesh = new THREE.Mesh(ribGeo, ribMaterial);
        parachuteGroup.add(ribMesh);
      }
    }

    // Subtle leading-edge structural arch bar
    const leadingEdgePts: THREE.Vector3[] = [];
    const trailingEdgePts: THREE.Vector3[] = [];
    for (let i = 0; i <= 32; i++) {
      const u = i / 32;
      const le = getCanopyEdgePoint(u, 0, archRadius, archSpan, chordHalf);
      le.y += 1.15;
      leadingEdgePts.push(le);

      const te = getCanopyEdgePoint(u, 1, archRadius, archSpan, chordHalf);
      te.y += 1.15;
      trailingEdgePts.push(te);
    }
    const edgeMat = new THREE.MeshStandardMaterial({
      color: 0x171717,
      roughness: 0.34,
      metalness: 0.45,
    });
    materials.push(edgeMat);

    const leadingGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(leadingEdgePts),
      44,
      0.022,
      8,
      false
    );
    const trailingGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(trailingEdgePts),
      44,
      0.016,
      8,
      false
    );
    geometries.push(leadingGeo, trailingGeo);
    parachuteGroup.add(new THREE.Mesh(leadingGeo, edgeMat));
    parachuteGroup.add(new THREE.Mesh(trailingGeo, edgeMat));

    // Twin anodized risers & harness bar
    const harnessMat = new THREE.MeshStandardMaterial({
      color: 0x111111,
      roughness: 0.32,
      metalness: 0.65,
    });
    materials.push(harnessMat);

    const leftAnchor = new THREE.Vector3(-0.22, -0.58, 0);
    const rightAnchor = new THREE.Vector3(0.22, -0.58, 0);

    const crossbarGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.48, 12);
    crossbarGeo.rotateZ(Math.PI / 2);
    geometries.push(crossbarGeo);
    const crossbar = new THREE.Mesh(crossbarGeo, harnessMat);
    crossbar.position.set(0, -0.58, 0);
    parachuteGroup.add(crossbar);

    // Lower V-harness pods mirroring the logo silhouette
    const leftPodCurve = new THREE.CatmullRomCurve3([
      leftAnchor,
      new THREE.Vector3(-0.14, -0.92, 0.03),
      new THREE.Vector3(-0.045, -1.04, 0),
    ]);
    const rightPodCurve = new THREE.CatmullRomCurve3([
      rightAnchor,
      new THREE.Vector3(0.14, -0.92, -0.03),
      new THREE.Vector3(0.045, -1.04, 0),
    ]);
    const leftPodGeo = new THREE.TubeGeometry(leftPodCurve, 16, 0.028, 8, false);
    const rightPodGeo = new THREE.TubeGeometry(rightPodCurve, 16, 0.028, 8, false);
    geometries.push(leftPodGeo, rightPodGeo);
    parachuteGroup.add(new THREE.Mesh(leftPodGeo, harnessMat));
    parachuteGroup.add(new THREE.Mesh(rightPodGeo, harnessMat));

    const podNodeGeo = new THREE.SphereGeometry(0.055, 16, 16);
    geometries.push(podNodeGeo);
    const leftNode = new THREE.Mesh(podNodeGeo, harnessMat);
    leftNode.scale.set(0.75, 1.35, 0.9);
    leftNode.position.set(-0.045, -1.04, 0);
    const rightNode = new THREE.Mesh(podNodeGeo, harnessMat);
    rightNode.scale.set(0.75, 1.35, 0.9);
    rightNode.position.set(0.045, -1.04, 0);
    parachuteGroup.add(leftNode, rightNode);

    // Suspension lines connecting canopy arch to harness anchors
    const lineMat = new THREE.MeshStandardMaterial({
      color: 0x262626,
      roughness: 0.45,
      metalness: 0.5,
    });
    materials.push(lineMat);

    const lineAttachUs = [0.06, 0.19, 0.31, 0.42, 0.58, 0.69, 0.81, 0.94];
    lineAttachUs.forEach((u, idx) => {
      const targetAnchor = u < 0.5 ? leftAnchor : rightAnchor;
      const vPos = idx % 2 === 0 ? 0.18 : 0.82;
      const topPoint = getCanopyEdgePoint(u, vPos, archRadius, archSpan, chordHalf);
      topPoint.y += 1.15;

      const mid = new THREE.Vector3()
        .lerpVectors(topPoint, targetAnchor, 0.5)
        .add(new THREE.Vector3((u - 0.5) * 0.08, 0, (vPos - 0.5) * 0.06));
      const curve = new THREE.CatmullRomCurve3([topPoint, mid, targetAnchor]);
      const lineGeo = new THREE.TubeGeometry(curve, 14, 0.0085, 5, false);
      geometries.push(lineGeo);
      parachuteGroup.add(new THREE.Mesh(lineGeo, lineMat));
    });

    // Subtle ground ripple rings echoing the reflection lines under the logo
    const rippleGroup = new THREE.Group();
    rippleGroup.position.set(0, -1.52, 0);
    rootGroup.add(rippleGroup);

    const ringConfigs = [
      { radius: 0.52, tube: 0.006, opacity: 0.36 },
      { radius: 0.92, tube: 0.005, opacity: 0.24 },
      { radius: 1.38, tube: 0.0045, opacity: 0.14 },
    ];
    const rippleRings: THREE.Mesh[] = [];
    ringConfigs.forEach(({ radius, tube, opacity }) => {
      const geo = new THREE.TorusGeometry(radius, tube, 8, 72);
      geo.rotateX(Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({
        color: 0x171717,
        transparent: true,
        opacity,
      });
      geometries.push(geo);
      materials.push(mat);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.scale.set(1.22, 1, 0.65);
      rippleRings.push(mesh);
      rippleGroup.add(mesh);
    });

    // Subtle monochrome dot-matrix orbital halo
    const dotCount = 120;
    const dotPositions = new Float32Array(dotCount * 3);
    for (let i = 0; i < dotCount; i++) {
      const theta = (i / dotCount) * Math.PI * 2;
      const r = 2.45 + (i % 3) * 0.04;
      dotPositions[i * 3] = Math.cos(theta) * r;
      dotPositions[i * 3 + 1] = Math.sin(theta * 2) * 0.14 - 0.1;
      dotPositions[i * 3 + 2] = Math.sin(theta) * r;
    }
    const dotGeo = new THREE.BufferGeometry();
    dotGeo.setAttribute("position", new THREE.BufferAttribute(dotPositions, 3));
    const dotMat = new THREE.PointsMaterial({
      color: 0x525252,
      size: 0.028,
      transparent: true,
      opacity: 0.34,
      sizeAttenuation: true,
    });
    geometries.push(dotGeo);
    materials.push(dotMat);
    const orbitDots = new THREE.Points(dotGeo, dotMat);
    orbitDots.rotation.x = 0.24;
    orbitDots.rotation.z = -0.14;
    rootGroup.add(orbitDots);

    // Subtle interactive pointer tilt (zero GC in render loop)
    let pointerX = 0;
    let pointerY = 0;
    let smoothTiltX = 0;
    let smoothTiltY = 0;

    const handlePointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerX = THREE.MathUtils.clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
      pointerY = THREE.MathUtils.clamp(((e.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
    };

    const handlePointerLeave = () => {
      pointerX = 0;
      pointerY = 0;
    };

    container.addEventListener("pointermove", handlePointerMove);
    container.addEventListener("pointerleave", handlePointerLeave);

    const handleResize = () => {
      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.render(scene, camera);
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    // Resting frame pose
    parachuteGroup.rotation.set(0.08, -0.22, -0.04);
    renderer.render(scene, camera);

    // Software-WebGL frame pacing guard (WebGL2 fenceSync + 80ms breath)
    let disposed = false;
    let rafId = 0;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let lastTime = performance.now();
    let elapsed = 0;

    const scheduleNext = (callback: () => void) => {
      if (disposed) return;
      if (!softwareGl) {
        rafId = requestAnimationFrame(callback);
        return;
      }
      if (gl instanceof WebGL2RenderingContext) {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const pollFence = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          if (!sync) {
            timeoutId = setTimeout(callback, 80);
            return;
          }
          const status = gl.clientWaitSync(sync, 0, 0);
          if (status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED) {
            gl.deleteSync(sync);
            timeoutId = setTimeout(callback, 80);
          } else {
            timeoutId = setTimeout(pollFence, 16);
          }
        };
        timeoutId = setTimeout(pollFence, 16);
      } else {
        timeoutId = setTimeout(callback, 80);
      }
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.08);
      lastTime = now;
      elapsed += dt;

      smoothTiltX = THREE.MathUtils.damp(smoothTiltX, pointerX, 3.8, dt);
      smoothTiltY = THREE.MathUtils.damp(smoothTiltY, pointerY, 3.8, dt);

      parachuteGroup.position.y = Math.sin(elapsed * 1.15) * 0.095;
      parachuteGroup.rotation.y =
        -0.2 + Math.sin(elapsed * 0.55) * 0.16 + smoothTiltX * 0.34;
      parachuteGroup.rotation.x =
        0.07 + Math.cos(elapsed * 0.72) * 0.045 + smoothTiltY * 0.2;
      parachuteGroup.rotation.z =
        -0.03 + Math.sin(elapsed * 0.48) * 0.045 - smoothTiltX * 0.1;

      orbitDots.rotation.y = elapsed * 0.09;

      for (let i = 0; i < rippleRings.length; i++) {
        const pulse = 1 + Math.sin(elapsed * 1.15 + i * 0.9) * 0.05;
        rippleRings[i].scale.set(1.22 * pulse, 1, 0.65 * pulse);
      }

      renderer.render(scene, camera);
      scheduleNext(tick);
    };

    if (!prefersReducedMotion) {
      scheduleNext(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      if (timeoutId) clearTimeout(timeoutId);
      resizeObserver.disconnect();
      container.removeEventListener("pointermove", handlePointerMove);
      container.removeEventListener("pointerleave", handlePointerLeave);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={mountRef} className={`w-full h-full ${className}`} />;
};
