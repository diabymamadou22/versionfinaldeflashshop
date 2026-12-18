import { FormEvent, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  EyeOff,
  Loader2,
  Lock,
  Play,
  ReceiptText,
} from 'lucide-react';
import { telechargerZReportPdf } from '../services/impressionZReport';
import { calculerResumeSessionCaisse } from '../services/shifts';
import {
  ApportCaisse,
  Depense,
  ParametresBoutique,
  RoleUtilisateur,
  SessionCaisse,
  SessionUtilisateur,
  Vente,
} from '../types';
import { formatDateHeure, formatPrix } from '../utils/format';

interface SessionsCaissePageProps {
  sessions: SessionCaisse[];
  ventes: Vente[];
  depenses: Depense[];
  apports: ApportCaisse[];
  sessionUtilisateur: SessionUtilisateur;
  parametres: ParametresBoutique;
  role: RoleUtilisateur;
  onOuvrirSession: (openingFloat: number, deviceLabel: string) => Promise<SessionCaisse>;
  onCloturerSession: (
    shift: SessionCaisse,
    countedCash: number,
    closingNote: string,
    autres: { countedOrangeMoney?: number; countedMoovMoney?: number; countedCard?: number }
  ) => Promise<SessionCaisse>;
}

export default function SessionsCaissePage({
  sessions,
  ventes,
  depenses,
  apports,
  sessionUtilisateur,
  parametres,
  role,
  onOuvrirSession,
  onCloturerSession,
}: SessionsCaissePageProps) {
  const devise = parametres.devise || 'FCFA';
  const estAdminOuCompta = role === 'admin' || role === 'super_admin' || role === 'comptable';

  const maSessionOuverte = useMemo(
    () => sessions.find((s) => s.status === 'open' && s.cashierUid === sessionUtilisateur.id) ?? null,
    [sessions, sessionUtilisateur.id]
  );

  const sessionsCloturees = useMemo(
    () => sessions.filter((s) => s.status === 'closed'),
    [sessions]
  );

  const [fondInitial, setFondInitial] = useState('0');
  const [nomPoste, setNomPoste] = useState('Caisse principale');
  const [especesComptees, setEspecesComptees] = useState('');
  const [omCompte, setOmCompte] = useState('');
  const [moovCompte, setMoovCompte] = useState('');
  const [carteCompte, setCarteCompte] = useState('');
  const [noteCloture, setNoteCloture] = useState('');
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState('');
  const [rapportZRecent, setRapportZRecent] = useState<SessionCaisse | null>(null);

  const resumeActif = useMemo(() => {
    if (!maSessionOuverte) return null;
    return calculerResumeSessionCaisse(maSessionOuverte, ventes, depenses, apports);
  }, [maSessionOuverte, ventes, depenses, apports]);

  const gererOuverture = async (e: FormEvent) => {
    e.preventDefault();
    setErreur('');
    const montant = Number(fondInitial.replace(/\s+/g, '').replace(',', '.'));
    if (Number.isNaN(montant) || montant < 0) {
      setErreur('Veuillez saisir un fond de caisse valide (0 ou plus).');
      return;
    }
    setEnCours(true);
    try {
      await onOuvrirSession(montant, nomPoste);
      setRapportZRecent(null);
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "Impossible d'ouvrir la session.");
    } finally {
      setEnCours(false);
    }
  };

  const gererCloture = async (e: FormEvent) => {
    e.preventDefault();
    if (!maSessionOuverte) return;
    setErreur('');
    const counted = Number(especesComptees.replace(/\s+/g, '').replace(',', '.'));
    if (especesComptees.trim() === '' || Number.isNaN(counted) || counted < 0) {
      setErreur('Veuillez saisir le montant exact des espèces comptées dans le tiroir.');
      return;
    }
    const parseOpt = (v: string) => {
      if (!v.trim()) return undefined;
      const n = Number(v.replace(/\s+/g, '').replace(',', '.'));
      return Number.isNaN(n) || n < 0 ? undefined : n;
    };

    setEnCours(true);
    try {
      const fermee = await onCloturerSession(maSessionOuverte, counted, noteCloture, {
        countedOrangeMoney: parseOpt(omCompte),
        countedMoovMoney: parseOpt(moovCompte),
        countedCard: parseOpt(carteCompte),
      });
      setRapportZRecent(fermee);
      setEspecesComptees('');
      setOmCompte('');
      setMoovCompte('');
      setCarteCompte('');
      setNoteCloture('');
    } catch (err) {
      setErreur(err instanceof Error ? err.message : 'Impossible de clôturer la session.');
    } finally {
      setEnCours(false);
    }
  };

  return (
    <div className="space-y-5">
      {erreur && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          {erreur}
        </div>
      )}

      {/* Rapport Z fraîchement généré */}
      {rapportZRecent && (
        <section className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/30 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Session clôturée — Rapport Z verrouillé
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                  Attendu : {formatPrix(rapportZRecent.expectedCash ?? 0, devise)} · Compté :{' '}
                  {formatPrix(rapportZRecent.countedCash ?? 0, devise)} · Écart :{' '}
                  <strong>
                    {(rapportZRecent.variance ?? 0) > 0 ? '+' : ''}
                    {formatPrix(rapportZRecent.variance ?? 0, devise)}
                  </strong>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => telechargerZReportPdf(rapportZRecent, parametres, 'ticket_80')}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <Download className="h-3.5 w-3.5" />
                Ticket 80mm
              </button>
              <button
                type="button"
                onClick={() => telechargerZReportPdf(rapportZRecent, parametres, 'a4')}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0A3072] px-3 text-xs font-semibold text-white hover:bg-blue-900"
              >
                <Download className="h-3.5 w-3.5" />
                Rapport Z (A4)
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Zone session active ou ouverture */}
      {!maSessionOuverte ? (
        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
            <Play className="h-4 w-4 text-[#0A3072] dark:text-blue-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 sm:text-base">
              Ouvrir une session de caisse
            </h2>
          </div>

          <form onSubmit={(e) => void gererOuverture(e)} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="fond-initial" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Fond de caisse initial ({devise}) *
              </label>
              <input
                id="fond-initial"
                type="number"
                min={0}
                required
                value={fondInitial}
                onChange={(e) => setFondInitial(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div>
              <label htmlFor="nom-poste" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Poste / appareil
              </label>
              <input
                id="nom-poste"
                type="text"
                maxLength={80}
                value={nomPoste}
                onChange={(e) => setNomPoste(e.target.value)}
                placeholder="Ex: Caisse comptoir"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                disabled={enCours}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#0A3072] px-4 text-sm font-semibold text-white hover:bg-blue-900 disabled:opacity-60"
              >
                {enCours ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                Ouvrir ma session
              </button>
            </div>
          </form>
        </section>
      ) : (
        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 sm:text-base">
                Session active — {maSessionOuverte.deviceLabel || 'Caisse'}
              </h2>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Ouverte le {formatDateHeure(maSessionOuverte.openedAt)} · Fond :{' '}
              {formatPrix(maSessionOuverte.openingFloat, devise)}
            </span>
          </div>

          <div className="mb-5 grid grid-cols-2 gap-4 border-b border-slate-100 pb-4 sm:grid-cols-4 dark:border-slate-800">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Ventes validées</div>
              <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {resumeActif?.salesCount ?? 0}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Dépenses tiroir</div>
              <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {formatPrix(resumeActif?.expensesCash ?? 0, devise)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Apports caisse</div>
              <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {formatPrix(resumeActif?.cashIns ?? 0, devise)}
              </div>
            </div>
            <div>
              <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                {!estAdminOuCompta && <EyeOff className="h-3.5 w-3.5" />}
                <span>Espèces attendues</span>
              </div>
              <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {estAdminOuCompta
                  ? formatPrix(resumeActif?.expectedCash ?? 0, devise)
                  : 'Masqué'}
              </div>
            </div>
          </div>

          <form onSubmit={(e) => void gererCloture(e)} className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <Lock className="h-3.5 w-3.5" />
              <span>Clôture à l&apos;aveugle (comptez physiquement le tiroir avant de valider)</span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label htmlFor="especes-comptees" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Espèces comptées ({devise}) *
                </label>
                <input
                  id="especes-comptees"
                  type="number"
                  min={0}
                  required
                  value={especesComptees}
                  onChange={(e) => setEspecesComptees(e.target.value)}
                  placeholder="Total physique"
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="om-compte" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Orange Money (optionnel)
                </label>
                <input
                  id="om-compte"
                  type="number"
                  min={0}
                  value={omCompte}
                  onChange={(e) => setOmCompte(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="moov-compte" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Moov Money (optionnel)
                </label>
                <input
                  id="moov-compte"
                  type="number"
                  min={0}
                  value={moovCompte}
                  onChange={(e) => setMoovCompte(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="carte-compte" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Carte (optionnel)
                </label>
                <input
                  id="carte-compte"
                  type="number"
                  min={0}
                  value={carteCompte}
                  onChange={(e) => setCarteCompte(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="min-w-0 flex-1">
                <label htmlFor="note-cloture" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Note de clôture / justification d&apos;écart
                </label>
                <input
                  id="note-cloture"
                  type="text"
                  maxLength={400}
                  value={noteCloture}
                  onChange={(e) => setNoteCloture(e.target.value)}
                  placeholder="Ex: Billet abîmé remplacé, erreur de monnaie…"
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
              <button
                type="submit"
                disabled={enCours}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-orange-600 px-5 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-60 whitespace-nowrap"
              >
                {enCours ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
                Clôturer & générer Z
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Historique des rapports Z */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800 sm:px-5">
          <div className="flex items-center gap-2">
            <ReceiptText className="h-4 w-4 text-[#0A3072] dark:text-blue-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 sm:text-base">
              Historique des rapports Z ({sessionsCloturees.length})
            </h2>
          </div>
        </div>

        {sessionsCloturees.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Aucun rapport Z clôturé pour le moment.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-300">
                  <th className="px-4 py-2.5">Clôture</th>
                  <th className="px-4 py-2.5">Caissier</th>
                  <th className="px-4 py-2.5 text-right">Attendu</th>
                  <th className="px-4 py-2.5 text-right">Compté</th>
                  <th className="px-4 py-2.5 text-right">Écart</th>
                  <th className="px-4 py-2.5 text-right">PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {sessionsCloturees.map((s) => {
                  const ecart = s.variance ?? 0;
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <div className="font-mono text-xs font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                          {s.closedAt ? formatDateHeure(s.closedAt) : '—'}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {s.deviceLabel || 'Caisse'} · {s.salesCount ?? 0} vente(s)
                        </div>
                      </td>
                      <td className="px-4 py-2.5 font-medium text-slate-800 dark:text-slate-200">
                        {s.cashierName}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {formatPrix(s.expectedCash ?? 0, devise)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {formatPrix(s.countedCash ?? 0, devise)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                        <span
                          className={
                            ecart < 0
                              ? 'text-red-700 dark:text-red-400'
                              : ecart > 0
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                          }
                        >
                          {ecart > 0 ? '+' : ''}
                          {formatPrix(ecart, devise)}
                          {ecart === 0 ? ' (OK)' : ecart < 0 ? ' (Manq.)' : ' (Exc.)'}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => telechargerZReportPdf(s, parametres, 'ticket_80')}
                            className="h-8 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            80mm
                          </button>
                          <button
                            type="button"
                            onClick={() => telechargerZReportPdf(s, parametres, 'a4')}
                            className="h-8 rounded-lg bg-[#0A3072] px-2.5 text-xs font-semibold text-white hover:bg-blue-900"
                          >
                            A4
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
