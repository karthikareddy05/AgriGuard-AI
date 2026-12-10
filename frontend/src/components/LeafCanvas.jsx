import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export default function LeafCanvas() {
  const containerRef = useRef(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    let frameId;
    let disposed = false;
    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    camera.position.set(0, 0, 5);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 1.8;
    controls.enableZoom = true;
    controls.enablePan = false;
    controls.minDistance = 2;
    controls.maxDistance = 10;

    scene.add(new THREE.AmbientLight(0xffffff, 1.2));
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.0);
    keyLight.position.set(5, 10, 7);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0xb6ff2a, 1.0);
    fillLight.position.set(-5, -5, -5);
    scene.add(fillLight);

    const loader = new GLTFLoader();
    loader.load('/assets/models/new-leaf/scene.gltf', (gltf) => {
      if (disposed) return;
      const model = gltf.scene;
      const bounds = new THREE.Box3().setFromObject(model);
      const center = bounds.getCenter(new THREE.Vector3());
      const size = bounds.getSize(new THREE.Vector3());
      model.position.set(-center.x, -center.y, -center.z);
      const pivot = new THREE.Group();
      pivot.add(model);
      const maxDimension = Math.max(size.x, size.y, size.z);
      if (maxDimension > 0) pivot.scale.setScalar(2.9 / maxDimension);
      scene.add(pivot);
      controls.target.set(0, 0, 0);
      controls.update();
      setIsLoaded(true);
    }, undefined, (loadError) => {
      console.error('Unable to load the 3D leaf model:', loadError);
      if (!disposed) setError('Could not load the 3D leaf model. Check the assets folder.');
    });

    const animate = () => {
      if (disposed) return;
      frameId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const resizeObserver = new ResizeObserver(() => {
      if (disposed) return;
      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      controls.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) container.removeChild(renderer.domElement);
      scene.traverse((object) => {
        if (object.geometry) object.geometry.dispose();
        if (object.material) {
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => {
            Object.values(material).forEach((value) => {
              if (value && value.isTexture) value.dispose();
            });
            material.dispose();
          });
        }
      });
    };
  }, []);

  return (
    <div className="leaf-canvas-shell">
      {!isLoaded && !error && <div className="leaf-loading"><span className="loading-ring" />Loading 3D leaf model...</div>}
      {error && <div className="leaf-error">{error}</div>}
      <div ref={containerRef} className="leaf-canvas" aria-label="Interactive 3D leaf model. Drag to rotate and scroll to zoom." />
      <div className="leaf-model-caption"><span /> INTERACTIVE 3D PLANT MODEL</div>
    </div>
  );
}
