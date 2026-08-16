import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const data=fs.readFileSync(new URL("../app/graph-data.ts",import.meta.url),"utf8");
test("preserves PME bypass and evidence separation",()=>{
  assert.match(data,/E\("pme","arcuate","projects_to","observed"/);
  assert.match(data,/Spontaneous AME activity/i);
  assert.match(data,/Fixed ALE\/PLE eyes/);
  assert.match(data,/plane:"model",evidence:"synthesis"/);
});
