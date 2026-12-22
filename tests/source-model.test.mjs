import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { citations, edges, graphExport, nodes } from "../app/graph-data.ts";
import {
  buildViewProjectionMatrix,
  findCausalPath,
  getNodeConnections,
  hexToRgb,
  layoutPos,
  projectPoint,
} from "../app/graph-math.ts";

const data = fs.readFileSync(
  new URL("../app/graph-data.ts", import.meta.url),
  "utf8",
);

test("preserves PME bypass and evidence separation", () => {
  assert.match(data, /E\("pme","arcuate","projects_to","observed"/);
  assert.match(data, /Spontaneous AME activity/i);
  assert.match(data, /Fixed ALE\/PLE eyes/);
  assert.match(data, /plane:"model",evidence:"synthesis"/);
});

test("graph-data referential integrity, plane z-coordinates, and citation URLs", () => {
  const nodeIds = new Set();
  const citationIds = new Set(citations.map((c) => c.id));
  const expectedZ = { anatomy: 0, behavior: 2.6, model: 5.2 };

  for (const c of citations) {
    assert.ok(c.url.startsWith("https://"), `citation ${c.id} should use https`);
  }

  for (const n of nodes) {
    assert.ok(!nodeIds.has(n.id), `duplicate node id ${n.id}`);
    nodeIds.add(n.id);
    assert.equal(
      n.position[2],
      expectedZ[n.plane],
      `node ${n.id} z coordinate mismatch for plane ${n.plane}`,
    );
    assert.ok(
      n.confidence >= 0 && n.confidence <= 1,
      `node ${n.id} confidence out of [0,1]`,
    );
    for (const cid of n.citations ?? []) {
      assert.ok(citationIds.has(cid), `node ${n.id} references unknown citation ${cid}`);
    }
  }

  for (const e of edges) {
    assert.ok(nodeIds.has(e.source), `edge references unknown source ${e.source}`);
    assert.ok(nodeIds.has(e.target), `edge references unknown target ${e.target}`);
  }

  assert.equal(graphExport.nodes.length, nodes.length);
  assert.equal(graphExport.edges.length, edges.length);
});

test("graph-math handles hex colors, plane-preserving spacing, zero canvas size, and projection", () => {
  assert.deepEqual(hexToRgb("#00ff00"), [0, 1, 0]);
  assert.deepEqual(hexToRgb("invalid"), [1, 1, 1]);

  // layoutPos scales x/y only and preserves z plane
  assert.deepEqual(layoutPos([2, -3, 2.6], 1.5), [3, -4.5, 2.6]);

  const cam = { yaw: 0, pitch: 0, distance: 10, target: [0, 0, 0] };

  // Zero-height / zero-width canvas must never produce NaN
  const zeroH = projectPoint([0, 0, 0], cam, 800, 0);
  assert.equal(zeroH.visible, false);
  assert.ok(Number.isFinite(zeroH.x) && Number.isFinite(zeroH.y));

  // Target center projects to canvas center
  const center = projectPoint([0, 0, 0], cam, 800, 600);
  assert.equal(center.visible, true);
  assert.ok(Math.abs(center.x - 400) < 1e-6);
  assert.ok(Math.abs(center.y - 300) < 1e-6);

  // Point behind camera is clipped
  const behind = projectPoint([0, 0, 12], cam, 800, 600);
  assert.equal(behind.visible, false);

  // View-projection matrix stays finite even with degenerate aspect ratio
  const mat = buildViewProjectionMatrix(cam, 0);
  assert.equal(mat.length, 16);
  for (const val of mat) {
    assert.ok(Number.isFinite(val), "matrix entry must be finite");
  }
});

test("graph-math neighborhood and shortest causal path traversal", () => {
  const pmeConn = getNodeConnections("pme", edges);
  assert.equal(pmeConn.incoming.length, 0);
  assert.equal(pmeConn.outgoing.length, 1);
  assert.equal(pmeConn.outgoing[0].target, "arcuate");

  // Direct PME bypass path: pme -> arcuate -> motor (length 3, skipping lamina/medulla)
  assert.deepEqual(findCausalPath("pme", "motor", edges), [
    "pme",
    "arcuate",
    "motor",
  ]);

  // Active vision loop: ale -> wide_monitor -> attention -> saccade -> scan -> classify -> act
  const avPath = findCausalPath("ale", "act", edges);
  assert.ok(avPath && avPath[0] === "ale" && avPath[avPath.length - 1] === "act");
  assert.ok(avPath.includes("attention"));

  // Disconnected / reverse-only path returns null safely without infinite looping on cycles
  assert.equal(findCausalPath("blackhole", "pme", edges), null);
  assert.deepEqual(findCausalPath("attention", "attention", edges), ["attention"]);
});
