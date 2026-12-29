import { readFileSync } from "node:fs";
import path from "node:path";
import { extendTailwindMerge } from "tailwind-merge";
import ts from "typescript";
import { describe, expect, it } from "vitest";

// cn() only joins (18 Part A3, correction 7). Two classes that set the same
// thing would then be settled by the order in the stylesheet, not by which
// comes last. tailwind-merge knows which classes clash, so here, and only
// here, it checks every class list a cn() in the code can be given: both
// sides of each condition, every value of each table, and what every caller
// passes as className. A list it can't work out fails the test.

const root = path.resolve(__dirname, "../..");

// The design system's own names (globals.css): otherwise text-c14 is taken
// for a colour, and rounded-c12 for nothing at all.
const merge = extendTailwindMerge({
  extend: {
    theme: {
      radius: ["c10", "c12", "c16", "c20", "c28"],
      shadow: ["card", "raised"],
      text: [
        "c12", "c14", "c16", "c18", "c20", "c24", "c30",
        "display-s", "headline-m", "headline-s", "title-l", "title-m", "title-s",
        "body-l", "body-m", "body-s", "label-l", "label-m", "label-s",
      ],
    },
  },
});

const config = ts.getParsedCommandLineOfConfigFile(path.join(root, "tsconfig.json"), {}, { ...ts.sys, onUnRecoverableConfigFileDiagnostic: () => undefined })!;
const program = ts.createProgram(config.fileNames, config.options);
const checker = program.getTypeChecker();
const sources = program.getSourceFiles().filter((file) => file.fileName.startsWith(path.join(root, "src")) && !file.isDeclarationFile);

const joined = (lists: string[][]): string[] => lists.reduce<string[]>((all, list) => [...new Set(all.flatMap((before) => list.map((after) => `${before} ${after}`.trim())))], [""]);
const whereIs = (node: ts.Node) => {
  const file = node.getSourceFile();
  return `${path.relative(root, file.fileName)}:${file.getLineAndCharacterOfPosition(node.getStart()).line + 1}`;
};
const everyNode = (visit: (node: ts.Node) => void) => {
  const walk = (node: ts.Node) => {
    visit(node);
    ts.forEachChild(node, walk);
  };
  sources.forEach(walk);
};

// Every <Component …> in the app, by the component it means.
const uses = new Map<ts.Symbol, ts.JsxOpeningLikeElement[]>();
const calls: ts.CallExpression[] = [];
// Every other call by name, for a small function that takes classes.
const callsOf = new Map<ts.Symbol, ts.CallExpression[]>();
const realSymbol = (node: ts.Node) => {
  const symbol = checker.getSymbolAtLocation(node);
  return symbol && symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
};
everyNode((node) => {
  if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
    const symbol = realSymbol(node.tagName);
    if (symbol) uses.set(symbol, [...(uses.get(symbol) ?? []), node]);
  }
  if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "cn") calls.push(node);
  else if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
    const symbol = realSymbol(node.expression);
    if (symbol) callsOf.set(symbol, [...(callsOf.get(symbol) ?? []), node]);
  }
});

// What a component's prop can be: its default, and what each caller passes.
const propValues = (binding: ts.BindingElement, trail: ts.Node[]): string[] => {
  const name = (binding.propertyName ?? binding.name).getText();
  let owner: ts.Node = binding;
  while (!ts.isFunctionLike(owner)) owner = owner.parent;
  // LIST.map(({ classes }) => …): that property of everything in the list.
  if (ts.isCallExpression(owner.parent) && ts.isPropertyAccessExpression(owner.parent.expression)) return listed(owner.parent.expression.expression, name, trail);
  const named = (owner as ts.FunctionDeclaration).name ?? (ts.isVariableDeclaration(owner.parent) ? owner.parent.name : undefined);
  const symbol = named && checker.getSymbolAtLocation(named);
  if (!symbol) throw new Error(`${whereIs(binding)}: whose prop is ${name}?`);
  const exported = (symbol as { exportSymbol?: ts.Symbol }).exportSymbol ?? symbol;
  const found = [...(uses.get(symbol) ?? []), ...(exported === symbol ? [] : (uses.get(exported) ?? []))];
  return found.flatMap((use) => {
    const given = use.attributes.properties.find((attribute) => ts.isJsxAttribute(attribute) && attribute.name.getText() === name) as ts.JsxAttribute | undefined;
    if (given?.initializer) return ts.isJsxExpression(given.initializer) ? valuesOf(given.initializer.expression!, trail) : valuesOf(given.initializer, trail);
    // A spread could bring one unseen.
    const spread = use.attributes.properties.find(ts.isJsxSpreadAttribute);
    if (spread && checker.getTypeAtLocation(spread.expression).getProperty(name)) throw new Error(`${whereIs(use)}: ${name} may come from a spread`);
    return binding.initializer ? valuesOf(binding.initializer, trail) : [""];
  });
};

