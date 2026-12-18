import { Clock, LogOut, RefreshCw, ShieldX } from 'lucide-react';
import { ProfilStaff } from '../types';

interface EnAttenteApprobationPageProps {
  profil: ProfilStaff;
  onActualiser: () => void;
  onDeconnexion: () => void;
}

export default function EnAttenteApprobationPage({
  profil,
  onActualiser,
  onDeconnexion,
}: EnAttenteApprobationPageProps) {
  const estRevoque = profil.status === 'revoked';

  return (
    <div className="pt-safe pb-safe flex min-h-[100dvh] items-center justify-center bg-slate-50 p-4 dark:bg-slate-950">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center dark:border-slate-800 dark:bg-slate-900">
        <div
          className={`mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full ${
            estRevoque
              ? 'bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400'
              : 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400'
          }`}
        >
          {estRevoque ? <ShieldX className="h-6 w-6" /> : <Clock className="h-6 w-6" />}
        </div>

        <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
          {estRevoque ? 'Accès désactivé' : 'En attente d’approbation'}
        </h1>

        <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-sm">
          {estRevoque
            ? `Votre compte (${profil.email}) a été désactivé par l'administrateur de la boutique.`
            : `Votre compte (${profil.email}) est bien vérifié. Un administrateur doit maintenant activer votre accès et vous attribuer un rôle (Caissier, Comptable ou Admin).`}
        </p>

        <div className="mt-4 border-t border-slate-100 pt-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          {profil.nom} · {profil.email}
        </div>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={onActualiser}
            className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-[#0A3072] px-4 text-sm font-semibold text-white hover:bg-blue-900"
          >
            <RefreshCw className="h-4 w-4" />
            Vérifier mon accès
          </button>
          <button
            type="button"
            onClick={onDeconnexion}
            className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <LogOut className="h-4 w-4" />
            Déconnexion
          </button>
        </div>
      </div>
    </div>
  );
}
