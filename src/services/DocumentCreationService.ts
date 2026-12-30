import type { DocumentStructuredData } from "../types/skydive";

export function parseTextToDocumentData(
  title: string,
  content: string
): DocumentStructuredData {
  const lines = content.split(/\r?\n/);
  const sections: Array<{ heading?: string; body: string }> = [];
  let currentHeading: string | undefined;
  let currentBody: string[] = [];

  const flush = () => {
    const body = currentBody.join("\n").trim();
    if (currentHeading || body) {
      sections.push({ heading: currentHeading, body });
    }
    currentBody = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^#{1,3}\s+/.test(trimmed)) {
      flush();
      currentHeading = trimmed.replace(/^#{1,3}\s+/, "");
    } else {
      currentBody.push(line);
    }
  }
  flush();

  if (sections.length === 0) {
    sections.push({ body: content });
  }

  return {
    kind: "document",
    title: title.replace(/\.[^.]+$/, ""),
    sections,
  };
}

export function documentDataToMarkdown(data: DocumentStructuredData): string {
  const parts: string[] = [];
  if (data.title) {
    parts.push(`# ${data.title}`);
  }
  if (data.subtitle) {
    parts.push(`_${data.subtitle}_`);
  }
  for (const sec of data.sections) {
    if (sec.heading) {
      parts.push(`\n## ${sec.heading}`);
    }
    if (sec.body) {
      parts.push(sec.body);
    }
  }
  return parts.join("\n\n").trim();
}

export async function generateDocxBlob(
  title: string,
  content: string,
  structured?: DocumentStructuredData
): Promise<Blob> {
  const { Document, HeadingLevel, Packer, Paragraph, TextRun } = await import("docx");
  const docData = structured || parseTextToDocumentData(title, content);
  const children: InstanceType<typeof Paragraph>[] = [
    new Paragraph({
      text: docData.title || title,
      heading: HeadingLevel.TITLE,
      spacing: { after: 200 },
    }),
  ];

  if (docData.subtitle) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: docData.subtitle,
            italics: true,
            color: "525252",
            size: 22,
          }),
        ],
        spacing: { after: 260 },
      })
    );
  }

  for (const section of docData.sections) {
    if (section.heading) {
      children.push(
        new Paragraph({
          text: section.heading,
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 240, after: 120 },
        })
      );
    }
    const paragraphs = section.body.split(/\n{2,}/);
    for (const para of paragraphs) {
      const lines = para.split(/\n/);
      children.push(
        new Paragraph({
          children: lines.flatMap((line, idx) =>
            idx === 0
              ? [new TextRun({ text: line, size: 22 })]
              : [new TextRun({ text: line, break: 1, size: 22 })]
          ),
          spacing: { after: 140 },
        })
      );
    }
  }

  const doc = new Document({
    sections: [{ properties: {}, children }],
  });

  return Packer.toBlob(doc);
}

export async function generatePdfBlob(
  title: string,
  content: string,
  structured?: DocumentStructuredData
): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const docData = structured || parseTextToDocumentData(title, content);
  const pdf = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 52;
  const maxWidth = pageWidth - margin * 2;
  let y = 64;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - margin) {
      pdf.addPage();
      y = 60;
    }
  };

  // Header rule
  pdf.setFillColor(23, 23, 23);
  pdf.rect(margin, 38, maxWidth, 2, "F");

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(18);
  pdf.setTextColor(23, 23, 23);
  const titleLines = pdf.splitTextToSize(docData.title || title, maxWidth) as string[];
  for (const line of titleLines) {
    ensureSpace(24);
    pdf.text(line, margin, y);
    y += 22;
  }

  if (docData.subtitle) {
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(11);
    pdf.setTextColor(115, 115, 115);
    const subLines = pdf.splitTextToSize(docData.subtitle, maxWidth) as string[];
    for (const line of subLines) {
      ensureSpace(16);
      pdf.text(line, margin, y);
      y += 16;
    }
  }

  y += 10;

  for (const section of docData.sections) {
    if (section.heading) {
      ensureSpace(28);
      y += 8;
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(13);
      pdf.setTextColor(23, 23, 23);
      const headingLines = pdf.splitTextToSize(section.heading, maxWidth) as string[];
      for (const line of headingLines) {
        ensureSpace(18);
        pdf.text(line, margin, y);
        y += 18;
      }
      y += 2;
    }

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(10.5);
    pdf.setTextColor(38, 38, 38);
    const bodyLines = pdf.splitTextToSize(section.body || "", maxWidth) as string[];
    for (const line of bodyLines) {
      ensureSpace(15);
      pdf.text(line, margin, y);
      y += 15;
    }
    y += 8;
  }

  return pdf.output("blob");
}

export function generateDocumentTextBlob(
  ext: "txt" | "md" | "html",
  content: string,
  title: string
): Blob {
  if (ext === "html") {
    const wrapped = content.trim().toLowerCase().startsWith("<!doctype") ||
      content.trim().toLowerCase().startsWith("<html")
      ? content
      : `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title.replace(/[<>]/g, "")}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #F5F5F5; color: #171717; max-width: 760px; margin: 40px auto; padding: 32px; border: 1px solid #E5E5E5; background-color: #FFFFFF; line-height: 1.6; }
    h1, h2, h3 { color: #000000; }
    pre { background: #F5F5F5; padding: 12px; overflow-x: auto; border: 1px solid #E5E5E5; }
  </style>
</head>
<body>
${content}
</body>
</html>`;
    return new Blob([wrapped], { type: "text/html;charset=utf-8" });
  }
  const mime = ext === "md" ? "text/markdown;charset=utf-8" : "text/plain;charset=utf-8";
  return new Blob([content], { type: mime });
}
