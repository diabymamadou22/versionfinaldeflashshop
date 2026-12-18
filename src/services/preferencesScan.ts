export type FormatEtiquetteQr =
  | 'a4-3x5'
  | 'a4-4x6'
  | 'a4-2x4'
  | 'thermique-50x30'
  | 'thermique-40x30';

export interface PreferencesScan {
  sonActif: boolean;
  modeContinu: boolean;
  delaiAntiDoublonMs: number;
  deviceIdCamera: string;
  formatEtiquette: FormatEtiquetteQr;
  afficherPrixEtiquette: boolean;
  afficherBoutiqueEtiquette: boolean;
  afficherRefEtiquette: boolean;
  afficherCodeBarre1DEtiquette: boolean;
}

const CLE_STOCKAGE = 'flashshop_scan_prefs_v1';

export const PREFERENCES_SCAN_DEFAUT: PreferencesScan = {
  sonActif: true,
  modeContinu: true,
  delaiAntiDoublonMs: 1600,
  deviceIdCamera: '',
  formatEtiquette: 'a4-3x5',
  afficherPrixEtiquette: true,
  afficherBoutiqueEtiquette: true,
  afficherRefEtiquette: true,
  afficherCodeBarre1DEtiquette: false,
};

export const OPTIONS_DELAI_SCAN = [
  { valeur: 800, label: '0,8 s' },
  { valeur: 1200, label: '1,2 s' },
  { valeur: 1600, label: '1,6 s' },
  { valeur: 2500, label: '2,5 s' },
] as const;

export const OPTIONS_FORMAT_ETIQUETTE: Array<{
  id: FormatEtiquetteQr;
  label: string;
  detail: string;
  estThermique: boolean;
}> = [
  { id: 'a4-3x5', label: 'A4 Standard (3×5)', detail: '15 / page · 59×51 mm', estThermique: false },
  { id: 'a4-4x6', label: 'A4 Compact (4×6)', detail: '24 / page · 46×42 mm', estThermique: false },
  { id: 'a4-2x4', label: 'A4 Grand (2×4)', detail: '8 / page · 90×63 mm', estThermique: false },
  { id: 'thermique-50x30', label: 'Thermique 50×30', detail: '1 / étiquette (rouleau)', estThermique: true },
  { id: 'thermique-40x30', label: 'Thermique 40×30', detail: '1 / étiquette (rouleau)', estThermique: true },
];

const FORMATS_VALIDES = new Set<FormatEtiquetteQr>(OPTIONS_FORMAT_ETIQUETTE.map((o) => o.id));

export function chargerPreferencesScan(): PreferencesScan {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...PREFERENCES_SCAN_DEFAUT };
  }
  try {
    const brut = window.localStorage.getItem(CLE_STOCKAGE);
    if (!brut) return { ...PREFERENCES_SCAN_DEFAUT };
    const parsed = JSON.parse(brut) as Partial<PreferencesScan>;
    const format =
      parsed.formatEtiquette && FORMATS_VALIDES.has(parsed.formatEtiquette)
        ? parsed.formatEtiquette
        : PREFERENCES_SCAN_DEFAUT.formatEtiquette;
    const delai =
      typeof parsed.delaiAntiDoublonMs === 'number' &&
      parsed.delaiAntiDoublonMs >= 400 &&
      parsed.delaiAntiDoublonMs <= 5000
        ? parsed.delaiAntiDoublonMs
        : PREFERENCES_SCAN_DEFAUT.delaiAntiDoublonMs;

    return {
      sonActif:
        typeof parsed.sonActif === 'boolean'
          ? parsed.sonActif
          : PREFERENCES_SCAN_DEFAUT.sonActif,
      modeContinu:
        typeof parsed.modeContinu === 'boolean'
          ? parsed.modeContinu
          : PREFERENCES_SCAN_DEFAUT.modeContinu,
      delaiAntiDoublonMs: delai,
      deviceIdCamera: typeof parsed.deviceIdCamera === 'string' ? parsed.deviceIdCamera : '',
      formatEtiquette: format,
      afficherPrixEtiquette:
        typeof parsed.afficherPrixEtiquette === 'boolean'
          ? parsed.afficherPrixEtiquette
          : PREFERENCES_SCAN_DEFAUT.afficherPrixEtiquette,
      afficherBoutiqueEtiquette:
        typeof parsed.afficherBoutiqueEtiquette === 'boolean'
          ? parsed.afficherBoutiqueEtiquette
          : PREFERENCES_SCAN_DEFAUT.afficherBoutiqueEtiquette,
      afficherRefEtiquette:
        typeof parsed.afficherRefEtiquette === 'boolean'
          ? parsed.afficherRefEtiquette
          : PREFERENCES_SCAN_DEFAUT.afficherRefEtiquette,
      afficherCodeBarre1DEtiquette:
        typeof parsed.afficherCodeBarre1DEtiquette === 'boolean'
          ? parsed.afficherCodeBarre1DEtiquette
          : PREFERENCES_SCAN_DEFAUT.afficherCodeBarre1DEtiquette,
    };
  } catch {
    return { ...PREFERENCES_SCAN_DEFAUT };
  }
}

export function sauvegarderPreferencesScan(partiel: Partial<PreferencesScan>): PreferencesScan {
  const courant = chargerPreferencesScan();
  const suivant: PreferencesScan = { ...courant, ...partiel };
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(CLE_STOCKAGE, JSON.stringify(suivant));
    } catch {
      // Stockage indisponible ou plein : on ignore silencieusement
    }
  }
  return suivant;
}
