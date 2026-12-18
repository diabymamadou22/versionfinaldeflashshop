import { Vente } from '../types';
import { getResteCreditVente, getStatutEcheanceCredit, normaliserTelephoneCredit } from './credits';

export interface ProfilClientCrm {
  cle: string;
  nom: string;
  telephone?: string;
  nbFactures: number;
  nbAnnulees: number;
  nbArticles: number;
  totalAchats: number;
  totalPaye: number;
  totalRemises: number;
  creditEnCours: number;
  nbCreditsRetard: number;
  dernierAchat: string;
  premierAchat: string;
  seriesAchetees: string[];
  ventes: Vente[];
}

/**
 * Agrège l'historique des ventes pour construire un répertoire client CRM sans requête supplémentaire.
 * Ignore les "Client comptoir" sans téléphone afin de garder une liste exploitable.
 */
export function construireProfilsClients(ventes: ReadonlyArray<Vente>): ProfilClientCrm[] {
  const map = new Map<string, ProfilClientCrm>();

  for (const v of ventes) {
    const nom = v.clientNom.trim();
    const tel = v.clientTelephone?.trim() || undefined;
    if (!nom || (nom.toLowerCase() === 'client comptoir' && !tel)) {
      continue;
    }

    const telNorm = normaliserTelephoneCredit(tel);
    const cle = telNorm.length >= 6 ? `tel:${telNorm}` : `nom:${nom.toLowerCase()}`;
    const annulee = v.statut === 'annulee';
    const reste = getResteCreditVente(v);
    const enRetard =
      !annulee && reste > 0 && getStatutEcheanceCredit(v.dateEcheanceCredit, reste)?.type === 'retard';
    const paye = annulee ? 0 : v.estCredit ? Math.min(v.total, v.montantPaye ?? 0) : v.total;
    const articles = annulee ? 0 : v.lignes.reduce((s, l) => s + l.quantite, 0);
    const series = annulee
      ? []
      : v.lignes.flatMap((l) => l.numerosSerie ?? []).filter(Boolean);

    const existant = map.get(cle);
    if (!existant) {
      map.set(cle, {
        cle,
        nom,
        telephone: tel,
        nbFactures: annulee ? 0 : 1,
        nbAnnulees: annulee ? 1 : 0,
        nbArticles: articles,
        totalAchats: annulee ? 0 : v.total,
        totalPaye: paye,
        totalRemises: annulee ? 0 : v.remise ?? 0,
        creditEnCours: reste,
        nbCreditsRetard: enRetard ? 1 : 0,
        dernierAchat: v.date,
        premierAchat: v.date,
        seriesAchetees: series,
        ventes: [v],
      });
    } else {
      if (!existant.telephone && tel) existant.telephone = tel;
      if (annulee) {
        existant.nbAnnulees += 1;
      } else {
        existant.nbFactures += 1;
        existant.nbArticles += articles;
        existant.totalAchats += v.total;
        existant.totalPaye += paye;
        existant.totalRemises += v.remise ?? 0;
        existant.creditEnCours += reste;
        if (enRetard) existant.nbCreditsRetard += 1;
        for (const sn of series) {
          if (!existant.seriesAchetees.includes(sn)) existant.seriesAchetees.push(sn);
        }
      }
      if (v.date > existant.dernierAchat) existant.dernierAchat = v.date;
      if (v.date < existant.premierAchat) existant.premierAchat = v.date;
      existant.ventes.push(v);
    }
  }

  const liste = Array.from(map.values());
  for (const c of liste) {
    c.ventes.sort((a, b) => b.date.localeCompare(a.date));
  }
  return liste.sort((a, b) => b.totalAchats - a.totalAchats);
}
