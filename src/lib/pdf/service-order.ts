import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { ServiceOrder, ServiceOrderChecklistItem, ServiceOrderMaterial } from "@/types";
import {
  SERVICE_ORDER_PRIORITY_LABELS,
  SERVICE_ORDER_STATUS_LABELS,
} from "@/lib/constants";
import { formatCurrency, formatDateTime } from "@/lib/format";
import {
  drawOrganizationHeader,
  loadLogoForPdf,
  type PdfOrganization,
} from "@/lib/pdf/org-header";

export async function generateServiceOrderPdf(params: {
  order: ServiceOrder;
  checklist: ServiceOrderChecklistItem[];
  materials: ServiceOrderMaterial[];
  organization: PdfOrganization;
}): Promise<void> {
  const { order, checklist, materials, organization } = params;
  const doc = new jsPDF();
  const margin = 14;

  const logo = await loadLogoForPdf(organization.logo_url);
  let y = drawOrganizationHeader(doc, organization, logo, "Ordem de Serviço");

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text(order.number, margin, y);
  y += 8;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(100);
  doc.text(order.title, margin, y);
  y += 8;

  autoTable(doc, {
    startY: y,
    theme: "plain",
    styles: { fontSize: 10, cellPadding: 2 },
    body: [
      ["Cliente", order.client?.name ?? "—"],
      ["Status", SERVICE_ORDER_STATUS_LABELS[order.status]],
      [
        "Prioridade",
        SERVICE_ORDER_PRIORITY_LABELS[order.priority] ?? order.priority,
      ],
      ["Técnico", order.technician?.full_name ?? "Não atribuído"],
      ["Endereço", order.address ?? "—"],
      ["Agendada", order.scheduled_at ? formatDateTime(order.scheduled_at) : "—"],
      ["Início", order.started_at ? formatDateTime(order.started_at) : "—"],
      ["Conclusão", order.completed_at ? formatDateTime(order.completed_at) : "—"],
    ],
    columnStyles: {
      0: { fontStyle: "bold", cellWidth: 40 },
      1: { cellWidth: 140 },
    },
  });

  y = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 40;
  y += 8;

  if (order.description) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text("Descrição", margin, y);
    y += 6;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(60);
    const lines = doc.splitTextToSize(order.description, 180);
    doc.text(lines, margin, y);
    y += lines.length * 5 + 6;
  }

  if (checklist.length > 0) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text("Checklist", margin, y);
    autoTable(doc, {
      startY: y + 4,
      head: [["Item", "Situação"]],
      body: checklist.map((c) => [c.label, c.checked ? "Concluído" : "Pendente"]),
      theme: "striped",
      headStyles: { fillColor: [37, 99, 235] },
      styles: { fontSize: 9 },
    });
    y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  }

  if (materials.length > 0) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text("Materiais", margin, y);
    autoTable(doc, {
      startY: y + 4,
      head: [["Material", "Qtd", "Custo"]],
      body: materials.map((m) => [
        m.name,
        String(m.quantity),
        formatCurrency(Number(m.unit_cost) * Number(m.quantity)),
      ]),
      theme: "striped",
      headStyles: { fillColor: [37, 99, 235] },
      styles: { fontSize: 9 },
    });
    y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  }

  if (order.signature_url) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text("Assinatura do responsável: coletada no sistema", margin, y);
  }

  const orgName = organization.name?.trim() || "Organização";
  doc.setFontSize(8);
  doc.setTextColor(150);
  doc.text(
    `Gerado em ${new Date().toLocaleString("pt-BR")} · ${orgName}`,
    margin,
    285,
  );

  doc.save(`${order.number}.pdf`);
}
