const ALLOWED_TAGS = new Set([
  "P",
  "BR",
  "STRONG",
  "B",
  "EM",
  "I",
  "U",
  "UL",
  "OL",
  "LI",
  "A",
  "H3",
  "H4",
  "BLOCKQUOTE",
  "CODE",
  "PRE",
  "SPAN",
  "DIV",
  "IMG",
]);

const ALLOWED_ATTRIBUTES: Record<string, Set<string>> = {
  A: new Set(["href", "target", "rel"]),
  IMG: new Set(["src", "alt", "width", "height"]),
};

const SAFE_IMAGE_SRC =
  /^(https?:\/\/|\/|data:image\/(?:png|jpe?g|gif|webp);base64,[a-z0-9+/=\s]+$)/i;

function sanitizeElement(element: Element | DocumentFragment): void {
  for (const child of Array.from(element.children)) {
    sanitizeElement(child);

    if (!ALLOWED_TAGS.has(child.tagName)) {
      child.replaceWith(...Array.from(child.childNodes));
      continue;
    }

    const allowed = ALLOWED_ATTRIBUTES[child.tagName];
    for (const attribute of Array.from(child.attributes)) {
      if (!allowed?.has(attribute.name.toLowerCase())) {
        child.removeAttribute(attribute.name);
      }
    }

    if (child.tagName === "A") {
      const href = child.getAttribute("href") ?? "";
      if (!/^(https?:|mailto:|#|\/)/i.test(href.trim())) {
        child.removeAttribute("href");
      } else {
        child.setAttribute("target", "_blank");
        child.setAttribute("rel", "noopener noreferrer");
      }
    }

    if (child.tagName === "IMG") {
      const src = (child.getAttribute("src") ?? "").trim();
      if (!SAFE_IMAGE_SRC.test(src)) child.removeAttribute("src");
    }
  }
}

/**
 * Removes scripts, styles, inline event handlers and unsupported markup from
 * editor output before it is stored, emailed or rendered as HTML.
 */
export function sanitizeHtml(html: string): string {
  if (!html) return "";

  if (typeof document === "undefined") {
    return html
      .replace(/<\s*(script|style)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, "")
      .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  }

  const template = document.createElement("template");
  template.innerHTML = html;
  sanitizeElement(template.content);
  return template.innerHTML;
}

/**
 * Converts editor HTML into readable plain text, keeping paragraph and list
 * boundaries so emails and previews do not run sentences together.
 */
export function htmlToText(html: string): string {
  if (!html) return "";

  const withBreaks = html
    .replace(/<\s*br\s*\/?\s*>/gi, "\n")
    .replace(/<\s*li[^>]*>/gi, "\n- ")
    .replace(/<\s*\/\s*li\s*>/gi, "")
    .replace(/<\s*\/\s*(ul|ol)\s*>/gi, "\n\n")
    .replace(/<\s*\/\s*(p|div|h3|h4|blockquote|pre)\s*>/gi, "\n\n");

  let raw: string;
  if (typeof document === "undefined") {
    raw = withBreaks.replace(/<[^>]+>/g, "");
  } else {
    const template = document.createElement("template");
    template.innerHTML = withBreaks;
    raw = template.content.textContent ?? "";
  }

  return raw
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t\u00a0]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/^\n+/, "")
    .replace(/\n+$/, "");
}

export function isRichTextEmpty(html: string): boolean {
  return htmlToText(html).length === 0;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
