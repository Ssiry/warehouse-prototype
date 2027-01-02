import { useEffect, useRef } from "react";
import * as THREE from "three";

export default function SpiralSconce() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
    } catch {
      host.classList.add("sconce-webgl-fallback");
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    camera.position.set(4.8, 2.1, 8.8);
    camera.lookAt(0, 0, 0);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
    renderer.setSize(host.clientWidth, host.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    renderer.domElement.setAttribute("aria-hidden", "true");
    host.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffe8c8, 1.15));
    const key = new THREE.PointLight(0xffd18a, 115, 14);
    key.position.set(3.2, 3.5, 4);
    scene.add(key);
    const cool = new THREE.PointLight(0xc7eaff, 65, 12);
    cool.position.set(-3, 1.2, 2.8);
    scene.add(cool);
    const rim = new THREE.PointLight(0xffb84e, 90, 10);
    rim.position.set(0, -1.5, -2);
    scene.add(rim);

    const sculpture = new THREE.Group();
    scene.add(sculpture);

    const brass = new THREE.MeshPhysicalMaterial({
      color: 0xb77b2e, metalness: 0.88, roughness: 0.2,
      clearcoat: 1, clearcoatRoughness: 0.12,
    });
    const brassBright = new THREE.MeshStandardMaterial({
      color: 0xf4c875, metalness: 0.9, roughness: 0.16,
    });
    const crystal = new THREE.MeshPhysicalMaterial({
      color: 0xdff5fa, metalness: 0.08, roughness: 0.08,
      transmission: 0.28, thickness: 0.8, ior: 1.48,
      clearcoat: 1, clearcoatRoughness: 0.04,
      transparent: true, opacity: 0.94, side: THREE.DoubleSide,
      emissive: 0x8bc8df, emissiveIntensity: 0.08,
    });
    const crystalEdge = new THREE.MeshStandardMaterial({
      color: 0xffe5b1, metalness: 0.42, roughness: 0.18,
      emissive: 0x9b6228, emissiveIntensity: 0.12,
    });

    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 3.9, 32), brassBright);
    spine.position.y = 0.02;
    sculpture.add(spine);

    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 32), brass);
    capTop.position.y = 1.98;
    sculpture.add(capTop);
    const capBottom = capTop.clone();
    capBottom.position.y = -1.92;
    sculpture.add(capBottom);

    // A continuous, faceted crystal helix: two and a half turns around the brass spine.
    const points: THREE.Vector3[] = [];
    const turns = Math.PI * 5;
    for (let i = 0; i <= 240; i++) {
      const t = i / 240;
      const angle = t * turns - Math.PI / 2;
      const radius = 0.78 + Math.sin(t * Math.PI * 2) * 0.035;
      points.push(new THREE.Vector3(
        Math.cos(angle) * radius,
        1.62 - t * 3.24,
        Math.sin(angle) * radius,
      ));
    }
    const curve = new THREE.CatmullRomCurve3(points);
    const ribbonShape = new THREE.Shape();
    ribbonShape.moveTo(-0.23, -0.075);
    ribbonShape.lineTo(0.23, -0.075);
    ribbonShape.lineTo(0.23, 0.075);
    ribbonShape.lineTo(-0.23, 0.075);
    ribbonShape.closePath();
    const crystalRibbon = new THREE.Mesh(
      new THREE.ExtrudeGeometry(ribbonShape, {
        steps: 360, bevelEnabled: true, bevelSegments: 3,
        bevelSize: 0.028, bevelThickness: 0.022, extrudePath: curve,
      }),
      crystal,
    );
    sculpture.add(crystalRibbon);

    // Fine warm-metal lines along the two edges make the glass ribbon read as crafted crystal.
    for (const offset of [-0.205, 0.205]) {
      const edgePoints = points.map((point, index) => {
        const tangent = curve.getTangent(index / (points.length - 1));
        const side = new THREE.Vector3(0, 1, 0).cross(tangent).normalize();
        return point.clone().addScaledVector(side, offset);
      });
      const edgeCurve = new THREE.CatmullRomCurve3(edgePoints);
      sculpture.add(new THREE.Mesh(new THREE.TubeGeometry(edgeCurve, 360, 0.012, 5, false), crystalEdge));
    }

    // Circular wall plate and the short brass arm behind the light.
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.16, 64), brass);
    plate.rotation.x = Math.PI / 2;
    plate.position.set(0, -0.05, -0.62);
    sculpture.add(plate);
    const plateInset = new THREE.Mesh(
      new THREE.CylinderGeometry(0.66, 0.66, 0.025, 64),
      new THREE.MeshStandardMaterial({ color: 0xd9a64f, metalness: 0.9, roughness: 0.24 }),
    );
    plateInset.rotation.x = Math.PI / 2;
    plateInset.position.set(0, -0.05, -0.51);
    sculpture.add(plateInset);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.48, 24), brassBright);
    arm.rotation.x = Math.PI / 2;
    arm.position.set(0, -0.05, -0.28);
    sculpture.add(arm);

    const halo = new THREE.PointLight(0xffc46c, 26, 4.5);
    halo.position.set(0, 0, 0.2);
    sculpture.add(halo);

    sculpture.rotation.y = -0.18;
    sculpture.rotation.x = 0.04;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const clock = new THREE.Clock();
    let frame = 0;
    let width = host.clientWidth;
    let height = host.clientHeight;

    const resize = () => {
      width = Math.max(host.clientWidth, 1);
      height = Math.max(host.clientHeight, 1);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);

    const render = () => {
      frame = window.requestAnimationFrame(render);
      const elapsed = clock.getElapsedTime();
      if (!reducedMotion) {
        sculpture.rotation.y = -0.18 + Math.sin(elapsed * 0.32) * 0.22;
        sculpture.rotation.x = 0.04 + Math.sin(elapsed * 0.22) * 0.035;
        sculpture.position.y = Math.sin(elapsed * 0.7) * 0.045;
      }
      renderer.render(scene, camera);
    };
    render();

    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => material.dispose());
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={hostRef} className="sconce-scene sconce-webgl-scene" role="img" aria-label="A three-dimensional spiral crystal wall light with a polished brass frame" />;
}
