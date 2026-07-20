import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { Quote, QuoteItem } from "@/types";
import { QUOTE_ITEM_TYPE_LABELS, QUOTE_STATUS_LABELS } from "@/lib/constants";
import { formatCurrency, formatDate } from "@/lib/format";
import {
  drawOrganizationHeader,
  loadLogoForPdf,
  type PdfOrganization,
} from "@/lib/pdf/org-header";

function itemTotal(item: QuoteItem) {
  return Number(item.quantity) * Number(item.unit_price);
}

export async function generateQuotePdf(params: {
  quote: Quote;
  items: QuoteItem[];
  organization: PdfOrganization;
}): Promise<void> {
  const { quote, items, organization } = params;
  const doc = new jsPDF();
  const margin = 14;

  const productsTotal = items
    .filter((i) => i.item_type !== "mao_de_obra")
    .reduce((sum, i) => sum + itemTotal(i), 0);
  const laborTotal = items
    .filter((i) => i.item_type === "mao_de_obra")
    .reduce((sum, i) => sum + itemTotal(i), 0);

  const logo = await loadLogoForPdf(organization.logo_url);
  let y = drawOrganizationHeader(doc, organization, logo, "Orçamento");

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text(quote.number, margin, y);
  y += 8;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(100);
  doc.text(quote.title, margin, y);
  y += 8;

  autoTable(doc, {
    startY: y,
    theme: "plain",
    styles: { fontSize: 10, cellPadding: 2 },
    body: [
      ["Cliente", quote.client?.name ?? "—"],
      ["Documento", quote.client?.document ?? "—"],
      ["Telefone", quote.client?.phone ?? "—"],
      ["Status", QUOTE_STATUS_LABELS[quote.status]],
      [
        "Validade",
        quote.valid_until ? formatDate(quote.valid_until) : "—",
      ],
      ["Emitido em", formatDate(quote.created_at)],
    ],
    columnStyles: {
      0: { fontStyle: "bold", cellWidth: 40 },
      1: { cellWidth: 140 },
    },
  });

  y =
    (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ??
    y + 40;
  y += 8;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text("Itens", margin, y);

  autoTable(doc, {
    startY: y + 4,
    head: [["Tipo", "Descrição", "Qtd", "Unitário", "Total"]],
    body: items.map((item) => [
      QUOTE_ITEM_TYPE_LABELS[item.item_type ?? "produto"],
      item.description,
      String(item.quantity),
      formatCurrency(Number(item.unit_price)),
      formatCurrency(itemTotal(item)),
    ]),
    theme: "striped",
    headStyles: { fillColor: [37, 99, 235] },
    styles: { fontSize: 9 },
    columnStyles: {
      0: { cellWidth: 28 },
      1: { cellWidth: 62 },
      2: { cellWidth: 18, halign: "right" },
      3: { cellWidth: 32, halign: "right" },
      4: { cellWidth: 32, halign: "right" },
    },
  });

  y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;

  autoTable(doc, {
    startY: y,
    theme: "plain",
    styles: { fontSize: 10, cellPadding: 2 },
    body: [
      ["Produtos", formatCurrency(productsTotal)],
      ["Mão de obra", formatCurrency(laborTotal)],
      ["Subtotal", formatCurrency(Number(quote.subtotal))],
      ["Desconto", formatCurrency(Number(quote.discount_amount))],
      ["Total", formatCurrency(Number(quote.total))],
    ],
    columnStyles: {
      0: { fontStyle: "bold", cellWidth: 40, halign: "right" },
      1: { cellWidth: 40, halign: "right", fontStyle: "bold" },
    },
    margin: { left: 116 },
  });

  y =
    (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ??
    y + 20;
  y += 8;

  if (quote.notes) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text("Observações", margin, y);
    y += 6;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(60);
    const lines = doc.splitTextToSize(quote.notes, 180);
    doc.text(lines, margin, y);
  }

  const orgName = organization.name?.trim() || "Organização";
  doc.setFontSize(8);
  doc.setTextColor(150);
  doc.text(
    `Gerado em ${new Date().toLocaleString("pt-BR")} · ${orgName}`,
    margin,
    285,
  );

  doc.save(`${quote.number}.pdf`);
}
