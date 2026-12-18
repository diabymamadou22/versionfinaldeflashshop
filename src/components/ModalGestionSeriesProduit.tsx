import { useMemo, useState } from 'react';
import { Loader2, Plus, ScanLine, Trash2, X } from 'lucide-react';
import { evaluerStatutGarantie, formaterDureeGarantie } from '../services/serials';
import { Produit, SerieProduit } from '../types';
import { formatDateCourte } from '../utils/format';
import ScannerCodeModal from './ScannerCodeModal';

interface ModalGestionSeriesProduitProps {
  ouvert: boolean;
  produit: Produit | null;
  series: SerieProduit[];
  peutModifier: boolean;
  onAjouterLot: (produit: Produit, numeros: string[]) => Promise<{ ajoutes: number; ignores: string[] }>;
  onSupprimerSerie: (serie: SerieProduit) => Promise<void>;
  onFermer: () => void;
}

export default function ModalGestionSeriesProduit({
  ouvert,
  produit,
  series,
  peutModifier,
  onAjouterLot,
  onSupprimerSerie,
  onFermer,
}: ModalGestionSeriesProduitProps) {
  const [zoneSaisie, setZoneSaisie] = useState('');
  const [scannerOuvert, setScannerOuvert] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [message, setMessage] = useState('');
  const [erreur, setErreur] = useState('');

  const seriesProduit = useMemo(
    () => (produit ? series.filter((s) => s.productId === produit.id) : []),
    [produit, series]
  );

  if (!ouvert || !produit) return null;

  const enStock = seriesProduit.filter((s) => s.status === 'in_stock').length;
  const vendus = seriesProduit.filter((s) => s.status === 'sold').length;

  const soumettreLot = async () => {
    const lignes = zoneSaisie
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (lignes.length === 0) return;

    setEnCours(true);
    setErreur('');
    setMessage('');
    try {
      const res = await onAjouterLot(produit, lignes);
      setZoneSaisie('');
      const msgIgnore =
        res.ignores.length > 0 ? ` (${res.ignores.length} déjà existant(s) ignoré(s))` : '';
      setMessage(`${res.ajoutes} numéro(s) enregistré(s)${msgIgnore}.`);
    } catch (err) {
      setErreur(err instanceof Error ? err.message : 'Impossible d’enregistrer ces numéros.');
    } finally {
      setEnCours(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titre-gestion-series"
    >
      <div className="flex max-h-[90dvh] w-full max-w-2xl flex-col rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <div className="min-w-0">
            <h2 id="titre-gestion-series" className="truncate text-base font-bold text-slate-900 dark:text-slate-100">
              Registre IMEI / Séries — {produit.nom}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {enStock} en stock · {vendus} vendu(s) · {formaterDureeGarantie(produit.garantieMois)}
            </p>
          </div>
          <button
            type="button"
            onClick={onFermer}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Fermer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          {peutModifier && (
            <div className="space-y-2.5 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="saisie-lot-series" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Ajouter des numéros (un par ligne ou séparés par virgule)
                </label>
                <button
                  type="button"
                  onClick={() => setScannerOuvert(true)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <ScanLine className="h-3.5 w-3.5" />
                  Scanner
                </button>
              </div>
              <textarea
                id="saisie-lot-series"
                rows={3}
                value={zoneSaisie}
                onChange={(e) => setZoneSaisie(e.target.value)}
                placeholder={'356938035643809\n356938035643810'}
                className="w-full rounded-lg border border-slate-200 bg-white p-2.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Chaque IMEI est unique dans toute la boutique.
                </span>
                <button
                  type="button"
                  disabled={enCours || !zoneSaisie.trim()}
                  onClick={() => void soumettreLot()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0A3072] px-3.5 text-xs font-semibold text-white hover:bg-blue-900 disabled:opacity-60"
                >
                  {enCours ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                  Enregistrer
                </button>
              </div>
            </div>
          )}

          {message && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
              {message}
            </div>
          )}
          {erreur && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
              {erreur}
            </div>
          )}

          {seriesProduit.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
              Aucun numéro de série ou IMEI enregistré pour ce produit.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300">
                    <th className="px-3 py-2">IMEI / S/N</th>
                    <th className="px-3 py-2">Statut</th>
                    <th className="px-3 py-2">Facture / Garantie</th>
                    {peutModifier && <th className="px-3 py-2 text-right">Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {seriesProduit.map((s) => {
                    const garantie = evaluerStatutGarantie(s.warrantyUntil);
                    return (
                      <tr key={s.id}>
                        <td className="px-3 py-2 font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                          {s.serialNumber}
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          <span
                            className={`font-semibold ${
                              s.status === 'in_stock'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : s.status === 'sold'
                                  ? 'text-blue-700 dark:text-blue-400'
                                  : 'text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            {s.status === 'in_stock'
                              ? 'En stock'
                              : s.status === 'sold'
                                ? 'Vendu'
                                : 'Retourné'}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-slate-600 dark:text-slate-300">
                          {s.numeroFacture ? (
                            <span>
                              {s.numeroFacture}
                              {s.warrantyUntil
                                ? ` · ${garantie.statut === 'active' ? 'Actif' : 'Expiré'} (${formatDateCourte(s.warrantyUntil)})`
                                : ''}
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                        {peutModifier && (
                          <td className="px-3 py-2 text-right">
                            {s.status !== 'sold' ? (
                              <button
                                type="button"
                                onClick={() => void onSupprimerSerie(s)}
                                className="rounded p-1 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                                aria-label={`Supprimer ${s.serialNumber}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            ) : (
                              <span className="text-[11px] text-slate-400">Verrouillé</span>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <ScannerCodeModal
        ouvert={scannerOuvert}
        titre="Scanner des IMEI en stock"
        sousTitre={produit.nom}
        autoriserModeContinu
        modeContinuInitial
        onFermer={() => setScannerOuvert(false)}
        onCodeDetecte={(code) => {
          const propre = code.trim().toUpperCase();
          if (!propre) return { statut: 'erreur', titre: 'Code vide' };
          setZoneSaisie((prev) => (prev.trim() ? `${prev.trim()}\n${propre}` : propre));
          return { statut: 'succes', titre: 'Ajouté au lot', detail: propre };
        }}
      />
    </div>
  );
}
