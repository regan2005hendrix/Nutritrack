// Interactive 3D Nutrition Sculpture & 3D Card Tilt utilities for NutriTrac
(function () {
  const prefersReducedMotion = () =>
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function isDarkTheme() {
    return document.documentElement.getAttribute("data-theme") === "dark";
  }

  function supportsWebGL() {
    try {
      const canvas = document.createElement("canvas");
      return Boolean(
        window.WebGLRenderingContext &&
          (canvas.getContext("webgl") || canvas.getContext("experimental-webgl"))
      );
    } catch (_) {
      return false;
    }
  }

  function renderCssFallback(container) {
    container.innerHTML = `
      <div class="hero-3d-fallback" aria-hidden="true">
        <div class="orb-ring orb-ring-1"></div>
        <div class="orb-ring orb-ring-2"></div>
        <div class="orb-ring orb-ring-3"></div>
        <div class="orb-core"></div>
      </div>`;
  }

  window.ntInitHero3D = async function (containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    if (prefersReducedMotion() || !supportsWebGL()) {
      renderCssFallback(container);
      return;
    }

    let THREE;
    try {
      THREE = await import("https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js");
    } catch (_) {
      renderCssFallback(container);
      return;
    }

    const width = Math.max(container.clientWidth || 320, 260);
    const height = Math.max(container.clientHeight || 260, 240);

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
    } catch (_) {
      renderCssFallback(container);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.15, 5.4);

    const ambient = new THREE.AmbientLight(0xffffff, 0.9);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffe9dc, 2.0);
    keyLight.position.set(4, 5, 5);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0x54ba7d, 1.8, 18);
    rimLight.position.set(-4, -2.5, 3);
    scene.add(rimLight);

    const root = new THREE.Group();
    scene.add(root);

    // Core nutrition polyhedron
    const coreGeo = new THREE.IcosahedronGeometry(0.95, 2);
    const coreMat = new THREE.MeshStandardMaterial({
      color: isDarkTheme() ? 0xe6764e : 0xc4461f,
      roughness: 0.25,
      metalness: 0.35,
      emissive: isDarkTheme() ? 0x3b180c : 0x260c04,
      emissiveIntensity: 0.6
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    root.add(coreMesh);

    // Subtle wireframe shell around core
    const wireGeo = new THREE.IcosahedronGeometry(1.08, 1);
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0xf4f0e8,
      wireframe: true,
      transparent: true,
      opacity: 0.24
    });
    const wireMesh = new THREE.Mesh(wireGeo, wireMat);
    root.add(wireMesh);

    // Three orbital macro rings (Protein, Carbs, Fat)
    function makeRing(radius, tube, color, rx, ry) {
      const geo = new THREE.TorusGeometry(radius, tube, 20, 96);
      const mat = new THREE.MeshStandardMaterial({
        color,
        roughness: 0.28,
        metalness: 0.45
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.set(rx, ry, 0);
      root.add(mesh);
      return mesh;
    }

    const ringProtein = makeRing(1.55, 0.055, 0x6aaae8, 1.15, 0.35);
    const ringCarbs = makeRing(1.88, 0.05, 0xe5aa3e, -0.85, 0.65);
    const ringFat = makeRing(2.18, 0.045, 0x54ba7d, 0.4, -0.95);

    // Floating micronutrient / hydration spheres
    const dots = new THREE.Group();
    const dotGeo = new THREE.SphereGeometry(0.06, 12, 12);
    const dotPalette = [0x6aaae8, 0xe5aa3e, 0xe6764e, 0x54ba7d, 0xf4f0e8];
    const dotMeta = [];
    for (let i = 0; i < 20; i++) {
      const m = new THREE.Mesh(
        dotGeo,
        new THREE.MeshStandardMaterial({
          color: dotPalette[i % dotPalette.length],
          roughness: 0.3,
          metalness: 0.2
        })
      );
      const angle = (i / 20) * Math.PI * 2;
      const dist = 1.65 + (i % 4) * 0.28;
      const y = ((i % 5) - 2) * 0.36;
      m.position.set(Math.cos(angle) * dist, y, Math.sin(angle) * dist);
      dots.add(m);
      dotMeta.push({ mesh: m, baseY: y, phase: i * 0.7 });
    }
    root.add(dots);

    let targetX = 0;
    let targetY = 0;
    let pointerActive = false;

    const onPointerMove = (e) => {
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      targetY = ((e.clientX - rect.left) / rect.width - 0.5) * 0.9;
      targetX = ((e.clientY - rect.top) / rect.height - 0.5) * 0.6;
      pointerActive = true;
    };

    const onPointerLeave = () => {
      pointerActive = false;
    };

    container.addEventListener("pointermove", onPointerMove);
    container.addEventListener("pointerleave", onPointerLeave);

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    const themeObserver = new MutationObserver(() => {
      coreMat.color.setHex(isDarkTheme() ? 0xe6764e : 0xc4461f);
      coreMat.emissive.setHex(isDarkTheme() ? 0x3b180c : 0x260c04);
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    const clock = new THREE.Clock();
    let rafId = 0;

    function animate() {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      const scrollRatio = Math.min(1, (window.scrollY || 0) / 600);

      coreMesh.rotation.y = t * 0.35;
      coreMesh.rotation.x = Math.sin(t * 0.4) * 0.15;
      wireMesh.rotation.y = -t * 0.22;
      wireMesh.rotation.z = t * 0.15;

      ringProtein.rotation.z = t * 0.45;
      ringCarbs.rotation.z = -t * 0.32;
      ringFat.rotation.z = t * 0.25;
      dots.rotation.y = t * 0.18;

      for (const d of dotMeta) {
        d.mesh.position.y = d.baseY + Math.sin(t * 1.4 + d.phase) * 0.11;
      }

      const desiredRx = (pointerActive ? targetX : Math.sin(t * 0.5) * 0.12) + scrollRatio * 0.35;
      const desiredRy = (pointerActive ? targetY : Math.cos(t * 0.4) * 0.18) + scrollRatio * 0.7;
      root.rotation.x += (desiredRx - root.rotation.x) * 0.06;
      root.rotation.y += (desiredRy - root.rotation.y) * 0.06;

      renderer.render(scene, camera);
    }

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      themeObserver.disconnect();
      container.removeEventListener("pointermove", onPointerMove);
      container.removeEventListener("pointerleave", onPointerLeave);
      renderer.dispose();
    };
  };

  window.ntInitTiltCards = function (selector) {
    if (prefersReducedMotion()) return;
    const cards = document.querySelectorAll(selector || ".tilt-3d");
    cards.forEach((card) => {
      if (card.dataset.tiltBound === "1") return;
      card.dataset.tiltBound = "1";
      card.addEventListener("pointermove", (e) => {
        const rect = card.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        const rx = (0.5 - py) * 7;
        const ry = (px - 0.5) * 9;
        card.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
        card.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
        card.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-2px)`;
      });
      card.addEventListener("pointerleave", () => {
        card.style.transform = "";
      });
    });
  };

  window.ntInitScrollReveals = function (selector) {
    const els = document.querySelectorAll(selector || ".reveal");
    if (!els.length) return;
    if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("in-view"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in-view");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -32px 0px" }
    );
    els.forEach((el) => io.observe(el));
  };
})();
