import { LigneVente } from '../types';

export const CLE_PANIERS_ATTENTE = 'flash_shop_held_carts_v1';

export interface PanierEnAttente {
  id: string;
  note?: string;
  clientNom: string;
  clientTelephone: string;
  lignes: LigneVente[];
  modeRemise: 'montant' | 'pourcent';
  remiseInput: string;
  estCredit: boolean;
  acompteInput: string;
  dateEcheanceCredit: string;
  totalEstime: number;
  nbArticles: number;
  creeLe: string;
  vendeur?: string;
}

export function chargerPaniersEnAttente(): PanierEnAttente[] {
  try {
    const brut = localStorage.getItem(CLE_PANIERS_ATTENTE);
    if (!brut) return [];
    const parsed = JSON.parse(brut);
    return Array.isArray(parsed) ? (parsed as PanierEnAttente[]) : [];
  } catch {
    return [];
  }
}

export function sauvegarderPaniersEnAttente(liste: PanierEnAttente[]): void {
  try {
    localStorage.setItem(CLE_PANIERS_ATTENTE, JSON.stringify(liste));
  } catch {
    // Stockage plein ou bloqué
  }
}

/**
 * Calcule le plafond de remise en montant pour un caissier selon le pourcentage maximal configuré.
 * Retourne `null` si aucune limite ne s'applique (ex. admin / comptable).
 */
export function calculerPlafondRemise(
  totalBrut: number,
  maxPct?: number
): { pctMax: number; montantMax: number } {
  const pctMax = Math.min(100, Math.max(0, Number.isFinite(maxPct) ? (maxPct as number) : 10));
  const montantMax = Math.max(0, Math.round((Math.max(0, totalBrut) * pctMax) / 100));
  return { pctMax, montantMax };
}

export function verifierRemiseCaissier(
  totalBrut: number,
  montantRemise: number,
  role: string,
  maxRemiseCaissierPct?: number
): { autorise: boolean; pctMax: number; montantMax: number; pctDemande: number; message?: string } {
  const estExempt = role === 'admin' || role === 'super_admin' || role === 'comptable';
  const { pctMax, montantMax } = calculerPlafondRemise(totalBrut, maxRemiseCaissierPct);
  const pctDemande = totalBrut > 0 ? Math.round((montantRemise / totalBrut) * 1000) / 10 : 0;

  if (estExempt || montantRemise <= 0 || totalBrut <= 0) {
    return { autorise: true, pctMax, montantMax, pctDemande };
  }

  if (montantRemise > montantMax) {
    return {
      autorise: false,
      pctMax,
      montantMax,
      pctDemande,
      message:
        pctMax <= 0
          ? "Les remises ne sont pas autorisées pour le rôle caissier. Demandez l'intervention d'un administrateur."
          : `Remise trop élevée (${pctDemande}%). Plafond autorisé pour les caissiers : ${pctMax}% max.`,
    };
  }

  return { autorise: true, pctMax, montantMax, pctDemande };
}
