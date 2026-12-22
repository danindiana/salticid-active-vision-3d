"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  citations,
  edges,
  graphExport,
  nodes,
  type Evidence,
  type GraphNode,
  type Plane,
} from "./graph-data";
import {
  buildViewProjectionMatrix,
  getNodeConnections,
  hexToRgb,
  layoutPos,
  projectPoint,
  type Camera,
} from "./graph-math";

type Projected = { node: GraphNode; x: number; y: number; visible: boolean };
type RenderSettings = {
  nodeScale: number;
  spacing: number;
  edgeOpacity: number;
  crisp: number;
};

const DEFAULT_CAMERA: Camera = {
  yaw: -0.55,
  pitch: 0.32,
  distance: 18,
  target: [0, 0, 2.4],
};

const DEFAULT_RENDER: RenderSettings = {
  nodeScale: 1,
  spacing: 1,
  edgeOpacity: 0.72,
  crisp: 0.46,
};

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  src: string,
): WebGLShader {
  const s = gl.createShader(type);
  if (!s) {
    throw new Error("Failed to allocate WebGL shader");
  }
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(s) || "shader compile error";
    gl.deleteShader(s);
    throw new Error(info);
  }
  return s;
}

function linkProgram(
  gl: WebGL2RenderingContext,
  vsSrc: string,
  fsSrc: string,
): WebGLProgram {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  let fs: WebGLShader;
  try {
    fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  } catch (err) {
    gl.deleteShader(vs);
    throw err;
  }

  const prog = gl.createProgram();
  if (!prog) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    throw new Error("Failed to allocate WebGL program");
  }

  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  // Shaders can be deleted immediately after linking; WebGL keeps them alive until program deletion.
  gl.deleteShader(vs);
  gl.deleteShader(fs);

  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(prog) || "program link error";
    gl.deleteProgram(prog);
    throw new Error(info);
  }
  return prog;
}

