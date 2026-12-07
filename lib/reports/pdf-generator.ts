function escapePdfText(text: string): string {
  // Replace INR symbol with "INR " for standard Type1 Helvetica encoding compatibility
  const ascii = text
    .replace(/₹/g, "INR ")
    .replace(/[^\x20-\x7E]/g, " ");
  return ascii
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

/**
 * Generates a valid single- or multi-page PDF 1.4 binary buffer using standard Helvetica fonts.
 * Zero external dependencies and works in any Node.js/Next.js API route.
 */
export function buildSimplePdfBuffer(lines: string[]): Buffer {
  const pageWidth = 595.28; // A4
  const pageHeight = 841.89;
  const marginLeft = 48;
  const startY = 790;
  const lineHeight = 14;
  const maxLinesPerPage = 50;

  const pages: string[][] = [];
  for (let i = 0; i < lines.length; i += maxLinesPerPage) {
    pages.push(lines.slice(i, i + maxLinesPerPage));
  }
  if (pages.length === 0) pages.push(["QuoteWise Report"]);

  const objects: string[] = [];
  // 1: Catalog, 2: Pages, 3: Font Regular, 4: Font Bold
  objects.push("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj");

  const pageObjNums: number[] = [];
  const contentStartObj = 5;
  pages.forEach((_, idx) => {
    pageObjNums.push(contentStartObj + idx * 2);
  });

  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjNums
      .map((n) => `${n} 0 R`)
      .join(" ")}] /Count ${pages.length} >>\nendobj`
  );
  objects.push(
    "3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj"
  );
  objects.push(
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj"
  );

  pages.forEach((pageLines, idx) => {
    const pageObjNum = contentStartObj + idx * 2;
    const streamObjNum = pageObjNum + 1;

    const streamOps: string[] = ["BT"];
    pageLines.forEach((rawLine, lineIdx) => {
      const y = startY - lineIdx * lineHeight;
      const isHeading =
        rawLine.startsWith("# ") ||
        rawLine.startsWith("## ") ||
        rawLine.startsWith("QuoteWise");
      const cleanLine = rawLine.replace(/^#{1,3}\s+/, "").slice(0, 95);
      const font = isHeading ? "/F2 12 Tf" : "/F1 9.5 Tf";
      streamOps.push(
        `${font} 1 0 0 1 ${marginLeft} ${y.toFixed(2)} Tm (${escapePdfText(
          cleanLine
        )}) Tj`
      );
    });
    streamOps.push("ET");

    const streamContent = streamOps.join("\n");
    objects.push(
      `${pageObjNum} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${streamObjNum} 0 R >>\nendobj`
    );
    objects.push(
      `${streamObjNum} 0 obj\n<< /Length ${Buffer.byteLength(
        streamContent,
        "utf-8"
      )} >>\nstream\n${streamContent}\nendstream\nendobj`
    );
  });

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf-8"));
    pdf += obj + "\n";
  }

  const xrefOffset = Buffer.byteLength(pdf, "utf-8");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, "utf-8");
}
