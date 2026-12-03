import AdmZip from "adm-zip";
import { Prisma } from "@prisma/client";

export interface Note {
  id: string;
  page_number: number;
  bounding_box: { x: number; y: number; width: number; height: number };
  annotation_text: string;
  severity: "minor" | "medium" | "major";
}

export function notesFor(tx: Prisma.TransactionClient, submission: string) {
  return tx.$queryRaw<
    Note[]
  >`SELECT id,page_number,bounding_box,annotation_text,severity
    FROM ext_visual_annotations WHERE submission_id=${submission}::uuid ORDER BY page_number,created_at,id`;
}

export async function generateReport(
  tx: Prisma.TransactionClient,
  submission: string,
) {
  const item = await tx.submission.findUniqueOrThrow({
    where: { id: submission },
  });
  if (!item.documentName.toLowerCase().endsWith(".docx")) return;
  const notes = await notesFor(tx, submission);
  const lines = [
    "CEISH · Informe de observaciones",
    item.researchCode + " · " + item.title,
    item.documentName,
  ];
  if (!notes.length) lines.push("Sin observaciones visuales.");
  notes.forEach((note, index) => {
    const box = note.bounding_box;
    const level = { minor: "Menor", medium: "Moderada", major: "Crítica" }[
      note.severity
    ];
    lines.push(
      `${index + 1}. Página ${note.page_number} · ${level}`,
      `Región (% de página): x ${box.x.toFixed(1)}, y ${box.y.toFixed(1)}, ancho ${box.width.toFixed(1)}, alto ${box.height.toFixed(1)}`,
      ...note.annotation_text.split(/\r?\n/),
    );
  });
  const zip = new AdmZip();
  const file = (name: string, xml: string) =>
    zip.addFile(name, Buffer.from(xml));
  file(
    "[Content_Types].xml",
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
  );
  file(
    "_rels/.rels",
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
  );
  const paragraphs = lines
    .map(
      (line) =>
        '<w:p><w:r><w:t xml:space="preserve">' +
        line
          .replace(
            /[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu,
            "",
          )
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;") +
        "</w:t></w:r></w:p>",
    )
    .join("");
  file(
    "word/document.xml",
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
      paragraphs +
      "</w:body></w:document>",
  );
  await tx.$executeRaw`INSERT INTO ext_visual_reports(submission_id,content) VALUES (${submission}::uuid,${zip.toBuffer()}) ON CONFLICT DO NOTHING`;
}
