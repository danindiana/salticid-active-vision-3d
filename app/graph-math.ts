export type Camera = {
  yaw: number;
  pitch: number;
  distance: number;
  target: [number, number, number];
};

export type ProjectedPoint = {
  x: number;
  y: number;
  visible: boolean;
};

export type CameraBasis = {
  eye: [number, number, number];
  f: [number, number, number];
  r: [number, number, number];
  u: [number, number, number];
  t: number;
  aspect: number;
};

export function hexToRgb(s: string): [number, number, number] {
  const match = /^#([0-9a-f]{6})$/i.exec(s.trim());
  if (!match) {
    return [1, 1, 1];
  }
  const hex = match[1];
  return [
    parseInt(hex.slice(0, 2), 16) / 255,
    parseInt(hex.slice(2, 4), 16) / 255,
    parseInt(hex.slice(4, 6), 16) / 255,
  ];
}

export function norm3(v: [number, number, number]): [number, number, number] {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

export function cross3(
  a: [number, number, number],
  b: [number, number, number],
): [number, number, number] {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

export function dot3(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

// Only x/y are scaled: z encodes the anatomy(0)/behavior(2.6)/model(5.2) planes and must stay fixed.
export function layoutPos(
  p: [number, number, number],
  spacing: number,
): [number, number, number] {
  return [p[0] * spacing, p[1] * spacing, p[2]];
}

export function cameraBasis(c: Camera, aspect: number): CameraBasis {
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
  const eye: [number, number, number] = [
    c.target[0] + c.distance * Math.cos(c.pitch) * Math.sin(c.yaw),
    c.target[1] + c.distance * Math.sin(c.pitch),
    c.target[2] + c.distance * Math.cos(c.pitch) * Math.cos(c.yaw),
  ];
  const f = norm3([
    c.target[0] - eye[0],
    c.target[1] - eye[1],
    c.target[2] - eye[2],
  ]);
  const r = norm3(cross3(f, [0, 1, 0]));
  const u = cross3(r, f);
  const t = Math.tan(Math.PI / 7);
  return { eye, f, r, u, t, aspect: safeAspect };
}

export function projectPoint(
  p: [number, number, number],
  c: Camera,
  w: number,
  h: number,
): ProjectedPoint {
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
    return { x: 0, y: 0, visible: false };
  }
  const b = cameraBasis(c, w / h);
  const v: [number, number, number] = [
    p[0] - b.eye[0],
    p[1] - b.eye[1],
    p[2] - b.eye[2],
  ];
  const z = dot3(v, b.f);
  if (z <= 0.1) {
    return { x: 0, y: 0, visible: false };
  }
  return {
    x: w / 2 + (dot3(v, b.r) / (z * b.t * b.aspect)) * (w / 2),
    y: h / 2 - (dot3(v, b.u) / (z * b.t)) * (h / 2),
    visible: true,
  };
}

export function buildViewProjectionMatrix(
  cam: Camera,
  aspect: number,
): Float32Array {
  const b = cameraBasis(cam, aspect);
  const near = 0.1;
  const far = 100;
  const f = 1 / Math.tan(Math.PI / 7);
  const P = [
    f / b.aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) / (near - far), -1,
    0, 0, (2 * far * near) / (near - far), 0,
  ];
  const V = [
    b.r[0], b.u[0], -b.f[0], 0,
    b.r[1], b.u[1], -b.f[1], 0,
    b.r[2], b.u[2], -b.f[2], 0,
    -dot3(b.r, b.eye), -dot3(b.u, b.eye), dot3(b.f, b.eye), 1,
  ];
  const out = new Float32Array(16);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      out[col * 4 + row] =
        P[row] * V[col * 4] +
        P[4 + row] * V[col * 4 + 1] +
        P[8 + row] * V[col * 4 + 2] +
        P[12 + row] * V[col * 4 + 3];
    }
  }
  return out;
}

export type MinimalEdge = {
  source: string;
  target: string;
  kind?: string;
  evidence?: string;
  recurrent?: boolean;
  label?: string;
};

export function getNodeConnections<E extends MinimalEdge>(
  nodeId: string,
  allEdges: readonly E[],
): { incoming: E[]; outgoing: E[] } {
  const incoming: E[] = [];
  const outgoing: E[] = [];
  for (const edge of allEdges) {
    if (edge.target === nodeId) incoming.push(edge);
    if (edge.source === nodeId) outgoing.push(edge);
  }
  return { incoming, outgoing };
}

export function findCausalPath<E extends MinimalEdge>(
  sourceId: string,
  targetId: string,
  allEdges: readonly E[],
): string[] | null {
  if (!sourceId || !targetId) return null;
  if (sourceId === targetId) return [sourceId];

  const adj = new Map<string, string[]>();
  for (const e of allEdges) {
    const list = adj.get(e.source);
    if (list) list.push(e.target);
    else adj.set(e.source, [e.target]);
  }

  const visited = new Set<string>([sourceId]);
  const parent = new Map<string, string>();
  const queue: string[] = [sourceId];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const nxt of adj.get(cur) ?? []) {
      if (visited.has(nxt)) continue;
      visited.add(nxt);
      parent.set(nxt, cur);
      if (nxt === targetId) {
        const path: string[] = [targetId];
        let step: string | undefined = targetId;
        while (step && step !== sourceId) {
          step = parent.get(step);
          if (step) path.push(step);
        }
        return path.reverse();
      }
      queue.push(nxt);
    }
  }
  return null;
}
