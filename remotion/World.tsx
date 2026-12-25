/** One continuous set and one object: the year. Scenes never cut until the real app takes over. */
import { useLayoutEffect, useMemo, useRef } from 'react';
import { random } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import {
  AdditiveBlending,
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  PMREMGenerator,
  PlaneGeometry,
  Quaternion,
  Scene,
  Vector3,
} from 'three';
import type { DirectionalLight, InstancedMesh, PerspectiveCamera } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import app from './app.json';
import { FOV, poseAt } from './camera';
import { DAYS, LEAVE, dayIndex, month } from './data';
import { FOG, backdrop, digits, monthName, ring, slot } from './textures';
import { BEATS, DROPS, ramp, useT } from './timing';
import { CENTRE, FIELD, TILE, tileAt, toWorld } from './year';
import { C } from './theme';

const FLOOR = -0.2;
const N = DAYS.length;
const tileGeo = new RoundedBoxGeometry(TILE.w, TILE.h, TILE.d, 3, 0.1);
const flat = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

/** Softboxes only, baked once for reflections. */
const Studio = () => {
  const { gl, scene } = useThree();
  useMemo(() => {
    const room = new Scene();
    room.background = new Color('#0c0d10');
    const box = new BoxGeometry();
    const panel = (color: string, power: number, p: [number, number, number], s: [number, number, number]) => {
      const m = new Mesh(box, new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power) }));
      m.position.set(...p);
      m.scale.set(...s);
      room.add(m);
    };
    panel('#fff4e2', 9, [-4, 7, 4], [6, 0.2, 3]);
    panel('#f3f5f8', 5, [8, 3, 3], [0.2, 5, 3]);
    panel('#cdd3dc', 6, [-3, 3, -9], [7, 0.7, 0.2]);
    panel('#ffffff', 3, [0, 1.5, 10], [9, 0.35, 0.2]);
    const pmrem = new PMREMGenerator(gl);
    scene.environment = pmrem.fromScene(room, 0.03).texture;
    scene.environmentIntensity = 0.5;
    pmrem.dispose();
  }, [gl, scene]);
  return null;
};

const Rig = () => {
  const t = useT();
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const key = useRef<DirectionalLight>(null);
  const { target, position, rotation, distance } = poseAt(t);
  const standing = Math.max(ramp(t, BEATS.wow - 1.6, BEATS.wow) * (1 - ramp(t, BEATS.flatten, BEATS.flatten + 1.4)), ramp(t, BEATS.mark + 0.5, BEATS.lockup));
  const reach = Math.min(44, Math.max(13, distance * 0.62));
  useLayoutEffect(() => {
    camera.position.copy(position);
    camera.rotation.copy(rotation);
    camera.updateMatrixWorld();
    const light = key.current!;
    light.target.position.copy(target);
    light.target.updateMatrixWorld();
    const s = light.shadow.camera;
    [s.left, s.right, s.top, s.bottom] = [-reach, reach, reach, -reach];
    s.updateProjectionMatrix();
  });
  return (
    <>
      <fog attach="fog" args={[FOG, distance + 14, distance + 150]} />
      <mesh position={position}>
        <sphereGeometry args={[190, 24, 48]} />
        <meshBasicMaterial map={backdrop()} side={BackSide} fog={false} depthWrite={false} toneMapped={false} />
      </mesh>
      <hemisphereLight args={['#d5d9e0', '#0c0d10', 0.9]} />
      <directionalLight
        ref={key}
        color="#fff1dd"
        intensity={2.6}
        position={[target.x - 22, target.y + 40, target.z + 22]}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-near={1}
        shadow-camera-far={130}
        shadow-bias={-0.0005}
        shadow-normalBias={0.04}
        shadow-radius={4}
      />
      <directionalLight color="#dfe5ee" intensity={0.5} position={[target.x + 30, target.y + 30, target.z - 40]} />
      {/* Lights the faces when the tiles stand up. */}
      <directionalLight color="#ffffff" intensity={2.2 * standing} position={[target.x + 10, target.y + 16, target.z + 60]} />
    </>
  );
};

