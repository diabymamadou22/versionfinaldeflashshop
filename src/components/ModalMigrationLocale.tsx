import { useState } from 'react';
import { CloudUpload, Loader2, X } from 'lucide-react';
import { BaseDonnees } from '../types';

interface ModalMigrationLocaleProps {
  ouvert: boolean;
  donneesLocales: BaseDonnees;
  onImporter: () => Promise<void>;
  onIgnorer: () => void;
}

export default function ModalMigrationLocale({
  ouvert,
  donneesLocales,
  onImporter,
  onIgnorer,
}: ModalMigrationLocaleProps) {
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState('');

  if (!ouvert) return null;

  const lancerImport = async () => {
    setErreur('');
    setEnCours(true);
    try {
      await onImporter();
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "Erreur pendant l'import cloud.");
    } finally {
      setEnCours(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titre-migration"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#0A3072] dark:bg-blue-950/60 dark:text-blue-400">
              <CloudUpload className="h-5 w-5" />
            </div>
            <div>
              <h2 id="titre-migration" className="text-base font-bold text-slate-900 dark:text-slate-100">
                Importer les données locales
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Des données existantes ont été détectées sur cet appareil.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onIgnorer}
            disabled={enCours}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Fermer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 border-y border-slate-100 py-4 text-xs dark:border-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-slate-500 dark:text-slate-400">Produits</span>
            <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {donneesLocales.produits.length}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500 dark:text-slate-400">Catégories</span>
            <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {donneesLocales.categories.length}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500 dark:text-slate-400">Ventes</span>
            <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {donneesLocales.ventes.length}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500 dark:text-slate-400">Dépenses</span>
            <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {donneesLocales.depenses.length}
            </span>
          </div>
        </div>

        {erreur && (
          <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            {erreur}
          </p>
        )}

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onIgnorer}
            disabled={enCours}
            className="h-10 flex-1 rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Démarrer à vide
          </button>
          <button
            type="button"
            onClick={lancerImport}
            disabled={enCours}
            className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-[#0A3072] text-sm font-semibold text-white hover:bg-blue-900 disabled:opacity-70"
          >
            {enCours ? <Loader2 className="h-4 w-4 animate-spin" /> : <CloudUpload className="h-4 w-4" />}
            {enCours ? 'Import…' : 'Importer vers le cloud'}
          </button>
        </div>
      </div>
    </div>
  );
}
