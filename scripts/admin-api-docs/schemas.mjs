/**
 * Reads the admin DTOs (types/admin.ts, types/admin-ops.ts,
 * types/admin-exports.ts, config/admin-permissions.ts) with the TypeScript
 * compiler and turns every exported, non-generic type into a JSON Schema
 * (OpenAPI 3.1). The documentation therefore follows the frontend's types.
 */
import { join } from "node:path";
import ts from "typescript";

const SOURCES = ["types/admin.ts", "types/admin-ops.ts", "types/admin-exports.ts", "config/admin-permissions.ts", "types/auth/index.ts"];

export function readSchemas(root, sources = SOURCES) {
  const files = sources.map((file) => join(root, file));
  const program = ts.createProgram(files, {
    strict: true,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    baseUrl: root,
    paths: { "@/*": ["./*"] },
    skipLibCheck: true,
    noEmit: true,
  });
  const checker = program.getTypeChecker();
  const norm = (file) => file.split(String.fromCharCode(92)).join("/").toLowerCase();
  const ours = new Set(files.map(norm));
  const isOurs = (decl) => decl && ours.has(norm(decl.getSourceFile().fileName));
  const named = new Map();
  const schemas = {};

  for (const file of files) {
    const source = program.getSourceFile(file);
    const moduleSymbol = source && checker.getSymbolAtLocation(source);
    if (!moduleSymbol) continue;
    for (const symbol of checker.getExportsOfModule(moduleSymbol)) {
      const decl = symbol.declarations?.[0];
      if (!decl || !(ts.isInterfaceDeclaration(decl) || ts.isTypeAliasDeclaration(decl))) continue;
      if (decl.typeParameters?.length) continue;
      named.set(symbol.name, symbol);
    }
  }

  const nameOf = (type) => {
    const alias = type.aliasSymbol;
    if (alias && named.get(alias.name) === alias && !type.aliasTypeArguments?.length) return alias.name;
    const symbol = type.getSymbol();
    if (symbol && named.get(symbol.name) === symbol && (symbol.flags & ts.SymbolFlags.Interface)) return symbol.name;
    return null;
  };

  const docOf = (symbol) => ts.displayPartsToString(symbol.getDocumentationComment(checker)).trim();

  function convert(type, depth, top) {
    if (depth > 12) return {};
    const ref = top ? null : nameOf(type);
    if (ref) return { $ref: `#/components/schemas/${ref}` };
    const flags = type.flags;
    if (flags & ts.TypeFlags.Any || flags & ts.TypeFlags.Unknown) return {};
    if (flags & ts.TypeFlags.Null) return { type: "null" };
    if (flags & ts.TypeFlags.StringLiteral) return { type: "string", const: type.value };
    if (flags & ts.TypeFlags.NumberLiteral) return { type: "number", const: type.value };
    if (flags & ts.TypeFlags.BooleanLiteral) return { type: "boolean" };
    if (flags & ts.TypeFlags.String) return { type: "string" };
    if (flags & ts.TypeFlags.Number) return { type: "number" };
    if (flags & ts.TypeFlags.Boolean) return { type: "boolean" };
    if (type.isIntersection()) {
      const text = checker.typeToString(type);
      if (type.types.some((part) => part.flags & ts.TypeFlags.String)) {
        if (/isoDateBrand\]: "month"/.test(text) || /IsoMonth/.test(text)) return { type: "string", pattern: "^[0-9]{4}-[0-9]{2}$",description: "Month, YYYY-MM" };
        return { type: "string", format: "date", description: "Date, YYYY-MM-DD (Asia/Dhaka business date)" };
      }
      return { allOf: type.types.map((part) => convert(part, depth + 1, false)) };
    }
    if (type.isUnion()) {
      const parts = type.types.filter((part) => !(part.flags & ts.TypeFlags.Undefined));
      const nullable = parts.some((part) => part.flags & ts.TypeFlags.Null);
      const rest = parts.filter((part) => !(part.flags & ts.TypeFlags.Null));
      if (rest.length && rest.every((part) => part.flags & ts.TypeFlags.BooleanLiteral)) return nullable ? { type: ["boolean", "null"] } : { type: "boolean" };
      if (rest.length && rest.every((part) => part.flags & ts.TypeFlags.StringLiteral)) {
        const values = rest.map((part) => part.value);
        return nullable ? { type: ["string", "null"], enum: [...values, null] } : { type: "string", enum: values };
      }
      if (rest.length && rest.every((part) => part.flags & ts.TypeFlags.NumberLiteral)) {
        const values = rest.map((part) => part.value);
        return nullable ? { type: ["integer", "null"], enum: [...values, null] } : { type: "integer", enum: values };
      }
      const options = rest.map((part) => convert(part, depth + 1, false));
      if (nullable) options.push({ type: "null" });
      if (options.length === 1) return options[0];
      return { anyOf: options };
    }
    if (checker.isArrayType(type) || checker.isTupleType(type)) {
      const [item] = checker.getTypeArguments(type);
      return { type: "array", items: item ? convert(item, depth + 1, false) : {} };
    }
    if (flags & ts.TypeFlags.Object) {
      const index = checker.getIndexInfosOfType(type)[0];
      const props = checker.getPropertiesOfType(type);
      const schema = { type: "object" };
      if (props.length) {
        schema.properties = {};
        const required = [];
        for (const prop of props) {
          const propType = checker.getTypeOfSymbol(prop);
          if (checker.getSignaturesOfType(propType, ts.SignatureKind.Call).length) continue;
          const converted = convert(propType, depth + 1, false);
          const doc = docOf(prop);
          schema.properties[prop.name] = doc && !converted.$ref ? { ...converted, description: doc } : converted;
          if (!(prop.flags & ts.SymbolFlags.Optional)) required.push(prop.name);
        }
        if (required.length) schema.required = required;
        schema.additionalProperties = false;
      }
      if (index) schema.additionalProperties = convert(index.type, depth + 1, false);
      return schema;
    }
    return {};
  }

  for (const [name, symbol] of named) {
    const decl = symbol.declarations[0];
    if (!isOurs(decl)) continue;
    const type = checker.getDeclaredTypeOfSymbol(symbol);
    const schema = convert(type, 0, true);
    const doc = docOf(symbol);
    schemas[name] = doc ? { ...schema, description: doc } : schema;
  }

  // Constant lists (`as const` arrays) become enums too, e.g. ADMIN_PERMISSIONS → AdminPermission.
  return schemas;
}
