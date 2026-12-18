import { FormEvent, useState } from 'react';
import { Ban, Trash2, X } from 'lucide-react';
import { RoleUtilisateur } from '../types';

interface ModalSuppressionCAProps {
  ouvert: boolean;
  role: RoleUtilisateur;
  titre: string;
  description: string;
  /** Conservé pour compatibilité mais ignoré : l'autorisation repose désormais sur Google Auth & Firestore Rules. */
  codeMaitreAdmin?: string;
  /** Active la saisie d'un motif tracé dans le journal d'audit (ex. annulation de facture). */
  avecMotif?: boolean;
  libelleConfirmer?: string;
  placeholderMotif?: string;
  onFermer: () => void;
  onConfirmer: (motif?: string) => void;
}

export default function ModalSuppressionCA({
  ouvert,
  role,
  titre,
  description,
  avecMotif = false,
  libelleConfirmer = 'Confirmer',
  placeholderMotif = 'Ex: Erreur de saisie, retour client, doublon...',
  onFermer,
  onConfirmer,
}: ModalSuppressionCAProps) {
  const [motif, setMotif] = useState('');
  const [erreur, setErreur] = useState('');

  if (!ouvert) return null;

  const estAdmin = role === 'super_admin' || role === 'admin';

  const fermer = () => {
    setMotif('');
    setErreur('');
    onFermer();
  };

  const soumettre = (e: FormEvent) => {
    e.preventDefault();
    if (!estAdmin) {
      setErreur('Action réservée aux administrateurs connectés.');
      return;
    }
    const motifPropre = motif.trim();
    if (avecMotif && motifPropre.length < 3) {
      setErreur('Veuillez indiquer un motif bref (au moins 3 caractères) pour le journal d\'audit.');
      return;
    }
    setMotif('');
    setErreur('');
    onConfirmer(motifPropre || undefined);
    onFermer();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-slate-900/50 p-4 dark:bg-slate-950/75">
      <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-2xl bg-white p-5 shadow-xl dark:border dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{titre}</h3>
          <button
            type="button"
            onClick={fermer}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Fermer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">{description}</p>

        <form onSubmit={soumettre} className="mt-4 space-y-3">
          {erreur && (
            <div className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 dark:border dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-400">
              {erreur}
            </div>
          )}

          {avecMotif && (
            <div>
              <label
                htmlFor="motif-annulation"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Motif d&apos;annulation (inscrit au journal d&apos;audit)
              </label>
              <textarea
                id="motif-annulation"
                required
                rows={2}
                maxLength={280}
                value={motif}
                onChange={(e) => {
                  setMotif(e.target.value);
                  if (erreur) setErreur('');
                }}
                placeholder={placeholderMotif}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-red-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={fermer}
              className="h-10 flex-1 rounded-lg border border-slate-200 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 sm:text-sm"
            >
              Fermer
            </button>
            <button
              type="submit"
              disabled={!estAdmin}
              className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-red-600 px-3.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 sm:text-sm"
            >
              {avecMotif ? <Ban className="h-4 w-4" /> : <Trash2 className="h-4 w-4" />}
              {libelleConfirmer}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
