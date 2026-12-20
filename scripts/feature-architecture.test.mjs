import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";

const eslint = new ESLint({ cwd: fileURLToPath(new URL("../", import.meta.url)) });
const hook = "features/audit/hooks/useDemo.ts";
const component = "features/audit/components/AuditScreen/Demo.tsx";

async function verify(file, code, expected = []) {
  const [result] = await eslint.lintText(code, { filePath: "src/" + file });
  const errors = result.messages.filter((item) => item.severity === 2);
  assert.deepEqual(
    errors.map((item) => item.ruleId),
    expected,
    JSON.stringify(errors),
  );
}

test("hooks must match their own file", async () => {
  await verify(hook, "export function useDemo() {}");
  await verify(hook, "export function useDemo() {} export const useExtra=()=>1;", [
    "architecture/layout",
  ]);
  await verify(component, "export function useDemo() {}", ["architecture/layout"]);
});

test("feature directories require named exports in index.js", async () => {
  await verify(
    "features/audit/hooks/index.js",
    'export { useAuditReport } from "./useAuditReport"',
  );
  await verify("features/audit/hooks/index.js", 'export * from "./useAuditReport"', [
    "architecture/layout",
  ]);
  await verify(
    "features/audit/hooks/index.ts",
    'export { useAuditReport } from "./useAuditReport"',
    ["architecture/layout"],
  );
  await verify("features/audit/missing/utils.ts", "export function format() {}", [
    "architecture/layout",
  ]);
});

test("imports and re-exports respect feature boundaries", async () => {
  await verify(component, 'import "@features/audit/hooks"');
  await verify(hook, 'import "./useAuditReport"');
  for (const code of [
    'import "../../hooks/useAuditReport"',
    'import("@features/audit/hooks/useAuditReport")',
    'export { useAuditReport } from "@/features/audit/hooks/useAuditReport"',
  ]) {
    await verify(component, code, ["architecture/boundaries"]);
  }
  await verify(hook, 'import "./index.js"', ["architecture/boundaries"]);
  await verify("routes/demo.ts", 'import "../features/audit/utils"', ["architecture/boundaries"]);
});

test("effect setup and constants stay separate", async () => {
  await verify(hook, "export function useDemo() { useEffect(()=>watch(),[]) }");
  await verify(
    hook,
    "export function useDemo() { useEffect(()=>{for(const item of list) run(item)},[]) }",
    ["architecture/layout"],
  );
  await verify(hook, "export const DELAY_MS=100;", ["architecture/layout"]);
  await verify(hook, "custom.timeout(100)");
  await verify(hook, "AbortSignal.timeout(100)", ["architecture/layout"]);
  await verify(hook, "window.setTimeout(run,100)", ["architecture/layout"]);
});

test("components delegate state and requests and use tab semantics", async () => {
  for (const code of [
    'fetch("/")',
    "React.useState(0)",
    "useEffect(()=>load(),[])",
    '<button role="tab" aria-pressed={true}/>',
  ]) {
    await verify(component, "export function Demo(){ return " + code + "; }", [
      "no-restricted-syntax",
    ]);
  }
  await verify(
    component,
    'export function Demo(){ return <button role="tab" aria-selected={true}/>; }',
  );
});
