/** Markdown table rendering from JSON records or arrays. */

export type Alignment = "left" | "right" | "center" | "auto";

function cellText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function escapeCell(text: string): string {
  return text.replace(/\r?\n/g, "<br>").replace(/\|/g, "\\|").trim();
}

function isNumericColumn(rows: string[][], index: number): boolean {
  const present = rows.map((row) => row[index]).filter((value) => value !== "");
  if (present.length === 0) return false;
  return present.every((value) => /^-?[\d,٬.\u066B]+%?$/.test(value.replace(/\s/g, "")));
}

export interface TableResult {
  markdown: string;
  columns: string[];
  rows: number;
  alignments: string[];
}

/**
 * Render records (or arrays of arrays) as a GitHub Markdown table, escaping
 * pipes and newlines and sizing every column to its widest cell. Arabic cells
 * are padded by character count, which is what Markdown readers use.
 */
export function markdownTable(
  input: unknown,
  options: { columns?: string[]; align?: Alignment | Alignment[]; maxWidth?: number } = {},
): TableResult {
  if (!Array.isArray(input) || input.length === 0) throw new Error("rows must be a non-empty array of objects or arrays");
  const maxWidth = options.maxWidth ?? 0;
  let columns: string[];
  let matrix: string[][];

  if (Array.isArray(input[0])) {
    matrix = (input as unknown[][]).map((row) => row.map((cell) => cellText(cell)));
    columns = options.columns ?? matrix[0].map((_, index) => `col${index + 1}`);
  } else {
    const records = input as Array<Record<string, unknown>>;
    columns = options.columns ?? [...new Set(records.flatMap((record) => Object.keys(record ?? {})))];
    matrix = records.map((record) => columns.map((column) => cellText((record ?? {})[column])));
  }

  const clipped = matrix.map((row) => row.map((cell) => (maxWidth > 0 && cell.length > maxWidth ? `${cell.slice(0, Math.max(1, maxWidth - 1))}…` : escapeCell(cell))));
  const widths = columns.map((column, index) =>
    Math.max(column.length, ...clipped.map((row) => (row[index] ?? "").length)),
  );

  const alignList: Alignment[] = columns.map((_, index) => {
    if (Array.isArray(options.align)) return options.align[index] ?? "left";
    if (options.align && options.align !== "auto") return options.align;
    return isNumericColumn(clipped, index) ? "right" : "left";
  });

  const pad = (text: string, width: number, alignment: Alignment): string => {
    if (alignment === "right") return text.padStart(width);
    if (alignment === "center") {
      const total = width - text.length;
      const left = Math.floor(total / 2);
      return `${" ".repeat(left)}${text}${" ".repeat(total - left)}`;
    }
    return text.padEnd(width);
  };

  const header = `| ${columns.map((column, index) => pad(column, widths[index], alignList[index])).join(" | ")} |`;
  const divider = `| ${widths
    .map((width, index) => {
      const alignment = alignList[index];
      if (alignment === "right") return `${"-".repeat(Math.max(3, width - 1))}:`;
      if (alignment === "center") return `:${"-".repeat(Math.max(3, width - 2))}:`;
      return "-".repeat(Math.max(3, width));
    })
    .join(" | ")} |`;
  const body = clipped.map((row) => `| ${columns.map((column, index) => pad(row[index] ?? "", widths[index], alignList[index])).join(" | ")} |`);

  return { markdown: [header, divider, ...body].join("\n"), columns, rows: matrix.length, alignments: alignList };
}
