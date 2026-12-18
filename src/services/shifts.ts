import { ApportCaisse, Depense, SessionCaisse, Vente } from '../types';

export interface ResumeSessionCaisse {
  salesCount: number;
  salesCash: number;
  salesOrangeMoney: number;
  salesMoovMoney: number;
  salesCard: number;
  creditSalesTotal: number;
  creditRepaymentsCash: number;
  expensesCash: number;
  cashIns: number;
  expectedCash: number;
  totalEncaisse: number;
}

/**
 * Calcule les totaux réels d'une session de caisse à partir des ventes,
 * remboursements de crédit, dépenses et apports rattachés à `shiftId`.
 */
export function calculerResumeSessionCaisse(
  shift: Pick<SessionCaisse, 'id' | 'openingFloat'>,
  ventes: Vente[],
  depenses: Depense[],
  apports: ApportCaisse[]
): ResumeSessionCaisse {
  let salesCount = 0;
  let salesCash = 0;
  let salesOrangeMoney = 0;
  let salesMoovMoney = 0;
  let salesCard = 0;
  let creditSalesTotal = 0;
  let creditRepaymentsCash = 0;

  for (const v of ventes) {
    if (v.statut === 'annulee') continue;

    // Ventes créées durant cette session
    if (v.shiftId === shift.id) {
      salesCount += 1;
      const montantInitial = v.estCredit
        ? Math.max(0, Math.min(v.total, v.paiementsCredit?.[0]?.montant ?? v.montantPaye ?? 0))
        : v.total;

      if (v.estCredit) {
        creditSalesTotal += v.total;
      }

      if (v.modePaiement === 'Especes') salesCash += montantInitial;
      else if (v.modePaiement === 'Orange Money') salesOrangeMoney += montantInitial;
      else if (v.modePaiement === 'Moov Money') salesMoovMoney += montantInitial;
      else if (v.modePaiement === 'Carte') salesCard += montantInitial;
    }

    // Remboursements ultérieurs de crédit encaissés durant cette session
    const paiements = v.paiementsCredit ?? [];
    for (const p of paiements) {
      if (p.shiftId === shift.id && v.shiftId !== shift.id) {
        if (p.modePaiement === 'Especes') creditRepaymentsCash += p.montant;
        else if (p.modePaiement === 'Orange Money') salesOrangeMoney += p.montant;
        else if (p.modePaiement === 'Moov Money') salesMoovMoney += p.montant;
        else if (p.modePaiement === 'Carte') salesCard += p.montant;
      }
    }
  }

  let expensesCash = 0;
  for (const d of depenses) {
    if (d.shiftId === shift.id) {
      expensesCash += d.montant;
    }
  }

  let cashIns = 0;
  for (const a of apports) {
    if (a.shiftId === shift.id) {
      cashIns += a.montant;
    }
  }

  const expectedCash =
    shift.openingFloat + salesCash + creditRepaymentsCash + cashIns - expensesCash;
  const totalEncaisse =
    salesCash + creditRepaymentsCash + salesOrangeMoney + salesMoovMoney + salesCard;

  return {
    salesCount,
    salesCash,
    salesOrangeMoney,
    salesMoovMoney,
    salesCard,
    creditSalesTotal,
    creditRepaymentsCash,
    expensesCash,
    cashIns,
    expectedCash,
    totalEncaisse,
  };
}

/**
 * Calcule l'écart de caisse (compté - attendu).
 * Positif = excédent, négatif = manquant, 0 = caisse exacte.
 */
export function calculerEcartCaisse(countedCash: number, expectedCash: number): number {
  return Math.round((countedCash - expectedCash) * 100) / 100;
}
