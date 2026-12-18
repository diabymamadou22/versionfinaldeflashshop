import { jsPDF } from 'jspdf';
import { ParametresBoutique, SessionCaisse } from '../types';
import { formatDateHeure, formatPrix } from '../utils/format';

/**
 * Génère et télécharge un Rapport Z (PDF 80mm thermique ou A4).
 */
export function telechargerZReportPdf(
  shift: SessionCaisse,
  parametres: ParametresBoutique,
  format: 'ticket_80' | 'a4' = 'a4'
): void {
  const devise = parametres.devise || 'FCFA';
  const expected = shift.expectedCash ?? shift.openingFloat;
  const counted = shift.countedCash ?? 0;
  const variance = shift.variance ?? counted - expected;
  const ecartLabel =
    variance === 0 ? 'Équilibrée' : variance > 0 ? 'Excédent' : 'Manquant';

  if (format === 'ticket_80') {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [80, 175] });
    let y = 9;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(parametres.nomBoutique || 'FLASH-SHOP', 40, y, { align: 'center' });
    y += 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text('RAPPORT Z — CLÔTURE DE CAISSE', 40, y, { align: 'center' });
    y += 5;
    doc.line(5, y, 75, y);
    y += 4.5;

    const ligne = (label: string, val: string, bold = false) => {
      doc.setFont('helvetica', bold ? 'bold' : 'normal');
      doc.setFontSize(bold ? 8.5 : 7.8);
      doc.text(label, 5, y);
      doc.text(val, 75, y, { align: 'right' });
      y += 4.2;
    };

    ligne('Caissier', shift.cashierName);
    if (shift.deviceLabel) ligne('Poste', shift.deviceLabel);
    ligne('Ouverture', formatDateHeure(shift.openedAt));
    if (shift.closedAt) ligne('Clôture', formatDateHeure(shift.closedAt));
    ligne('Ventes validées', String(shift.salesCount ?? 0));
    y += 1.5;
    doc.line(5, y, 75, y);
    y += 4.5;

    ligne('Fond initial', formatPrix(shift.openingFloat, devise));
    ligne('Ventes Espèces', formatPrix(shift.salesCash ?? 0, devise));
    ligne('Remb. crédits Esp.', formatPrix(shift.creditRepaymentsCash ?? 0, devise));
    ligne('Apports caisse', formatPrix(shift.cashIns ?? 0, devise));
    ligne('Dépenses tiroir', `-${formatPrix(shift.expensesCash ?? 0, devise)}`);
    y += 1;
    doc.line(5, y, 75, y);
    y += 4.5;

    ligne('Espèces attendues', formatPrix(expected, devise), true);
    ligne('Espèces comptées', formatPrix(counted, devise), true);
    ligne(
      `Écart (${ecartLabel})`,
      `${variance > 0 ? '+' : ''}${formatPrix(variance, devise)}`,
      true
    );
    y += 2;
    doc.line(5, y, 75, y);
    y += 4.5;

    ligne('Orange Money', formatPrix(shift.salesOrangeMoney ?? 0, devise));
    ligne('Moov Money', formatPrix(shift.salesMoovMoney ?? 0, devise));
    ligne('Carte bancaire', formatPrix(shift.salesCard ?? 0, devise));
    ligne('Ventes à crédit', formatPrix(shift.creditSalesTotal ?? 0, devise));

    if (shift.closingNote) {
      y += 2;
      doc.line(5, y, 75, y);
      y += 4.5;
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(7.3);
      const split = doc.splitTextToSize(`Note : ${shift.closingNote}`, 70);
      doc.text(split, 5, y);
    }

    doc.save(`rapport-z-${shift.id.slice(0, 14)}.pdf`);
    return;
  }

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  doc.setFillColor(10, 48, 114);
  doc.rect(0, 0, 210, 34, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(parametres.nomBoutique || 'FLASH-SHOP', 16, 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Rapport Z — Clôture de session de caisse', 16, 23);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`Session : ${shift.id}`, 194, 16, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(shift.status === 'closed' ? 'Clôturée (Immuable)' : 'Ouverte', 194, 23, {
    align: 'right',
  });

  doc.setTextColor(15, 23, 42);
  let y = 46;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Informations de la session', 16, y);
  y += 7;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Caissier : ${shift.cashierName}`, 16, y);
  doc.text(`Poste / Appareil : ${shift.deviceLabel || 'Non précisé'}`, 110, y);
  y += 6;
  doc.text(`Ouverture : ${formatDateHeure(shift.openedAt)}`, 16, y);
  doc.text(
    `Clôture : ${shift.closedAt ? formatDateHeure(shift.closedAt) : 'En cours'}`,
    110,
    y
  );
  y += 6;
  doc.text(`Nombre de ventes validées : ${shift.salesCount ?? 0}`, 16, y);

  y += 12;
  const ligneA4 = (label: string, val: string, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(bold ? 10.5 : 9.8);
    doc.text(label, 18, y);
    doc.text(val, 192, y, { align: 'right' });
    doc.setDrawColor(226, 232, 240);
    doc.line(16, y + 2.5, 194, y + 2.5);
    y += 8.5;
  };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Réconciliation du tiroir-caisse (Espèces)', 16, y);
  y += 8;
  ligneA4('Fond de caisse initial', formatPrix(shift.openingFloat, devise));
  ligneA4('Ventes en espèces', formatPrix(shift.salesCash ?? 0, devise));
  ligneA4('Remboursements de crédits en espèces', formatPrix(shift.creditRepaymentsCash ?? 0, devise));
  ligneA4('Apports manuels en caisse', formatPrix(shift.cashIns ?? 0, devise));
  ligneA4('Dépenses payées du tiroir', `-${formatPrix(shift.expensesCash ?? 0, devise)}`);
  ligneA4('Total espèces attendues', formatPrix(expected, devise), true);
  ligneA4('Total espèces comptées', formatPrix(counted, devise), true);

  if (variance < 0) doc.setTextColor(185, 28, 28);
  else if (variance > 0) doc.setTextColor(180, 83, 9);
  else doc.setTextColor(21, 128, 61);
  ligneA4(
    `Écart de caisse (${ecartLabel})`,
    `${variance > 0 ? '+' : ''}${formatPrix(variance, devise)}`,
    true
  );

  doc.setTextColor(15, 23, 42);
  y += 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Autres moyens de paiement & crédits', 16, y);
  y += 8;
  ligneA4('Orange Money', formatPrix(shift.salesOrangeMoney ?? 0, devise));
  ligneA4('Moov Money', formatPrix(shift.salesMoovMoney ?? 0, devise));
  ligneA4('Carte bancaire', formatPrix(shift.salesCard ?? 0, devise));
  ligneA4('Total ventes à crédit émises', formatPrix(shift.creditSalesTotal ?? 0, devise));

  if (shift.closingNote) {
    y += 6;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('Note de clôture', 16, y);
    y += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.text(doc.splitTextToSize(shift.closingNote, 178), 16, y);
  }

  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Signature caissier : ______________________', 16, 272);
  doc.text('Visa administrateur : ______________________', 112, 272);

  doc.save(`rapport-z-${shift.id.slice(0, 14)}.pdf`);
}