export default function SalticidGraph() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const camera = useRef<Camera>({ ...DEFAULT_CAMERA, target: [...DEFAULT_CAMERA.target] });
  const drag = useRef<{ x: number; y: number; active: boolean; moved: number }>({
    x: 0,
    y: 0,
    active: false,
    moved: 0,
  });

  const [planes, setPlanes] = useState<Record<Plane, boolean>>({
    anatomy: true,
    behavior: true,
    model: true,
  });
  const [evidence, setEvidence] = useState<Record<Evidence, boolean>>({
    observed: true,
    inferred: true,
    synthesis: true,
  });
  const [selected, setSelected] = useState<GraphNode | null>(
    nodes.find((n) => n.id === "attention") || null,
  );
  const [hover, setHover] = useState<GraphNode | null>(null);
  const [mouse, setMouse] = useState({ x: 0, y: 0 });
  const [animate, setAnimate] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [nodeScale, setNodeScale] = useState(DEFAULT_RENDER.nodeScale);
  const [spacing, setSpacing] = useState(DEFAULT_RENDER.spacing);
  const [edgeOpacity, setEdgeOpacity] = useState(DEFAULT_RENDER.edgeOpacity);
  const [crisp, setCrisp] = useState(DEFAULT_RENDER.crisp);

  const selectedIdRef = useRef<string | null>(selected?.id ?? null);
  useEffect(() => {
    selectedIdRef.current = selected?.id ?? null;
  }, [selected]);

  const planesRef = useRef(planes);
  useEffect(() => {
    planesRef.current = planes;
  }, [planes]);

  const settings = useRef<RenderSettings>(DEFAULT_RENDER);
  useEffect(() => {
    settings.current = { nodeScale, spacing, edgeOpacity, crisp };
  }, [nodeScale, spacing, edgeOpacity, crisp]);

  // Keyboard shortcuts: R reset, Space toggle pulse, Esc clear selection, 1/2/3 planes
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) {
        return;
      }
      const k = e.key.toLowerCase();
      if (k === "r") {
        camera.current = { ...DEFAULT_CAMERA, target: [...DEFAULT_CAMERA.target] };
      } else if (k === " ") {
        e.preventDefault();
        setAnimate((v) => !v);
      } else if (k === "escape") {
        setSelected(null);
      } else if (k === "1") {
        setPlanes((v) => ({ ...v, anatomy: !v.anatomy }));
      } else if (k === "2") {
        setPlanes((v) => ({ ...v, behavior: !v.behavior }));
      } else if (k === "3") {
        setPlanes((v) => ({ ...v, model: !v.model }));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const resetRender = () => {
    setNodeScale(DEFAULT_RENDER.nodeScale);
    setSpacing(DEFAULT_RENDER.spacing);
    setEdgeOpacity(DEFAULT_RENDER.edgeOpacity);
    setCrisp(DEFAULT_RENDER.crisp);
  };

  const activeNodes = useMemo(
    () => nodes.filter((n) => planes[n.plane] && evidence[n.evidence]),
    [planes, evidence],
  );
  const activeIds = useMemo(
    () => new Set(activeNodes.map((n) => n.id)),
    [activeNodes],
  );
  const activeEdges = useMemo(
    () =>
      edges.filter(
        (e) =>
          activeIds.has(e.source) &&
          activeIds.has(e.target) &&
          evidence[e.evidence],
      ),
    [activeIds, evidence],
  );
  const projected = useRef<Projected[]>([]);

  // Non-passive wheel listener avoids passive-event preventDefault console errors.
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      camera.current.distance = Math.max(
        7,
        Math.min(35, camera.current.distance * Math.exp(e.deltaY * 0.001)),
      );
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;

    const gl = c.getContext("webgl2", {
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
    });

    if (!gl) {
      const ctx = c.getContext("2d");
      if (!ctx) {
        queueMicrotask(() => setError("Canvas rendering is unavailable."));
        return;
      }
      let fallbackRaf = 0;
      const fallback = () => {
        const dpr = Math.min(devicePixelRatio || 1, 2);
        const w = Math.max(1, Math.floor(c.clientWidth * dpr));
        const h = Math.max(1, Math.floor(c.clientHeight * dpr));
        if (c.width !== w || c.height !== h) {
          c.width = w;
          c.height = h;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = "#070a0f";
        ctx.fillRect(0, 0, c.clientWidth, c.clientHeight);
        const { spacing: sp, nodeScale: ns, edgeOpacity: eo } = settings.current;
        const byId = new Map(activeNodes.map((n) => [n.id, n]));
        for (const e of activeEdges) {
          const a = byId.get(e.source);
          const b = byId.get(e.target);
          if (!a || !b) continue;
          const pa = projectPoint(
            layoutPos(a.position, sp),
            camera.current,
            c.clientWidth,
            c.clientHeight,
          );
          const pb = projectPoint(
            layoutPos(b.position, sp),
            camera.current,
            c.clientWidth,
            c.clientHeight,
          );
          if (!pa.visible || !pb.visible) continue;
          ctx.beginPath();
          ctx.moveTo(pa.x, pa.y);
          ctx.lineTo(pb.x, pb.y);
          ctx.strokeStyle = e.recurrent
            ? "#ff6b78"
            : e.evidence === "observed"
              ? "#49bfcf"
              : e.evidence === "inferred"
                ? "#d6a350"
                : "#9f76d7";
          ctx.globalAlpha = eo;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        for (const n of activeNodes) {
          const p = projectPoint(
            layoutPos(n.position, sp),
            camera.current,
            c.clientWidth,
            c.clientHeight,
          );
          if (!p.visible) continue;
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(3, n.size * ns * 0.36), 0, Math.PI * 2);
          ctx.fillStyle = n.color;
          ctx.shadowColor = n.color;
          ctx.shadowBlur = 10;
          ctx.fill();
          ctx.shadowBlur = 0;
        }
        projected.current = activeNodes.map((n) => ({
          node: n,
          ...projectPoint(
            layoutPos(n.position, sp),
            camera.current,
            c.clientWidth,
            c.clientHeight,
          ),
        }));
        fallbackRaf = requestAnimationFrame(fallback);
      };
      fallback();
      return () => cancelAnimationFrame(fallbackRaf);
    }

    const vs = `#version 300 es
in vec3 p;in vec3 c;in float s;uniform mat4 m;out vec3 col;out float av;
void main(){gl_Position=m*vec4(p,1.);gl_PointSize=s*(180.0/max(3.0,gl_Position.w));col=c;av=s;}`;
    const fs = `#version 300 es
precision highp float;in vec3 col;in float av;uniform float point;uniform float crispness;out vec4 outc;
void main(){float a=1.;if(point>.5){float d=length(gl_PointCoord-.5);if(d>.5)discard;float inner=mix(0.1,0.49,crispness);a=smoothstep(.5,inner,d);}else{a=av;}outc=vec4(col,a);}`;

    let prog: WebGLProgram;
    try {
      prog = linkProgram(gl, vs, fs);
    } catch (e) {
      queueMicrotask(() => setError(String(e)));
      return;
    }

    const vao = gl.createVertexArray();
    const buf = gl.createBuffer();
    if (!vao || !buf) {
      if (vao) gl.deleteVertexArray(vao);
      if (buf) gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      queueMicrotask(() => setError("Failed to initialize WebGL2 buffers."));
      return;
    }

    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    const stride = 7 * 4;
    for (const [name, size, offset] of [
      ["p", 3, 0],
      ["c", 3, 12],
      ["s", 1, 24],
    ] as const) {
      const loc = gl.getAttribLocation(prog, name);
      if (loc >= 0) {
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offset);
      }
    }

    const uMatrix = gl.getUniformLocation(prog, "m");
    const uCrisp = gl.getUniformLocation(prog, "crispness");
    const uPoint = gl.getUniformLocation(prog, "point");

    let raf = 0;
    const render = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(c.clientWidth * dpr));
      const h = Math.max(1, Math.floor(c.clientHeight * dpr));
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.clearColor(0.027, 0.039, 0.059, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(prog);
      gl.uniformMatrix4fv(uMatrix, false, buildViewProjectionMatrix(camera.current, w / h));
      gl.uniform1f(uCrisp, settings.current.crisp);
      gl.bindVertexArray(vao);

      const { spacing: sp, nodeScale: ns, edgeOpacity: eo } = settings.current;
      const selId = selectedIdRef.current;
      const activePlanes = planesRef.current;
      const byId = new Map(activeNodes.map((n) => [n.id, n]));
      const line: number[] = [];
      for (const e of activeEdges) {
        const a = byId.get(e.source);
        const b = byId.get(e.target);
        if (!a || !b) continue;
        const isIncident = selId !== null && (e.source === selId || e.target === selId);
        let col =
          e.evidence === "observed"
            ? [0.28, 0.75, 0.82]
            : e.evidence === "inferred"
              ? [0.93, 0.69, 0.35]
              : [0.67, 0.49, 0.9];
        if (e.recurrent) col = [0.95, 0.42, 0.48];
        const alpha = selId === null ? eo : isIncident ? Math.min(1, eo + 0.28) : eo * 0.24;
        for (const n of [a, b]) {
          line.push(...layoutPos(n.position, sp), ...col, alpha);
        }
      }
      // Plane-aware, spacing-scaled 3D semantic grids (hidden when plane toggled off)
      const planeGrids: [Plane, number, [number, number, number]][] = [
        ["anatomy", 0, [0.09, 0.22, 0.28]],
        ["behavior", 2.6, [0.24, 0.19, 0.10]],
        ["model", 5.2, [0.19, 0.14, 0.27]],
      ];
      for (const [pl, z, gcol] of planeGrids) {
        if (!activePlanes[pl]) continue;
        for (let x = -5; x <= 5; x += 2.5) {
          line.push(x * sp, -3 * sp, z, ...gcol, 0.55, x * sp, 4 * sp, z, ...gcol, 0.55);
        }
        for (let y = -3; y <= 4; y += 1.75) {
          line.push(-5 * sp, y * sp, z, ...gcol, 0.45, 5 * sp, y * sp, z, ...gcol, 0.45);
        }
      }
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(line), gl.DYNAMIC_DRAW);
      gl.uniform1f(uPoint, 0);
      gl.drawArrays(gl.LINES, 0, line.length / 7);

      const pts: number[] = [];
      for (const n of activeNodes) {
        const lp = layoutPos(n.position, sp);
        if (selId === n.id) {
          // Glowing halo behind the selected node
          pts.push(...lp, 0.98, 0.96, 0.82, n.size * ns * 1.48);
        }
        pts.push(...lp, ...hexToRgb(n.color), n.size * ns);
      }
      if (animate) {
        const cycle = [
          "wide_monitor",
          "attention",
          "saccade",
          "scan",
          "classify",
          "act",
        ]
          .map((id) => byId.get(id))
          .filter(Boolean) as GraphNode[];
        if (cycle.length > 1) {
          const q = (performance.now() / 900) % cycle.length;
          const i = Math.floor(q);
          const pa = layoutPos(cycle[i].position, sp);
          const pb = layoutPos(cycle[(i + 1) % cycle.length].position, sp);
          const t = q - i;
          pts.push(
            pa[0] * (1 - t) + pb[0] * t,
            pa[1] * (1 - t) + pb[1] * t,
            pa[2] * (1 - t) + pb[2] * t,
            0.3,
            1,
            0.58,
            11 * ns,
          );
        }
      }
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.DYNAMIC_DRAW);
      gl.uniform1f(uPoint, 1);
      gl.drawArrays(gl.POINTS, 0, pts.length / 7);

      projected.current = activeNodes.map((n) => ({
        node: n,
        ...projectPoint(
          layoutPos(n.position, sp),
          camera.current,
          c.clientWidth,
          c.clientHeight,
        ),
      }));
      raf = requestAnimationFrame(render);
    };

    render();
    return () => {
      cancelAnimationFrame(raf);
      gl.deleteBuffer(buf);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(prog);
    };
  }, [activeNodes, activeEdges, animate]);

  const pick = useCallback((x: number, y: number) => {
    let best: Projected | undefined;
    let dist = 24;
    for (const p of projected.current) {
      if (!p.visible) continue;
      const d = Math.hypot(x - p.x, y - p.y);
      if (d < dist) {
        dist = d;
        best = p;
      }
    }
    return best?.node || null;
  }, []);

  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    setMouse({ x, y });
    if (drag.current.active) {
      const dx = e.clientX - drag.current.x;
      const dy = e.clientY - drag.current.y;
      camera.current.yaw += dx * 0.008;
      camera.current.pitch = Math.max(
        -1.2,
        Math.min(1.2, camera.current.pitch + dy * 0.008),
      );
      drag.current = {
        x: e.clientX,
        y: e.clientY,
        active: true,
        moved: drag.current.moved + Math.hypot(dx, dy),
      };
    } else {
      setHover(pick(x, y));
    }
  };

  const reset = () => {
    camera.current = { ...DEFAULT_CAMERA, target: [...DEFAULT_CAMERA.target] };
  };

  const download = () => {
    const blob = new Blob([JSON.stringify(graphExport, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "salticid-active-vision.graph.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const cs =
    selected?.citations
      ?.map((id) => citations.find((c) => c.id === id))
      .filter(Boolean) || [];

  const nodeById = useMemo(() => new Map(nodes.map((n) => [n.id, n])), []);
  const connections = useMemo(
    () => (selected ? getNodeConnections(selected.id, activeEdges) : { incoming: [], outgoing: [] }),
    [selected, activeEdges],
  );
  const matchingNodes = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return activeNodes
      .filter(
        (n) =>
          n.label.toLowerCase().includes(q) ||
          n.id.toLowerCase().includes(q) ||
          n.kind.toLowerCase().includes(q),
      )
      .slice(0, 6);
  }, [query, activeNodes]);

  const setCameraPreset = (preset: "iso" | "top" | "side") => {
    if (preset === "iso") {
      camera.current = { ...DEFAULT_CAMERA, target: [...DEFAULT_CAMERA.target] };
    } else if (preset === "top") {
      camera.current = { yaw: 0, pitch: 0.01, distance: 17, target: [0, 0, 2.6] };
    } else {
      camera.current = { yaw: -Math.PI / 2, pitch: 0.12, distance: 18, target: [0, 0, 2.6] };
    }
  };

  return (
    <main className="app">
      <header className="topbar">
        <div className="brand">
          <div className="mark" aria-hidden />
          <div>
            <div className="eyebrow">Evidence-aware active vision model</div>
            <h1>Salticid Visual System · 3D Causal Graph</h1>
          </div>
        </div>
        <div className="badges">
          <span className="badge">{activeNodes.length} nodes</span>
          <span className="badge">{activeEdges.length} typed edges</span>
          <span className="badge">WebGL2</span>
        </div>
      </header>
      <div className="workspace">
        <aside className="panel left">
          <section className="section">
            <h2>Quick jump</h2>
            <input
              className="search-input"
              type="search"
              placeholder="Search node (e.g. PME, saccade)…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search graph nodes"
            />
            {matchingNodes.length > 0 && (
              <div className="search-results">
                {matchingNodes.map((n) => (
                  <button
                    className="conn-chip"
                    key={n.id}
                    onClick={() => {
                      setSelected(n);
                      setQuery("");
                    }}
                  >
                    <span className="dot" style={{ color: n.color, background: n.color }} />
                    <span>{n.label}</span>
                  </button>
                ))}
              </div>
            )}
          </section>
          <section className="section">
            <h2>Semantic planes</h2>
            {(
              [
                ["anatomy", "#49d7e8", "Observed anatomy", "z = 0"],
                ["behavior", "#f0b35b", "Active vision", "z = 2.6"],
                ["model", "#bd8cff", "Computational synthesis", "z = 5.2"],
              ] as [Plane, string, string, string][]
            ).map(([p, c, l, z]) => (
              <label
                className={planes[p] ? "plane" : "plane muted"}
                key={p}
              >
                <span className="dot" style={{ color: c, background: c }} />
                <span>{l}</span>
                <small>{z}</small>
                <input
                  className="sr-only"
                  type="checkbox"
                  checked={planes[p]}
                  onChange={() => setPlanes((v) => ({ ...v, [p]: !v[p] }))}
                />
              </label>
            ))}
          </section>
          <section className="section">
            <h2>Evidence status</h2>
            {(["observed", "inferred", "synthesis"] as Evidence[]).map((e) => (
              <label className="control" key={e}>
                <span>{e[0].toUpperCase() + e.slice(1)}</span>
                <input
                  type="checkbox"
                  checked={evidence[e]}
                  onChange={() => setEvidence((v) => ({ ...v, [e]: !v[e] }))}
                />
              </label>
            ))}
          </section>
          <section className="section">
            <h2>Edge semantics</h2>
            <div className="legend">
              <div className="legend-row" style={{ color: "#49d7e8" }}>
                <i className="line-demo" />
                <span>Anatomical / observed</span>
              </div>
              <div className="legend-row" style={{ color: "#f0b35b" }}>
                <i className="line-demo dashed" />
                <span>Functional inference</span>
              </div>
              <div className="legend-row" style={{ color: "#bd8cff" }}>
                <i className="line-demo dashed" />
                <span>Implementation analogy</span>
              </div>
              <div className="legend-row" style={{ color: "#ff6b78" }}>
                <i className="line-demo dashed" />
                <span>Recurrent influence</span>
              </div>
            </div>
          </section>
          <section className="section">
            <h2>Rendering</h2>
            <label className="control slider">
              <span>
                Node size <b>{nodeScale.toFixed(2)}×</b>
              </span>
              <input
                type="range"
                min={0.5}
                max={2.5}
                step={0.05}
                value={nodeScale}
                onChange={(e) => setNodeScale(+e.target.value)}
              />
            </label>
            <label className="control slider">
              <span>
                Node crispness <b>{crisp.toFixed(2)}</b>
              </span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={crisp}
                onChange={(e) => setCrisp(+e.target.value)}
              />
            </label>
            <label className="control slider">
              <span>
                Edge opacity <b>{edgeOpacity.toFixed(2)}</b>
              </span>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.02}
                value={edgeOpacity}
                onChange={(e) => setEdgeOpacity(+e.target.value)}
              />
            </label>
            <label className="control slider">
              <span>
                Layout spacing <b>{spacing.toFixed(2)}×</b>
              </span>
              <input
                type="range"
                min={0.5}
                max={2.5}
                step={0.05}
                value={spacing}
                onChange={(e) => setSpacing(+e.target.value)}
              />
            </label>
            <div className="toolbar">
              <button className="btn" onClick={resetRender}>
                Reset rendering
              </button>
            </div>
          </section>
          <section>
            <h2>View &amp; camera</h2>
            <div className="toolbar">
              <button className="btn" onClick={reset}>
                Iso
              </button>
              <button className="btn" onClick={() => setCameraPreset("top")}>
                Front XY
              </button>
              <button className="btn" onClick={() => setCameraPreset("side")}>
                Side XZ
              </button>
              <button
                className={"btn " + (animate ? "active" : "")}
                onClick={() => setAnimate((v) => !v)}
              >
                Activity pulse
              </button>
              <button className="btn" onClick={download}>
                Export JSON
              </button>
            </div>
          </section>
        </aside>
        <section className="stage">
          <canvas
            ref={canvas}
            aria-label="Interactive three-dimensional graph"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { x: e.clientX, y: e.clientY, active: true, moved: 0 };
            }}
            onPointerUp={(e) => {
              const wasClick = drag.current.moved < 6;
              drag.current.active = false;
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
              if (wasClick) {
                const r = e.currentTarget.getBoundingClientRect();
                const n = pick(e.clientX - r.left, e.clientY - r.top);
                if (n) setSelected(n);
              }
            }}
            onPointerCancel={(e) => {
              drag.current.active = false;
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
            }}
            onPointerMove={move}
            onPointerLeave={() => {
              drag.current.active = false;
              setHover(null);
            }}
          />
          {error && <div className="empty">{error}</div>}
          <div className="hud">
            <div className="hint">
              DRAG TO ORBIT · WHEEL TO ZOOM · CLICK TO INSPECT
            </div>
            <div className="axis">
              <b>X</b> sensory → integration → action
              <br />
              <b>Y</b> eye / behavioral channel
              <br />
              <b>Z</b> evidence → interpretation → model
            </div>
            {hover && (
              <div className="tooltip" style={{ left: mouse.x, top: mouse.y }}>
                {hover.label}
                <span>
                  {hover.kind.replaceAll("_", " ")} · {hover.evidence}
                </span>
              </div>
            )}
          </div>
        </section>
        <aside className="panel right">
          {selected ? (
            <>
              <div className="kind">
                {selected.plane} / {selected.kind.replaceAll("_", " ")}
              </div>
              <h2 className="node-title">{selected.label}</h2>
              <p className="description">{selected.description}</p>
              <dl className="meta">
                <dt>Evidence</dt>
                <dd>{selected.evidence}</dd>
                <dt>Confidence</dt>
                <dd>{Math.round(selected.confidence * 100)}%</dd>
                <dt>Position</dt>
                <dd>{selected.position.join(" · ")}</dd>
                {selected.species && (
                  <>
                    <dt>Scope</dt>
                    <dd>{selected.species.join(", ")}</dd>
                  </>
                )}
              </dl>
              <div className="confidence">
                <i style={{ width: `${selected.confidence * 100}%` }} />
              </div>
              <div className="section" />
              <h2>Causal connections</h2>
              <div className="conn-list">
                {connections.incoming.map((e, idx) => {
                  const src = nodeById.get(e.source);
                  if (!src) return null;
                  return (
                    <button
                      className="conn-chip"
                      key={`in-${e.source}-${idx}`}
                      onClick={() => setSelected(src)}
                    >
                      <small>← {e.kind.replaceAll("_", " ")}</small>
                      <span>{src.label}</span>
                    </button>
                  );
                })}
                {connections.outgoing.map((e, idx) => {
                  const dst = nodeById.get(e.target);
                  if (!dst) return null;
                  return (
                    <button
                      className="conn-chip"
                      key={`out-${e.target}-${idx}`}
                      onClick={() => setSelected(dst)}
                    >
                      <small>→ {e.kind.replaceAll("_", " ")}</small>
                      <span>{dst.label}</span>
                    </button>
                  );
                })}
              </div>
              <div className="section" />
              <h2>Primary references</h2>
              {cs.length ? (
                cs.map((c) => (
                  <a
                    className="citation"
                    href={c!.url}
                    target="_blank"
                    rel="noreferrer"
                    key={c!.id}
                  >
                    <b>{c!.short}</b>
                    <span>{c!.title}</span>
                  </a>
                ))
              ) : (
                <div className="empty">
                  This node is an explicitly marked inference or synthesis; it
                  has no direct primary citation.
                </div>
              )}
            </>
          ) : (
            <div className="empty">
              Select a node to inspect its claim, scope, confidence, and
              references.
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}
