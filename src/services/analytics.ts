import { Depense, ModePaiement, Vente } from '../types';

export type PeriodeGraphique = 7 | 30 | 90;

export interface PointTendance {
  cleDate: string;
  label: string;
  ca: number;
  marge: number;
  depenses: number;
  benefice: number;
  nbVentes: number;
}

export interface PartModePaiement {
  mode: ModePaiement | 'Credit';
  label: string;
  montant: number;
  nb: number;
  couleur: string;
}

export interface ResumeAnalytique {
  tendance: PointTendance[];
  repartitionPaiements: PartModePaiement[];
  caPeriode: number;
  beneficePeriode: number;
  depensesPeriode: number;
  remisesPeriode: number;
  nbVentesPeriode: number;
  panierMoyen: number;
  tauxMargePct: number;
}

function cleDateLocale(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function cleDateIso(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return cleDateLocale(d);
}

const COULEURS_PAIEMENT: Record<ModePaiement | 'Credit', string> = {
  Especes: '#0A3072',
  'Orange Money': '#f97316',
  'Moov Money': '#0284c7',
  Carte: '#059669',
  Credit: '#d97706',
};

const LIBELLES_PAIEMENT: Record<ModePaiement | 'Credit', string> = {
  Especes: 'Espèces',
  'Orange Money': 'Orange Money',
  'Moov Money': 'Moov Money',
  Carte: 'Carte',
  Credit: 'Crédit (dû)',
};

/**
 * Calcule la tendance quotidienne CA / marge / bénéfice et la répartition par mode de paiement
 * sur les `jours` derniers jours (ventes annulées exclues).
 */
export function calculerAnalytiquePeriode(
  ventes: ReadonlyArray<Vente>,
  depenses: ReadonlyArray<Depense>,
  jours: PeriodeGraphique,
  maintenant: Date = new Date()
): ResumeAnalytique {
  const mapJours = new Map<string, PointTendance>();
  const cles: string[] = [];

  for (let i = jours - 1; i >= 0; i--) {
    const d = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate() - i);
    const cle = cleDateLocale(d);
    const label = d.toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: jours <= 7 ? 'short' : '2-digit',
    });
    cles.push(cle);
    mapJours.set(cle, {
      cleDate: cle,
      label,
      ca: 0,
      marge: 0,
      depenses: 0,
      benefice: 0,
      nbVentes: 0,
    });
  }

  const mapPaiements = new Map<ModePaiement | 'Credit', { montant: number; nb: number }>([
    ['Especes', { montant: 0, nb: 0 }],
    ['Orange Money', { montant: 0, nb: 0 }],
    ['Moov Money', { montant: 0, nb: 0 }],
    ['Carte', { montant: 0, nb: 0 }],
    ['Credit', { montant: 0, nb: 0 }],
  ]);

  let caPeriode = 0;
  let margePeriode = 0;
  let depensesPeriode = 0;
  let remisesPeriode = 0;
  let nbVentesPeriode = 0;

  for (const v of ventes) {
    if (v.statut === 'annulee') continue;
    const cle = cleDateIso(v.date);
    const bucket = mapJours.get(cle);
    if (!bucket) continue;

    const cout = v.lignes.reduce((s, l) => s + l.prixAchatUnitaire * l.quantite, 0);
    const marge = v.total - cout;

    bucket.ca += v.total;
    bucket.marge += marge;
    bucket.nbVentes += 1;

    caPeriode += v.total;
    margePeriode += marge;
    remisesPeriode += v.remise ?? 0;
    nbVentesPeriode += 1;

    if (v.estCredit) {
      const paye = Math.min(v.total, v.montantPaye ?? 0);
      const reste = Math.max(0, v.total - paye);
      if (paye > 0) {
        const entry = mapPaiements.get(v.modePaiement)!;
        entry.montant += paye;
        entry.nb += 1;
      }
      if (reste > 0) {
        const entryCredit = mapPaiements.get('Credit')!;
        entryCredit.montant += reste;
        entryCredit.nb += 1;
      }
    } else {
      const entry = mapPaiements.get(v.modePaiement)!;
      entry.montant += v.total;
      entry.nb += 1;
    }
  }

  for (const d of depenses) {
    const cle = cleDateIso(d.date);
    const bucket = mapJours.get(cle);
    if (!bucket) continue;
    bucket.depenses += d.montant;
    depensesPeriode += d.montant;
  }

  const tendance = cles.map((cle) => {
    const p = mapJours.get(cle)!;
    return { ...p, benefice: p.marge - p.depenses };
  });

  const repartitionPaiements: PartModePaiement[] = Array.from(mapPaiements.entries())
    .filter(([, val]) => val.montant > 0)
    .map(([mode, val]) => ({
      mode,
      label: LIBELLES_PAIEMENT[mode],
      montant: val.montant,
      nb: val.nb,
      couleur: COULEURS_PAIEMENT[mode],
    }))
    .sort((a, b) => b.montant - a.montant);

  const beneficePeriode = margePeriode - depensesPeriode;
  const panierMoyen = nbVentesPeriode > 0 ? Math.round(caPeriode / nbVentesPeriode) : 0;
  const tauxMargePct = caPeriode > 0 ? Math.round((margePeriode / caPeriode) * 1000) / 10 : 0;

  return {
    tendance,
    repartitionPaiements,
    caPeriode,
    beneficePeriode,
    depensesPeriode,
    remisesPeriode,
    nbVentesPeriode,
    panierMoyen,
    tauxMargePct,
  };
}
