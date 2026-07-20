import type { jsPDF } from "jspdf";

export type PdfOrganization = {
  name: string;
  document?: string | null;
  phone?: string | null;
  email?: string | null;
  logo_url?: string | null;
};

export type PdfLogo = {
  dataUrl: string;
  format: "PNG" | "JPEG";
};

/** Carrega logo pública para uso no jsPDF (PNG/JPEG; SVG via canvas). */
export async function loadLogoForPdf(url: string | null | undefined): Promise<PdfLogo | null> {
  if (!url) return null;

  try {
    const cleanUrl = url.split("?")[0] ?? url;
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) return null;
    const blob = await res.blob();
    const type = blob.type || inferMimeFromUrl(cleanUrl);

    if (type.includes("svg")) {
      return await svgBlobToPng(blob);
    }

    const dataUrl = await blobToDataUrl(blob);
    const format: "PNG" | "JPEG" = type.includes("png") ? "PNG" : "JPEG";
    return { dataUrl, format };
  } catch {
    return null;
  }
}

function inferMimeFromUrl(url: string) {
  const lower = url.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".svg")) return "image/svg+xml";
  return "image/jpeg";
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function svgBlobToPng(blob: Blob): Promise<PdfLogo | null> {
  try {
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.crossOrigin = "anonymous";
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Falha ao carregar SVG"));
      img.src = objectUrl;
    });

    const w = Math.max(img.naturalWidth || 240, 120);
    const h = Math.max(img.naturalHeight || 80, 40);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      URL.revokeObjectURL(objectUrl);
      return null;
    }
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    URL.revokeObjectURL(objectUrl);

    return { dataUrl: canvas.toDataURL("image/png"), format: "PNG" };
  } catch {
    return null;
  }
}

/**
 * Desenha cabeçalho institucional da organização.
 * Retorna a coordenada Y abaixo do cabeçalho.
 */
export function drawOrganizationHeader(
  doc: jsPDF,
  org: PdfOrganization,
  logo: PdfLogo | null,
  subtitle = "Ordem de Serviço",
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const headerH = 32;
  const margin = 14;

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, headerH, "F");

  let textX = margin;

  if (logo) {
    try {
      // Caixa clara atrás da logo para contraste
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(margin - 1, 5, 24, 22, 2, 2, "F");
      doc.addImage(logo.dataUrl, logo.format, margin, 6, 22, 20, undefined, "FAST");
      textX = margin + 28;
    } catch {
      // segue só com texto
    }
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  const name = org.name?.trim() || "Organização";
  doc.text(name, textX, 13);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(191, 219, 254);
  doc.text(subtitle, textX, 20);

  const meta: string[] = [];
  if (org.document) meta.push(org.document);
  if (org.phone) meta.push(org.phone);
  if (org.email) meta.push(org.email);

  if (meta.length > 0) {
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(meta.join(" · "), textX, 27, {
      maxWidth: pageWidth - textX - margin,
    });
  }

  return headerH + 10;
}
