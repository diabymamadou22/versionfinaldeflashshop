import { useMemo, useState } from 'react';
import { CheckCircle2, Plus, ScanLine, Trash2, X } from 'lucide-react';
import { normaliserNumeroSerie, validerListeSeries } from '../services/serials';
import { LigneVente, SerieProduit } from '../types';
import ScannerCodeModal from './ScannerCodeModal';

interface ModalSeriesVenteProps {
  ouvert: boolean;
  ligne: LigneVente | null;
  seriesDisponibles: SerieProduit[];
  seriesVendues: SerieProduit[];
  seriesAutresLignes: string[];
  onValider: (produitId: string, numerosSerie: string[]) => void;
  onFermer: () => void;
}

export default function ModalSeriesVente({
  ouvert,
  ligne,
  seriesDisponibles,
  seriesVendues,
  seriesAutresLignes,
  onValider,
  onFermer,
}: ModalSeriesVenteProps) {
  const [saisie, setSaisie] = useState('');
  const [liste, setListe] = useState<string[]>([]);
  const [erreur, setErreur] = useState('');
  const [scannerOuvert, setScannerOuvert] = useState(false);
  const [dernierId, setDernierId] = useState<string | null>(null);

  if (ouvert && ligne && dernierId !== ligne.produitId) {
    setDernierId(ligne.produitId);
    setListe(ligne.numerosSerie ? [...ligne.numerosSerie] : []);
    setSaisie('');
    setErreur('');
  } else if (!ouvert && dernierId !== null) {
    setDernierId(null);
  }

  const vendusSet = useMemo(() => {
    const s = new Set<string>();
    for (const item of seriesVendues) {
      if (item.status === 'sold') {
        s.add(normaliserNumeroSerie(item.serialNumber));
      }
    }
    return s;
  }, [seriesVendues]);

  const autresSet = useMemo(
    () => new Set(seriesAutresLignes.map(normaliserNumeroSerie)),
    [seriesAutresLignes]
  );

  if (!ouvert || !ligne) return null;

  const enStockProduit = seriesDisponibles.filter(
    (s) => s.productId === ligne.produitId && s.status === 'in_stock'
  );

  const ajouterNumero = (brut: string): { ok: boolean; msg?: string } => {
    const sn = normaliserNumeroSerie(brut);
    if (!sn) return { ok: false, msg: 'Numéro vide.' };
    if (sn.length < 2) return { ok: false, msg: 'Numéro trop court (min. 2 caractères).' };
    if (liste.length >= ligne.quantite) {
      return { ok: false, msg: `Vous avez déjà saisi les ${ligne.quantite} unité(s) requises.` };
    }
    if (liste.includes(sn)) {
      return { ok: false, msg: `${sn} est déjà dans cette liste.` };
    }
    if (autresSet.has(sn)) {
      return { ok: false, msg: `${sn} est déjà utilisé sur une autre ligne du panier.` };
    }
    if (vendusSet.has(sn)) {
      return { ok: false, msg: `${sn} a déjà été vendu sur une facture précédente.` };
    }
    setListe((prev) => [...prev, sn]);
    setSaisie('');
    setErreur('');
    return { ok: true };
  };

  const confirmer = () => {
    const check = validerListeSeries(liste, ligne.quantite);
    if (!check.valide) {
      setErreur(check.erreur || 'Liste invalide.');
      return;
    }
    onValider(ligne.produitId, check.normalises);
    onFermer();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titre-series-vente"
    >
      <div className="flex max-h-[90dvh] w-full max-w-lg flex-col rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <div className="min-w-0">
            <h2 id="titre-series-vente" className="truncate text-sm font-bold text-slate-900 dark:text-slate-100 sm:text-base">
              IMEI / Numéros de série
            </h2>
            <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
              {ligne.nomProduit} · {liste.length} / {ligne.quantite} saisi(s)
              {ligne.garantieMois ? ` · Garantie ${ligne.garantieMois} mois` : ''}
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
          <div className="flex gap-2">
            <input
              type="text"
              value={saisie}
              autoFocus
              onChange={(e) => {
                setSaisie(e.target.value);
                setErreur('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  const r = ajouterNumero(saisie);
                  if (!r.ok && r.msg) setErreur(r.msg);
                }
              }}
              placeholder="Saisir ou scanner un IMEI / S/N"
              className="h-10 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={() => {
                const r = ajouterNumero(saisie);
                if (!r.ok && r.msg) setErreur(r.msg);
              }}
              className="inline-flex h-10 shrink-0 items-center gap-1 rounded-lg bg-[#0A3072] px-3 text-xs font-semibold text-white hover:bg-blue-900"
            >
              <Plus className="h-4 w-4" />
              Ajouter
            </button>
            <button
              type="button"
              onClick={() => setScannerOuvert(true)}
              className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 px-3 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              aria-label="Scanner un IMEI avec la caméra"
              title="Scanner caméra"
            >
              <ScanLine className="h-4 w-4" />
            </button>
          </div>

          {erreur && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
              {erreur}
            </div>
          )}

          {/* Liste des numéros saisis */}
          <div>
            <div className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              Sélectionnés ({liste.length}/{ligne.quantite})
            </div>
            {liste.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                Aucun numéro ajouté. Scannez la boîte ou saisissez l&apos;IMEI manuellement.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-700">
                {liste.map((sn, idx) => (
                  <li key={sn} className="flex items-center justify-between gap-2 px-3 py-2">
                    <span className="min-w-0 truncate font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {idx + 1}. {sn}
                    </span>
                    <button
                      type="button"
                      onClick={() => setListe((prev) => prev.filter((item) => item !== sn))}
                      className="rounded p-1 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                      aria-label={`Retirer ${sn}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Numéros déjà enregistrés en stock pour sélection rapide */}
          {enStockProduit.length > 0 && (
            <div>
              <div className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                Disponibles en stock ({enStockProduit.length})
              </div>
              <div className="max-h-36 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2 dark:border-slate-700">
                {enStockProduit.map((s) => {
                  const dejaPris = liste.includes(normaliserNumeroSerie(s.serialNumber));
                  return (
                    <button
                      key={s.id}
                      type="button"
                      disabled={dejaPris || liste.length >= ligne.quantite}
                      onClick={() => {
                        const r = ajouterNumero(s.serialNumber);
                        if (!r.ok && r.msg) setErreur(r.msg);
                      }}
                      className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left font-mono text-xs transition-colors hover:bg-slate-50 disabled:opacity-45 dark:hover:bg-slate-800"
                    >
                      <span className="text-slate-800 dark:text-slate-200 tabular-nums">
                        {s.serialNumber}
                      </span>
                      <span className="font-sans text-[11px] font-semibold text-blue-700 dark:text-blue-400">
                        {dejaPris ? 'Ajouté' : 'Choisir'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-5 py-3.5 dark:border-slate-800">
          <button
            type="button"
            onClick={onFermer}
            className="h-9 rounded-lg border border-slate-200 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={confirmer}
            disabled={liste.length !== ligne.quantite}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" />
            Valider ({liste.length}/{ligne.quantite})
          </button>
        </div>
      </div>

      <ScannerCodeModal
        ouvert={scannerOuvert}
        titre="Scanner un IMEI / N° série"
        sousTitre={`${ligne.nomProduit} (${liste.length}/${ligne.quantite})`}
        autoriserModeContinu={ligne.quantite > 1}
        modeContinuInitial={ligne.quantite > 1}
        onFermer={() => setScannerOuvert(false)}
        onCodeDetecte={(code) => {
          const r = ajouterNumero(code);
          if (r.ok) {
            return {
              statut: 'succes',
              titre: 'IMEI ajouté',
              detail: normaliserNumeroSerie(code),
            };
          }
          return {
            statut: 'erreur',
            titre: 'Refusé',
            detail: r.msg || 'Impossible d’ajouter ce numéro.',
          };
        }}
      />
    </div>
  );
}