// name null: the things in the list themselves, ["w-24", "w-28"].map((width) => …).
const listed = (list: ts.Expression, name: string | null, trail: ts.Node[]): string[] => {
  const declared = ts.isIdentifier(list) ? realSymbol(list)?.valueDeclaration : undefined;
  let written = declared && ts.isVariableDeclaration(declared) ? declared.initializer : list;
  while (written && ts.isAsExpression(written)) written = written.expression;
  if (!written || !ts.isArrayLiteralExpression(written)) throw new Error(`${whereIs(list)}: what is in ${list.getText().slice(0, 80)}?`);
  return written.elements.flatMap((element) => {
    if (name === null) return valuesOf(element, trail);
    const property = ts.isObjectLiteralExpression(element) && element.properties.find((one) => one.name?.getText() === name);
    if (property && ts.isPropertyAssignment(property)) return valuesOf(property.initializer, trail);
    if (ts.isObjectLiteralExpression(element) && !element.properties.some(ts.isSpreadAssignment)) return [""];
    throw new Error(`${whereIs(element)}: which ${name}?`);
  });
};

// The objects an expression can be: TONES[tone], or one side of a condition.
const objectsOf = (node: ts.Expression): ts.ObjectLiteralExpression[] => {
  if (ts.isObjectLiteralExpression(node)) return [node];
  if (ts.isAsExpression(node) || ts.isParenthesizedExpression(node) || ts.isNonNullExpression(node)) return objectsOf(node.expression);
  if (ts.isConditionalExpression(node)) return [...objectsOf(node.whenTrue), ...objectsOf(node.whenFalse)];
  if (ts.isElementAccessExpression(node)) return objectsOf(node.expression).flatMap((table) => table.properties.flatMap((row) => (ts.isPropertyAssignment(row) ? objectsOf(row.initializer) : [])));
  const declared = ts.isIdentifier(node) ? realSymbol(node)?.valueDeclaration : undefined;
  if (declared && ts.isVariableDeclaration(declared) && declared.initializer) return objectsOf(declared.initializer);
  throw new Error(`${whereIs(node)}: what is ${node.getText().slice(0, 80)}?`);
};

