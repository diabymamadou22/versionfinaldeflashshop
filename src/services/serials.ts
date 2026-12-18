/**
 * Helpers purs pour la gestion des numéros de série / IMEI et garanties.
 */

export function normaliserNumeroSerie(valeur: string): string {
  return valeur.trim().toUpperCase().replace(/\s+/g, '');
}

/**
 * Génère un identifiant Firestore sûr et déterministe à partir d'un numéro de série / IMEI.
 * Garantit l'unicité globale au niveau du registre cloud `serials/{id}`.
 */
export function genererIdSerie(valeur: string): string {
  const normalise = normaliserNumeroSerie(valeur);
  const nettoye = normalise.replace(/[^A-Z0-9_-]/g, '_');
  if (!nettoye) return '';
  return `sn_${nettoye}`.slice(0, 120);
}

/**
 * Vérifie que la liste de numéros de série est valide (non vides et sans doublons).
 */
export function validerListeSeries(series: string[], quantiteAttendue?: number): {
  valide: boolean;
  erreur?: string;
  normalises: string[];
} {
  const normalises = series.map(normaliserNumeroSerie).filter(Boolean);

  if (quantiteAttendue !== undefined && normalises.length !== quantiteAttendue) {
    return {
      valide: false,
      erreur: `Veuillez saisir exactement ${quantiteAttendue} numéro(s) de série / IMEI (${normalises.length} fourni(s)).`,
      normalises,
    };
  }

  const vus = new Set<string>();
  for (const sn of normalises) {
    if (sn.length < 2) {
      return {
        valide: false,
        erreur: `Le numéro de série "${sn}" est trop court (minimum 2 caractères).`,
        normalises,
      };
    }
    if (sn.length > 80) {
      return {
        valide: false,
        erreur: `Le numéro de série "${sn.slice(0, 20)}..." est trop long.`,
        normalises,
      };
    }
    if (vus.has(sn)) {
      return {
        valide: false,
        erreur: `Numéro de série / IMEI en double : ${sn}.`,
        normalises,
      };
    }
    vus.add(sn);
  }

  return { valide: true, normalises };
}

/**
 * Calcule la date de fin de garantie ISO à partir de la date de vente et d'une durée en mois.
 */
export function calculerDateFinGarantie(
  dateVenteIso: string,
  garantieMois?: number
): string | undefined {
  const mois = Math.max(0, Math.round(garantieMois ?? 0));
  if (mois <= 0) return undefined;
  const d = new Date(dateVenteIso);
  if (Number.isNaN(d.getTime())) return undefined;
  const fin = new Date(d.getTime());
  fin.setMonth(fin.getMonth() + mois);
  return fin.toISOString();
}

/**
 * Indique si une garantie est encore active à la date donnée.
 */
export function evaluerStatutGarantie(
  dateFinGarantieIso?: string,
  maintenant: Date = new Date()
): { statut: 'aucune' | 'active' | 'expiree'; joursRestants: number } {
  if (!dateFinGarantieIso) {
    return { statut: 'aucune', joursRestants: 0 };
  }
  const fin = new Date(dateFinGarantieIso);
  if (Number.isNaN(fin.getTime())) {
    return { statut: 'aucune', joursRestants: 0 };
  }
  const diffMs = fin.getTime() - maintenant.getTime();
  const jours = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  if (jours >= 0) {
    return { statut: 'active', joursRestants: jours };
  }
  return { statut: 'expiree', joursRestants: 0 };
}

export function formaterDureeGarantie(mois?: number): string {
  const n = Math.max(0, Math.round(mois ?? 0));
  if (n === 0) return 'Sans garantie';
  if (n === 12) return '12 mois (1 an)';
  if (n === 24) return '24 mois (2 ans)';
  return `${n} mois`;
}