const m = new Matrix4();
const corner = new Vector3();
/** Digits as one mesh: four corners per tile, moved with the tile. */
const labels = () => {
  const g = new BufferGeometry();
  const uv = new Float32Array(N * 8);
  const index: number[] = [];
  DAYS.forEach((d, i) => {
    const n = +d.date.slice(8);
    const [u, v] = [(n % 8) / 8, 1 - Math.floor(n / 8) / 4];
    uv.set([u, v - 0.25, u + 0.125, v - 0.25, u + 0.125, v, u, v], i * 8);
    index.push(...[0, 1, 2, 0, 2, 3].map((k) => i * 4 + k));
  });
  g.setAttribute('position', new BufferAttribute(new Float32Array(N * 12), 3).setUsage(DynamicDrawUsage));
  g.setAttribute('color', new BufferAttribute(new Float32Array(N * 12), 3).setUsage(DynamicDrawUsage));
  g.setAttribute('uv', new BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
};

const Tiles = ({ mirrored = false }: { mirrored?: boolean }) => {
  const t = useT();
  const ref = useRef<InstancedMesh>(null);
  const digitsGeo = useMemo(labels, []);
  useLayoutEffect(() => {
    const pos = digitsGeo.getAttribute('position') as BufferAttribute;
    const col = digitsGeo.getAttribute('color') as BufferAttribute;
    for (let i = 0; i < N; i++) {
      const tile = tileAt(i, t);
      m.compose(tile.p, tile.q, tile.s);
      ref.current!.setMatrixAt(i, m);
      ref.current!.setColorAt(i, tile.color);
      // 150px digits on a 256px cell; the app sets 16px digits on a 30px grid.
      const half = (0.91 * tile.text) / 2;
      [[-half, -half], [half, -half], [half, half], [-half, half]].forEach(([x, y], k) => {
        corner.set(x, y + 0.05, TILE.d / 2 + 0.012).applyMatrix4(m);
        pos.setXYZ(i * 4 + k, corner.x, corner.y, corner.z);
        col.setXYZ(i * 4 + k, tile.ink.r, tile.ink.g, tile.ink.b);
      });
    }
    ref.current!.instanceMatrix.needsUpdate = true;
    ref.current!.instanceColor!.needsUpdate = true;
    pos.needsUpdate = true;
    col.needsUpdate = true;
  });
  return (
    <>
      <instancedMesh ref={ref} args={[tileGeo, undefined, N]} castShadow={!mirrored} receiveShadow={!mirrored} frustumCulled={false}>
        <meshStandardMaterial roughness={0.42} metalness={0.05} />
      </instancedMesh>
      <mesh geometry={digitsGeo} frustumCulled={false}>
        <meshBasicMaterial map={digits()} vertexColors transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </>
  );
};

const FIRSTS = Array.from({ length: 12 }, (_, k) => dayIndex(`2027-${String(k + 1).padStart(2, '0')}-01`));
const Months = () => {
  const t = useT();
  const shown = ramp(t, BEATS.reveal, BEATS.green + 0.6) * (1 - ramp(t, BEATS.wow - 2.4, BEATS.wow - 1.9));
  if (shown === 0) return null;
  return FIRSTS.map((i) => {
    // The month's own Sunday column: step back from the 1st by its weekday.
    const [x, y] = app.cells[i];
    const p = toWorld(x - DAYS[i].weekday * 30.86 - 13, y - 44);
    return (
      <mesh key={i} geometry={flat} position={[p.x + 2.56, 0.02, p.z]} scale={[5.12, 1, 0.8]}>
        <meshBasicMaterial map={monthName(month(DAYS[i].date))} transparent opacity={shown} depthWrite={false} toneMapped={false} />
      </mesh>
    );
  });
};

const Impacts = () => {
  const t = useT();
  return DROPS.map((drop, b) => {
    const p = FIELD[LEAVE[b]];
    const open = ramp(t, (b === 0 ? BEATS.gap : drop - 1.05) + 0.1, (b === 0 ? BEATS.gap : drop - 1.05) + 0.4);
    const age = t - drop;
    return (
      <group key={b} position={[p.x, 0, p.z]}>
        {age < 0 && open > 0 ? (
          <mesh geometry={flat} position={[0, 0.2, 0]} scale={[1.02, 1, 1.02]}>
            <meshBasicMaterial map={slot()} transparent opacity={open * (0.75 + 0.25 * Math.sin(t * 9))} depthWrite={false} toneMapped={false} />
          </mesh>
        ) : null}
        {age > 0 && age < 0.9 ? (
          <mesh geometry={flat} position={[0, 0.5, 0]} scale={2 + 22 * (1 - Math.exp(-age * 3.4))}>
            <meshBasicMaterial map={ring()} color={C.amber} transparent opacity={0.8 * (1 - age / 0.9) ** 2} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
          </mesh>
        ) : null}
      </group>
    );
  });
};

const CHIP_GEO = new BoxGeometry(1, 1, 1);
const PER_DROP = 26;
const BURST = 220;
const CHIPS = DROPS.length * PER_DROP + BURST;
const chipColors = [C.amber, C.emerald, '#f1f3f6'].map((h) => new Color(h));
/** Small pieces thrown out by each landing, and by the number when it locks. */
const Chips = () => {
  const t = useT();
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const q = new Quaternion();
    const axis = new Vector3();
    const p = new Vector3();
    for (let i = 0; i < CHIPS; i++) {
      const r = (k: string) => random(`chip${k}${i}`);
      const drop = i < DROPS.length * PER_DROP ? Math.floor(i / PER_DROP) : -1;
      const age = t - (drop >= 0 ? DROPS[drop] : BEATS.wow);
      const life = drop >= 0 ? 0.7 + r('l') * 0.5 : 1.6 + r('l') * 1.6;
      let size = 0;
      if (age > 0 && age < life) {
        size = (drop >= 0 ? 0.1 + r('s') * 0.1 : 0.2 + r('s') * 0.35) * (1 - (age / life) ** 3);
        const a = r('a') * Math.PI * 2;
        if (drop >= 0) {
          const v = 2.5 + r('v') * 4.5;
          p.copy(FIELD[LEAVE[drop]]).add(corner.set(Math.cos(a) * v * age, 0.4 + (5 + r('u') * 5) * age - 11 * age * age, Math.sin(a) * v * age));
          p.y = Math.max(p.y, 0.3);
        } else {
          const v = (14 + r('v') * 34) * (1 - Math.exp(-age * 2)) * 0.6;
          p.set(CENTRE.x + (r('x') - 0.5) * 26 + Math.cos(a) * v, 17 + (r('y') - 0.5) * 18 + Math.sin(a) * v - 5 * age * age, -2 + r('z') * 26 * age);
        }
        q.setFromAxisAngle(axis.set(r('i') - 0.5, r('j') - 0.5, r('k') - 0.5).normalize(), age * (5 + r('w') * 9));
      }
      m.compose(p, q, corner.setScalar(Math.max(size, 0.0001)));
      ref.current!.setMatrixAt(i, m);
      ref.current!.setColorAt(i, chipColors[drop >= 0 ? 0 : i % 3]);
    }
    ref.current!.instanceMatrix.needsUpdate = true;
    ref.current!.instanceColor!.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[CHIP_GEO, undefined, CHIPS]} frustumCulled={false}>
      <meshLambertMaterial />
    </instancedMesh>
  );
};