const valuesOf = (node: ts.Expression, trail: ts.Node[] = []): string[] => {
  if (trail.includes(node)) return [""];
  const deeper = [...trail, node];
  const of = (next: ts.Expression) => valuesOf(next, deeper);
  if (ts.isStringLiteralLike(node)) return [node.text];
  if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isNonNullExpression(node) || ts.isSatisfiesExpression(node)) return of(node.expression);
  if (ts.isConditionalExpression(node)) return [...of(node.whenTrue), ...of(node.whenFalse)];
  if (ts.isTemplateExpression(node)) return node.templateSpans.reduce((all, span) => all.flatMap((before) => of(span.expression).map((value) => before + value + span.literal.text)), [node.head.text]);
  if (ts.isBinaryExpression(node)) {
    if (node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) return ["", ...of(node.right)];
    if ([ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(node.operatorToken.kind)) return [...of(node.left), ...of(node.right)];
  }
  if (ts.isObjectLiteralExpression(node)) return node.properties.flatMap((property) => (ts.isPropertyAssignment(property) ? of(property.initializer) : []));
  if (ts.isCallExpression(node)) {
    if (calls.includes(node)) return joined(node.arguments.map(of));
    const declared = realSymbol(node.expression)?.valueDeclaration;
    const body = declared && ts.isVariableDeclaration(declared) && declared.initializer && ts.isArrowFunction(declared.initializer) ? declared.initializer.body : undefined;
    if (body && !ts.isBlock(body)) return of(body);
  }
  // A table's value: the one named, or any of them.
  if (ts.isElementAccessExpression(node)) return of(node.expression);
  if (ts.isPropertyAccessExpression(node)) {
    const declared = realSymbol(node.name)?.valueDeclaration;
    if (declared && ts.isPropertyAssignment(declared)) return of(declared.initializer);
    const name = node.name.text;
    return objectsOf(node.expression).flatMap((object) => {
      const property = object.properties.find((one) => one.name?.getText() === name);
      return property && ts.isPropertyAssignment(property) ? of(property.initializer) : [""];
    });
  }
  if (ts.isIdentifier(node)) {
    if (node.text === "undefined") return [""];
    const declared = realSymbol(node)?.valueDeclaration;
    if (declared && ts.isVariableDeclaration(declared) && declared.initializer) return of(declared.initializer);
    const mapped = declared && ts.isParameter(declared) && ts.isCallExpression(declared.parent.parent) ? declared.parent.parent.expression : undefined;
    if (mapped && ts.isPropertyAccessExpression(mapped)) return listed(mapped.expression, null, deeper);
    if (declared && ts.isParameter(declared) && ts.isVariableDeclaration(declared.parent.parent)) {
      const position = declared.parent.parameters.indexOf(declared);
      const found = callsOf.get(checker.getSymbolAtLocation(declared.parent.parent.name)!) ?? [];
      return found.flatMap((call) => (call.arguments[position] ? of(call.arguments[position]) : [""]));
    }
    if (declared && ts.isBindingElement(declared)) {
      const from = declared.parent.parent;
      if (!ts.isVariableDeclaration(from)) return propValues(declared, deeper);
      const name = (declared.propertyName ?? declared.name).getText();
      return objectsOf(from.initializer!).flatMap((object) => {
        const property = object.properties.find((one) => one.name?.getText() === name);
        return property && ts.isPropertyAssignment(property) ? of(property.initializer) : [""];
      });
    }
  }
  throw new Error(`${whereIs(node)}: can't work out the classes of ${node.getText().slice(0, 80)}`);
};

const clashesOf = (lists: string[][]) => {
  const found = new Set<string>();
  const compare = (list: string) => {
    const plain = list.split(/\s+/).filter(Boolean);
    const kept = merge(plain.join(" ")).split(" ").filter(Boolean);
    if (kept.length !== plain.length) found.add(`${plain.filter((name) => !kept.includes(name)).join(" ") || "twice"} in "${list}"`);
  };
  // Classes clash two at a time, so each pair of arguments is enough.
  lists.forEach((list, index) => {
    list.forEach(compare);
    for (const other of lists.slice(index + 1)) for (const before of list) for (const after of other) compare(`${before} ${after}`);
  });
  return [...found];
};

describe("joining classes gives what merging them would", () => {
  it("finds every cn() in the code", () => {
    const written = sources.filter((file) => !file.fileName.endsWith("lib/utils.ts")).reduce((sum, file) => sum + (file.text.match(/\bcn\(/g)?.length ?? 0), 0);
    expect(calls).toHaveLength(written);
    expect(calls.length).toBeGreaterThan(50);
  });

  it("notices a clash", () => {
    expect(clashesOf([["h-12 px-5"], ["", "h-10"]])).toEqual(['h-12 in "h-12 px-5 h-10"']);
    expect(clashesOf([["text-c14"], ["text-cb42318"]])).toEqual([]);
  });

  it("has none, whatever is passed to it", () => {
    const clashes = calls.flatMap((call) => clashesOf(call.arguments.map((argument) => valuesOf(argument))).map((clash) => `${whereIs(call)}: ${clash}`));
    expect(clashes).toEqual([]);
  });

  it("is never merged for a page: the package is for this test alone", () => {
    expect(sources.filter((file) => file.text.includes("tailwind-merge")).map((file) => path.relative(root, file.fileName))).toEqual([]);
    const { dependencies } = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")) as { dependencies: Record<string, string> };
    expect(Object.keys(dependencies)).not.toContain("tailwind-merge");
  });
});
