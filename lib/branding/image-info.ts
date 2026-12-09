import type { BrandMimeType } from "@/types/branding";

/*
 * File checks for brand uploads in development (the mock service). The
 * backend repeats them and also sanitises SVG with an allow-list
 * (BRANDING_MEDIA_SECURITY.md). The type is decided by content, never by the
 * file name or the browser's Content-Type.
 */

export interface ImageInfo {
  mimeType: BrandMimeType;
  width: number;
  height: number;
}

export type ImageProblem = "file_type" | "svg_unsafe" | "file_dimensions";

function u32be(bytes: Uint8Array, offset: number): number {
  return ((bytes[offset] << 24) >>> 0) + (bytes[offset + 1] << 16) + (bytes[offset + 2] << 8) + bytes[offset + 3];
}

function u24le(bytes: Uint8Array, offset: number): number {
  return bytes[offset] + (bytes[offset + 1] << 8) + (bytes[offset + 2] << 16);
}

function png(bytes: Uint8Array): ImageInfo | null {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length < 24 || !signature.every((value, index) => bytes[index] === value)) return null;
  return { mimeType: "image/png", width: u32be(bytes, 16), height: u32be(bytes, 20) };
}

function webp(bytes: Uint8Array): ImageInfo | null {
  const ascii = (offset: number, text: string) => [...text].every((char, index) => bytes[offset + index] === char.charCodeAt(0));
  if (bytes.length < 30 || !ascii(0, "RIFF") || !ascii(8, "WEBP")) return null;
  if (ascii(12, "VP8X")) return { mimeType: "image/webp", width: u24le(bytes, 24) + 1, height: u24le(bytes, 27) + 1 };
  if (ascii(12, "VP8L")) {
    const bits = bytes[21] | (bytes[22] << 8) | (bytes[23] << 16) | (bytes[24] << 24);
    return { mimeType: "image/webp", width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  if (ascii(12, "VP8 ")) return { mimeType: "image/webp", width: (bytes[26] | (bytes[27] << 8)) & 0x3fff, height: (bytes[28] | (bytes[29] << 8)) & 0x3fff };
  return null;
}

/** Patterns that make an SVG unsafe to serve; the mock refuses them instead of cleaning them. */
const SVG_UNSAFE = [/<script/i, /\son[a-z]+\s*=/i, /javascript:/i, /<foreignObject/i, /<!ENTITY/i, /<!DOCTYPE/i, /<iframe|<embed|<object/i, /(?:xlink:)?href\s*=\s*["']\s*(?!#)[^"']/i, /url\(\s*["']?\s*(?!#)/i, /@import/i];

function svg(bytes: Uint8Array): ImageInfo | "svg_unsafe" | null {
  const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes.slice(0, 1_000_000)).replace(/^﻿/, "").trimStart();
  if (!/^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(text) && !/^<!DOCTYPE svg/i.test(text)) return null;
  if (SVG_UNSAFE.some((pattern) => pattern.test(text))) return "svg_unsafe";
  const root = text.match(/<svg\b[^>]*>/i)?.[0] ?? "";
  const attr = (name: string) => Number.parseFloat(root.match(new RegExp(`\\s${name}\\s*=\\s*["']\\s*([\\d.]+)`, "i"))?.[1] ?? "");
  const box = root.match(/viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
  const width = attr("width") || Number.parseFloat(box?.[1] ?? "");
  const height = attr("height") || Number.parseFloat(box?.[2] ?? "");
  if (!width || !height) return { mimeType: "image/svg+xml", width: 0, height: 0 };
  return { mimeType: "image/svg+xml", width: Math.round(width), height: Math.round(height) };
}

/** The file's real type and size, or why it was refused. */
export function inspectImage(bytes: Uint8Array): ImageInfo | ImageProblem {
  const raster = png(bytes) ?? webp(bytes);
  if (raster) return raster;
  const vector = svg(bytes);
  if (vector === "svg_unsafe") return "svg_unsafe";
  return vector ?? "file_type";
}
