/**
 * Lightweight, dependency-free Markdown to HTML converter tailored for
 * `@power-seo/content-analysis` scoring in browser and server environments.
 *
 * Preserves semantic HTML structures inspected by SEO checks:
 * headings (h1-h6), paragraphs, lists, links, images, bold/italic,
 * blockquotes, tables, and code blocks.
 */

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeAttr(url: string): string {
  return url
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function parseInline(raw: string): string {
  // Preserve inline HTML tags if the author already wrote any (e.g. <strong>, <a ...>)
  const htmlTokens: string[] = [];
  let text = raw.replace(
    /<\/?[a-zA-Z][a-zA-Z0-9-]*(?:\s[^<>]*?)?>/g,
    (match) => {
      const idx = htmlTokens.push(match) - 1;
      return `@@HTML_TOKEN_${idx}@@`;
    },
  );

  // Preserve inline code spans
  const codeTokens: string[] = [];
  text = text.replace(/`([^`]+)`/g, (_, code: string) => {
    const idx = codeTokens.push(`<code>${escapeHtml(code)}</code>`) - 1;
    return `@@CODE_TOKEN_${idx}@@`;
  });

  // Images: ![alt](src "title")
  text = text.replace(
    /!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g,
    (_, alt: string, src: string, title?: string) => {
      const titleAttr = title ? ` title="${escapeAttr(title)}"` : "";
      return `<img src="${escapeAttr(src)}" alt="${escapeAttr(alt)}"${titleAttr} />`;
    },
  );

  // Links: [text](href "title")
  text = text.replace(
    /\[([^\]]+)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g,
    (_, label: string, href: string, title?: string) => {
      const titleAttr = title ? ` title="${escapeAttr(title)}"` : "";
      return `<a href="${escapeAttr(href)}"${titleAttr}>${label}</a>`;
    },
  );

  // Bold & italic
  text = text.replace(/\*\*\*([^*]+)\*\*\*/g, "<strong><em>$1</em></strong>");
  text = text.replace(/___([^_]+)___/g, "<strong><em>$1</em></strong>");
  text = text.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  text = text.replace(/__([^_]+)__/g, "<strong>$1</strong>");
  text = text.replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, "<em>$1</em>");
  text = text.replace(/(?<!_)_([^_\n]+)_(?!_)/g, "<em>$1</em>");
  text = text.replace(/~~([^~]+)~~/g, "<del>$1</del>");

  // Restore inline code and raw HTML tokens
  text = text.replace(/@@CODE_TOKEN_(\d+)@@/g, (_, i: string) => {
    return codeTokens[Number(i)] ?? "";
  });
  text = text.replace(/@@HTML_TOKEN_(\d+)@@/g, (_, i: string) => {
    return htmlTokens[Number(i)] ?? "";
  });

  return text;
}

export function looksLikeHtml(input: string): boolean {
  return /<(?:h[1-6]|p|div|section|article|ul|ol|li|table|blockquote|img|a)\b[^>]*>/i.test(
    input,
  );
}

export function markdownToHtml(markdown: string): string {
  if (!markdown?.trim()) return "";

  const normalized = markdown.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const lines = normalized.split("\n");
  const output: string[] = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? "";
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code blocks
    const fenceMatch = trimmed.match(/^(```|~~~)/);
    if (fenceMatch) {
      const fence = fenceMatch[1];
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !(lines[i] ?? "").trim().startsWith(fence)) {
        codeLines.push(lines[i] ?? "");
        i++;
      }
      i++; // Skip closing fence
      output.push(
        `<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`,
      );
      continue;
    }

    // Raw HTML block passthrough
    if (
      /^<\/?(?:div|section|article|table|thead|tbody|tr|td|th|h[1-6]|p|ul|ol|li|blockquote|figure|figcaption|details|summary|hr|br)\b/i.test(
        trimmed,
      )
    ) {
      output.push(line);
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      output.push("<hr />");
      i++;
      continue;
    }

    // ATX Headings (# through ######)
    const headingMatch = trimmed.match(/^(#{1,6})\s+(.+?)\s*#*$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const content = parseInline(headingMatch[2]);
      output.push(`<h${level}>${content}</h${level}>`);
      i++;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && (lines[i] ?? "").trim().startsWith(">")) {
        quoteLines.push((lines[i] ?? "").trim().replace(/^>\s?/, ""));
        i++;
      }
      output.push(
        `<blockquote><p>${parseInline(quoteLines.join(" "))}</p></blockquote>`,
      );
      continue;
    }

    // Markdown table (header | separator | rows)
    if (
      trimmed.includes("|") &&
      i + 1 < lines.length &&
      /^\s*\|?(?:\s*:?-+:?\s*\|)+\s*:?-+:?\s*\|?\s*$/.test(lines[i + 1] ?? "")
    ) {
      const parseCells = (row: string) =>
        row
          .trim()
          .replace(/^\||\|$/g, "")
          .split("|")
          .map((c) => parseInline(c.trim()));

      const headers = parseCells(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (
        i < lines.length &&
        (lines[i] ?? "").trim().includes("|") &&
        (lines[i] ?? "").trim().length > 0
      ) {
        rows.push(parseCells(lines[i] ?? ""));
        i++;
      }

      const thead = `<thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead>`;
      const tbody = `<tbody>${rows
        .map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`)
        .join("")}</tbody>`;
      output.push(`<table>${thead}${tbody}</table>`);
      continue;
    }

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i] ?? "")) {
        items.push(
          `<li>${parseInline((lines[i] ?? "").trim().replace(/^[-*+]\s+/, ""))}</li>`,
        );
        i++;
      }
      output.push(`<ul>${items.join("")}</ul>`);
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i] ?? "")) {
        items.push(
          `<li>${parseInline((lines[i] ?? "").trim().replace(/^\d+\.\s+/, ""))}</li>`,
        );
        i++;
      }
      output.push(`<ol>${items.join("")}</ol>`);
      continue;
    }

    // Paragraph (consume consecutive non-blank, non-block lines)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const next = (lines[i] ?? "").trim();
      if (
        !next ||
        /^#{1,6}\s+/.test(next) ||
        /^[-*+]\s+/.test(next) ||
        /^\d+\.\s+/.test(next) ||
        next.startsWith(">") ||
        /^(```|~~~)/.test(next) ||
        /^(?:-{3,}|\*{3,}|_{3,})$/.test(next)
      ) {
        break;
      }
      paraLines.push(next);
      i++;
    }

    if (paraLines.length > 0) {
      output.push(`<p>${parseInline(paraLines.join(" "))}</p>`);
    }
  }

  return output.join("\n");
}
