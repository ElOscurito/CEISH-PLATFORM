import html2canvas from "html2canvas";
import { Document, HeadingLevel, ImageRun, Packer, Paragraph } from "docx";
import type { Note } from "./AnnotatedDocument";

export async function downloadMarkedReport(
  pages: HTMLElement[],
  notes: Note[],
  title: string,
) {
  const children = [
    new Paragraph({
      text: "CEISH · Informe de observaciones",
      heading: HeadingLevel.TITLE,
    }),
    new Paragraph(title),
  ];
  await document.fonts.ready;
  for (const [index, note] of notes.entries()) {
    const page = pages[note.page_number - 1];
    if (!page)
      throw new Error("No se pudo localizar la página " + note.page_number);
    const { width, height } = page.getBoundingClientRect();
    const box = note.bounding_box;
    const x = (width * box.x) / 100,
      y = (height * box.y) / 100;
    const w = (width * box.width) / 100,
      h = (height * box.height) / 100;
    const left = Math.max(0, Math.floor(x - 90)),
      top = Math.max(0, Math.floor(y - 60));
    const cropWidth = Math.ceil(Math.min(width, x + w + 90) - left);
    const cropHeight = Math.ceil(Math.min(height, y + h + 60) - top);
    const scale = Math.min(2, 3500 / Math.max(cropWidth, cropHeight));
    const image = await html2canvas(page, {
      x: left,
      y: top,
      width: cropWidth,
      height: cropHeight,
      scale,
      backgroundColor: "#ffffff",
      logging: false,
      ignoreElements: (el) => el.classList.contains("annotation-layer"),
      onclone: (_, clone) => {
        for (
          let parent = clone.parentElement;
          parent;
          parent = parent.parentElement
        ) {
          parent.style.overflow = "visible";
        }
      },
    });
    const ctx = image.getContext("2d");
    if (!ctx) throw new Error("No se pudo dibujar la marca.");
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.strokeStyle = { minor: "#13795b", medium: "#976400", major: "#b42318" }[
      note.severity
    ];
    ctx.fillStyle = ctx.strokeStyle + "33";
    ctx.fillRect(x - left, y - top, w, h);
    ctx.lineWidth = 2;
    ctx.strokeRect(x - left, y - top, w, h);
    const level = { minor: "Menor", medium: "Moderada", major: "Crítica" }[
      note.severity
    ];
    const ratio = Math.min(1, 580 / cropWidth, 660 / cropHeight);
    const blob = await new Promise<Blob>((resolve, reject) =>
      image.toBlob(
        (b) =>
          b ? resolve(b) : reject(new Error("No se pudo guardar la imagen.")),
        "image/png",
      ),
    );
    children.push(
      new Paragraph({
        text:
          "Observación " +
          (index + 1) +
          " · Página " +
          note.page_number +
          " · " +
          level,
        heading: HeadingLevel.HEADING_2,
      }),
      new Paragraph(note.annotation_text),
      new Paragraph({
        children: [
          new ImageRun({
            type: "png",
            data: await blob.arrayBuffer(),
            transformation: {
              width: Math.round(cropWidth * ratio),
              height: Math.round(cropHeight * ratio),
            },
          }),
        ],
      }),
    );
  }
  if (!notes.length)
    children.push(new Paragraph("Sin observaciones visuales."));
  const url = URL.createObjectURL(
    await Packer.toBlob(new Document({ sections: [{ children }] })),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "Informe-de-observaciones-con-marcas.docx";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
