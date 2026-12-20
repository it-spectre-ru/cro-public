import { existsSync } from "node:fs";
import path from "node:path";

function layout(context) {
  const file = context.filename;
  const dir = path.dirname(file);
  const name = path.basename(file);
  const inHooks = path.basename(dir) === "hooks";
  const entry = name === "index.js";
  const report = (node, message) => context.report({ node, message });

  function checkName(node, id) {
    if (!id || !/^use[A-Z0-9]/.test(id)) return;
    if (!inHooks || name !== id + ".ts") report(node, "Place this hook in hooks/" + id + ".ts.");
  }

  return {
    Program(node) {
      const root = path.resolve(context.cwd, "src/features");
      if (!entry && /^index\./.test(name))
        report(node, "Use index.js for the feature entry point.");
      for (let folder = dir; folder.startsWith(root + path.sep); folder = path.dirname(folder)) {
        if (folder === dir && (entry || /^index\./.test(name))) continue;
        if (!existsSync(path.join(folder, "index.js"))) {
          report(
            node,
            "Missing public entry point in " + path.relative(context.cwd, folder) + "/index.js.",
          );
          break;
        }
      }
      for (const statement of node.body) {
        if (
          entry &&
          (statement.type !== "ExportNamedDeclaration" ||
            statement.declaration ||
            !statement.source ||
            statement.specifiers.some((spec) => spec.type !== "ExportSpecifier"))
        )
          report(statement, "Use explicit named re-exports in index.js.");
        const item = statement.declaration ?? statement;
        if (item.type === "FunctionDeclaration") checkName(item, item.id?.name);
        if (item.type !== "VariableDeclaration") continue;
        for (const variable of item.declarations) {
          const id = variable.id.name;
          if (!id) continue;
          if (
            ["ArrowFunctionExpression", "FunctionExpression", "CallExpression"].includes(
              variable.init?.type,
            )
          )
            checkName(variable, id);
          if (item.kind === "const" && name !== "constants.ts" && /^[A-Z][A-Z_0-9]+$/.test(id))
            report(variable, "Move module constants to constants.ts.");
        }
      }
    },
    CallExpression(node) {
      const method = node.callee.name ?? node.callee.property?.name;
      const owner = node.callee.object?.name;
      const timer =
        ["setTimeout", "setInterval"].includes(method) &&
        (node.callee.type === "Identifier" || ["window", "globalThis"].includes(owner));
      const abort = method === "timeout" && owner === "AbortSignal";
      if ((timer || abort) && typeof node.arguments[abort ? 0 : 1]?.value === "number")
        report(node, "Keep timeout durations in constants.ts.");
      if (method !== "useEffect") return;
      const body = node.arguments[0]?.body;
      if (body?.type !== "BlockStatement") return;
      for (const step of body.body) {
        if (
          [
            "ForStatement",
            "ForOfStatement",
            "ForInStatement",
            "WhileStatement",
            "DoWhileStatement",
            "TryStatement",
            "FunctionDeclaration",
          ].includes(step.type) ||
          (step.type === "VariableDeclaration" &&
            step.declarations.some((d) =>
              ["NewExpression", "ArrowFunctionExpression", "FunctionExpression"].includes(
                d.init?.type,
              ),
            ))
        )
          report(step, "Extract effect setup into a named function.");
      }
    },
  };
}

function boundaries(context) {
  const root = path.resolve(context.cwd, "src/features");
  const dir = path.dirname(context.filename);
  function check(node) {
    const source = node.source?.value;
    if (typeof source !== "string") return;
    let target;
    if (source.startsWith("@features/"))
      target = path.resolve(root, source.slice("@features/".length));
    else if (source.startsWith("@/")) target = path.resolve(root, "..", source.slice(2));
    else if (source.startsWith(".")) target = path.resolve(dir, source);
    else return;
    if (!target.startsWith(root + path.sep)) return;
    const relative = path.relative(root, target).split(path.sep);
    const feature = path.join(root, relative[0]);
    const internal = dir === feature || dir.startsWith(feature + path.sep);
    const entry = target.replace(/[/\\]index(?:\.js)?$/, "");
    if (dir === entry || dir.startsWith(entry + path.sep)) {
      context.report({ node, message: "Do not import your own entry point." });
      return;
    }
    if (
      internal &&
      source.startsWith(".") &&
      (path.dirname(target) === dir || path.dirname(target) === feature)
    )
      return;
    if (!existsSync(path.join(entry, "index.js")))
      context.report({ node, message: "Import through the feature directory's public index.js." });
  }
  return {
    ImportDeclaration: check,
    ExportNamedDeclaration: check,
    ExportAllDeclaration: check,
    ImportExpression: check,
  };
}

export const architecture = {
  rules: {
    layout: { meta: { schema: [] }, create: layout },
    boundaries: { meta: { schema: [] }, create: boundaries },
  },
};