const Stage = () => {
  const t = useT();
  // The floor only shows a reflection while something stands on it.
  const standing = (t > BEATS.wow - 2 && t < BEATS.app - 0.3) || t > BEATS.mark;
  return (
    <>
      {standing ? (
        <group scale={[1, -1, 1]} position={[0, FLOOR * 2, 0]}>
          <Tiles mirrored />
        </group>
      ) : null}
      <mesh geometry={flat} position={[0, FLOOR, 0]} scale={[800, 1, 800]} receiveShadow>
        <meshPhongMaterial color="#14171d" specular="#0c0e12" shininess={12} transparent opacity={0.84} />
      </mesh>
      <Months />
      <Tiles />
      <Impacts />
      <Chips />
    </>
  );
};

export const World = ({ width, height }: { width: number; height: number }) => {
  const t = useT();
  // The app's own screens cover the frame here.
  if (t > BEATS.app + 0.6 && t < BEATS.mark - 0.1) return null;
  return (
    <ThreeCanvas
      width={width}
      height={height}
      camera={{ fov: FOV, near: 0.5, far: 400 }}
      shadows={{ type: PCFShadowMap }}
      gl={{ antialias: true, toneMapping: NeutralToneMapping }}
    >
      <Studio />
      <Rig />
      <Stage />
    </ThreeCanvas>
  );
};
