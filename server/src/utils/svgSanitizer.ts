// ==========================================
// Allowlist sanitiser for AI-generated tile SVGs
// ==========================================

const MAX_TILE_SVG_LENGTH = 3000;

const ALLOWED_ELEMENTS = new Set(['svg', 'g', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon']);

const ALLOWED_ATTRIBUTES = new Set([
  'xmlns',
  'viewBox',
  'd',
  'x',
  'y',
  'x1',
  'y1',
  'x2',
  'y2',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'width',
  'height',
  'points',
  'fill',
  'fill-rule',
  'fill-opacity',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-opacity',
  'opacity',
  'transform',
]);

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const TAG_PATTERN = /<\/?([a-zA-Z][\w:-]*)([^<>]*)>/g;
const ATTRIBUTE_PATTERN = /([\w:-]+)\s*=\s*("[^"]*"|'[^']*')/g;
// Attribute values may only hold plain drawing data: no url(), scripts or entities
const UNSAFE_VALUE_PATTERN = /url\s*\(|javascript:|data:|&|</i;

/**
 * Returns the SVG when it only uses basic shapes and presentation attributes, otherwise null.
 * Anything else (scripts, styles, links, images, text, comments, event handlers) rejects the whole SVG.
 */
export function sanitizeTileSvg(raw: string): string | null {
  const svg = raw.trim().replace(/^<\?xml[^>]*\?>\s*/i, '');

  if (svg.length === 0 || svg.length > MAX_TILE_SVG_LENGTH) return null;
  if (!/^<svg[\s>]/i.test(svg) || !/<\/svg>$/i.test(svg)) return null;

  // Text nodes and comments are not allowed, so nothing may remain once the tags are removed
  if (svg.replace(TAG_PATTERN, '').trim() !== '') return null;

  for (const tag of svg.matchAll(TAG_PATTERN)) {
    const elementName = tag[1].toLowerCase();
    if (!ALLOWED_ELEMENTS.has(elementName)) return null;

    const attributeText = tag[2];
    for (const attribute of attributeText.matchAll(ATTRIBUTE_PATTERN)) {
      if (!ALLOWED_ATTRIBUTES.has(attribute[1])) return null;
      if (UNSAFE_VALUE_PATTERN.test(attribute[2].slice(1, -1))) return null;
    }

    // Anything left besides the attributes and a self-closing slash is malformed
    if (attributeText.replace(ATTRIBUTE_PATTERN, '').replace('/', '').trim() !== '') return null;
  }

  // An SVG loaded as an image needs its namespace
  if (!/^<svg[^>]*\sxmlns\s*=/i.test(svg)) {
    return svg.replace(/^<svg/i, `<svg xmlns="${SVG_NAMESPACE}"`);
  }

  return svg;
}
