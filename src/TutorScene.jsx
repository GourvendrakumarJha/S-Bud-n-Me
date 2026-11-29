import React, { useEffect, useRef, useState } from "react";
import TutorAvatar from "./TutorAvatar.jsx";

export default function TutorScene({ tutor, speaking = false }) {
  const host = useRef(null);
  const live = useRef({ speaking, spin: 0 });
  live.current.speaking = speaking;
  const [ready, setReady] = useState(false);
  const [fallback, setFallback] = useState(false);
  useEffect(() => {
    let disposed = false,
      renderer,
      frame,
      observer,
      visibilityObserver;
    let visible = true;
    setReady(false);
    setFallback(false);
    const mount = host.current;
    const pointer = { x: 0, y: 0 };
    const move = (e) => {
      const r = mount.getBoundingClientRect();
      pointer.x = ((e.clientX - r.left) / r.width - 0.5) * 2;
      pointer.y = ((e.clientY - r.top) / r.height - 0.5) * 2;
    };
    const leave = () => {
      pointer.x = 0;
      pointer.y = 0;
    };
    mount.addEventListener("pointermove", move);
    mount.addEventListener("pointerleave", leave);
    let scene;
    import("three")
      .then((T) => {
        if (disposed) return;
        try {
          renderer = new T.WebGLRenderer({
            alpha: true,
            antialias: true,
            powerPreference: "low-power",
          });
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
          renderer.shadowMap.enabled = true;
          renderer.shadowMap.type = T.PCFSoftShadowMap;
          renderer.setClearColor(0x000000, 0);
          renderer.outputColorSpace = T.SRGBColorSpace;
          renderer.toneMapping = T.ACESFilmicToneMapping;
          renderer.toneMappingExposure = 1.05;
          mount.appendChild(renderer.domElement);
          renderer.domElement.setAttribute("aria-hidden", "true");
          scene = new T.Scene();
          const camera = new T.PerspectiveCamera(32, 1, 0.1, 50);
          camera.position.set(0, 0.65, 8.5);
          camera.lookAt(0, 0.1, 0);
          scene.add(new T.HemisphereLight("#fff7ff", "#716192", 1.8));
          const key = new T.DirectionalLight("#fff1da", 3);
          key.position.set(-3, 5, 5);
          key.castShadow = true;
          key.shadow.mapSize.set(512, 512);
          scene.add(key);
          const rim = new T.PointLight("#e6dcff", 12);
          rim.position.set(3, 2, -2);
          scene.add(rim);
          const colored = new T.PointLight(tutor.color, 5);
          colored.position.set(-3, -1, 2);
          scene.add(colored);
          const material = (color, roughness = 0.32, metalness = 0.04) =>
            new T.MeshStandardMaterial({ color, roughness, metalness });
          const bodyMat = material(tutor.color);
          const dark = material(tutor.dark);
          const white = material("#fffdf7", 0.2);
          const ink = material("#30243f", 0.22);
          const gold = material("#f5c462", 0.23, 0.6);
          const mesh = (
            geometry,
            mat,
            parent,
            pos = [0, 0, 0],
            scale = [1, 1, 1],
          ) => {
            const m = new T.Mesh(geometry, mat);
            m.position.set(...pos);
            m.scale.set(...scale);
            m.castShadow = true;
            m.receiveShadow = true;
            parent.add(m);
            return m;
          };
          const ball = (mat, parent, pos, scale) =>
            mesh(new T.SphereGeometry(1, 32, 20), mat, parent, pos, scale);
          const root = new T.Group();
          scene.add(root);
          ball(bodyMat, root, [0, 0.05, 0], [0.95, 1.05, 0.7]);
          ball(dark, root, [-0.43, -0.91, 0.2], [0.38, 0.18, 0.43]);
          ball(dark, root, [0.43, -0.91, 0.2], [0.38, 0.18, 0.43]);
          ball(bodyMat, root, [-1.0, -0.08, 0], [0.22, 0.4, 0.25]).rotation.z =
            0.5;
          const arm = new T.Group();
          arm.position.set(0.9, 0.12, 0);
          root.add(arm);
          ball(bodyMat, arm, [0.14, 0.35, 0], [0.23, 0.45, 0.25]).rotation.z =
            -0.4;
          if (tutor.id === "bud") {
            ball(bodyMat, root, [-0.35, 1.11, 0], [0.18, 0.5, 0.2]).rotation.z =
              0.2;
            ball(bodyMat, root, [0.35, 1.15, 0], [0.18, 0.5, 0.2]).rotation.z =
              -0.25;
          }
          if (tutor.id === "blaze") {
            mesh(
              new T.ConeGeometry(0.23, 0.58, 32),
              gold,
              root,
              [-0.48, 1.05, 0],
            ).rotation.z = 0.25;
            mesh(
              new T.ConeGeometry(0.23, 0.58, 32),
              gold,
              root,
              [0.48, 1.05, 0],
            ).rotation.z = -0.25;
          }
          for (const x of [-0.32, 0.32]) {
            ball(white, root, [x, 0.36, 0.618], [0.23, 0.3, 0.11]);
            ball(ink, root, [x + 0.035, 0.33, 0.728], [0.105, 0.16, 0.045]);
            ball(white, root, [x + 0.07, 0.4, 0.765], [0.032, 0.045, 0.017]);
          }
          const mouth = mesh(
            new T.TorusGeometry(0.17, 0.025, 12, 36, Math.PI),
            ink,
            root,
            [0, -0.12, 0.71],
          );
          mouth.rotation.z = Math.PI;
          for (const x of [-0.64, 0.64])
            ball(
              material("#f09bbb"),
              root,
              [x, -0.02, 0.54],
              [0.13, 0.07, 0.025],
            );
          if (tutor.id === "blaze")
            for (const x of [-0.32, 0.32]) {
              const brow = mesh(
                new T.BoxGeometry(0.4, 0.07, 0.06),
                dark,
                root,
                [x, 0.68, 0.65],
              );
              brow.rotation.z = x < 0 ? -0.3 : 0.3;
            }
          if (tutor.id === "nova") {
            const crown = new T.Group();
            crown.position.set(0, 1.03, 0);
            crown.rotation.z = -0.15;
            root.add(crown);
            mesh(new T.CylinderGeometry(0.48, 0.4, 0.16, 40), gold, crown);
            for (const x of [-0.35, 0, 0.35])
              mesh(
                new T.ConeGeometry(0.13, x === 0 ? 0.52 : 0.36, 24),
                gold,
                crown,
                [x, 0.23, 0],
              );
            ball(
              material("#def9f0"),
              crown,
              [0, 0.07, 0.46],
              [0.065, 0.065, 0.03],
            );
          }
          if (tutor.id === "pixel") {
            const hat = material("#6d82b8");
            mesh(
              new T.SphereGeometry(
                0.65,
                32,
                20,
                0,
                Math.PI * 2,
                0,
                Math.PI / 2,
              ),
              hat,
              root,
              [0, 0.87, 0],
              [1, 0.5, 1],
            );
            mesh(
              new T.CylinderGeometry(0.65, 0.65, 0.08, 40),
              hat,
              root,
              [0.23, 0.9, 0.24],
              [1, 1, 1],
            );
            for (const x of [-0.32, 0.32])
              mesh(
                new T.TorusGeometry(0.29, 0.035, 12, 40),
                material("#5b6087"),
                root,
                [x, 0.36, 0.77],
              );
            mesh(
              new T.BoxGeometry(0.12, 0.04, 0.05),
              dark,
              root,
              [0, 0.39, 0.78],
            );
          }
          const pedestal = mesh(
            new T.CylinderGeometry(1.35, 1.45, 0.19, 64),
            material("#d4c4f3", 0.25, 0.15),
            scene,
            [0, -1.28, 0],
          );
          pedestal.receiveShadow = true;
          mesh(
            new T.CylinderGeometry(1.4, 1.4, 0.07, 64),
            material("#faf4ff", 0.2),
            scene,
            [0, -1.16, 0],
          );
          const floor = mesh(
            new T.CircleGeometry(2.8, 64),
            new T.ShadowMaterial({ opacity: 0.18 }),
            scene,
            [0, -1.4, 0],
          );
          floor.rotation.x = -Math.PI / 2;
          const extras = [];
          [
            [-1.6, 0.8, -0.2],
            [1.5, 1.2, -0.3],
            [-1.35, -0.55, 0.4],
          ].forEach((pos, i) => {
            const star = mesh(
              new T.OctahedronGeometry(0.11 + i * 0.025),
              i === 1 ? gold : material(tutor.accent, 0.25, 0.3),
              scene,
              pos,
            );
            extras.push(star);
          });
          const ring = mesh(
            new T.TorusGeometry(1.55, 0.009, 8, 100),
            material("#e6d9ff", 0.3, 0.4),
            scene,
            [0, 0.3, -0.6],
          );
          ring.rotation.x = 0.55;
          ring.rotation.y = 0.15;
          const resize = () => {
            if (!mount.clientWidth || !mount.clientHeight) return;
            renderer.setSize(mount.clientWidth, mount.clientHeight);
            camera.aspect = mount.clientWidth / mount.clientHeight;
            camera.updateProjectionMatrix();
          };
          observer = new ResizeObserver(resize);
          observer.observe(mount);
          resize();
          visibilityObserver = new IntersectionObserver((entries) => {
            visible = entries[0].isIntersecting;
          });
          visibilityObserver.observe(mount);
          const reduced = window.matchMedia(
            "(prefers-reduced-motion: reduce)",
          ).matches;
          const start = performance.now();
          let turn = 0,
            lastDraw = 0;
          const draw = (now) => {
            if (disposed) return;
            frame = requestAnimationFrame(draw);
            if (document.hidden || !visible || now - lastDraw < 33) return;
            lastDraw = now;
            const t = (now - start) / 1000;
            if (!reduced) {
              root.position.y = Math.sin(t * 1.6) * 0.065;
              root.rotation.y +=
                (pointer.x * 0.34 + turn - root.rotation.y) * 0.05;
              root.rotation.x += (-pointer.y * 0.08 - root.rotation.x) * 0.05;
              arm.rotation.z = Math.sin(t * 2) * 0.12 - 0.1;
              extras.forEach((s, i) => {
                s.rotation.y = t * 0.45;
                s.rotation.z = t * 0.35;
                s.position.y += [1, -1, 1][i] * Math.sin(t * 1.2 + i) * 0.0008;
              });
              if (live.current.spin > 0) {
                turn += 0.13;
                live.current.spin -= 0.13;
                if (live.current.spin <= 0) turn = 0;
              }
            }
            mouth.scale.y =
              live.current.speaking && !reduced
                ? 1 + Math.sin(t * 17) * 0.55
                : 1;
            renderer.render(scene, camera);
          };
          renderer.render(scene, camera);
          setReady(true);
          frame = requestAnimationFrame(draw);
        } catch {
          renderer?.dispose();
          renderer?.domElement.remove();
          setFallback(true);
        }
      })
      .catch(() => {
        if (!disposed) setFallback(true);
      });
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      visibilityObserver?.disconnect();
      mount.removeEventListener("pointermove", move);
      mount.removeEventListener("pointerleave", leave);
      scene?.traverse((obj) => {
        obj.geometry?.dispose();
        if (obj.material) {
          (Array.isArray(obj.material) ? obj.material : [obj.material]).forEach(
            (m) => m.dispose(),
          );
        }
      });
      renderer?.dispose();
      renderer?.forceContextLoss();
      renderer?.domElement.remove();
    };
  }, [tutor.id]);
  return (
    <div
      className={`tutor-scene ${ready ? "scene-ready" : ""} ${fallback ? "scene-fallback" : ""}`}
      role="button"
      tabIndex={0}
      aria-label={`Interact with ${tutor.name}'s 3D character`}
      title="Move to look around · tap for a spin"
      onClick={() => {
        live.current.spin = Math.PI * 2;
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          live.current.spin = Math.PI * 2;
        }
      }}
    >
      <div className="webgl-host" ref={host} />
      {!ready && <TutorAvatar tutor={tutor} speaking={speaking} />}
      <span className="scene-hint">
        {fallback ? "CHARACTER PORTRAIT" : "MOVE TO EXPLORE · TAP TO SPIN"}
      </span>
    </div>
  );
}
