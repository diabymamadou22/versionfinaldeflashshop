import { useMemo, useState } from 'react';
import {
  CreditCard,
  Eye,
  MessageCircle,
  Phone,
  Search,
  ShieldCheck,
  ShoppingCart,
  Users,
  X,
} from 'lucide-react';
import { ProfilClientCrm, construireProfilsClients } from '../services/clients';
import { evaluerStatutGarantie, normaliserNumeroSerie } from '../services/serials';
import { ParametresBoutique, RoleUtilisateur, Vente } from '../types';
import { formatDateCourte, formatDateHeure, formatPrix } from '../utils/format';

interface ClientsPageProps {
  ventes: Vente[];
  parametres: ParametresBoutique;
  role: RoleUtilisateur;
  peutVendre: boolean;
  onNouvelleVenteClient: (client: { nom: string; telephone?: string }) => void;
}

type FiltreClient = 'tous' | 'credit' | 'recents' | 'vip';

function getLienAppel(telephone: string): string {
  const propre = telephone.trim().replace(/^00/, '+').replace(/[^\d+]/g, '');
  return `tel:${propre}`;
}

function getLienWhatsApp(client: ProfilClientCrm, boutique: string, devise: string): string {
  let chiffres = (client.telephone ?? '').trim().replace(/^00/, '').replace(/\D/g, '');
  if (chiffres.length === 8) chiffres = `223${chiffres}`;
  const msg =
    client.creditEnCours > 0
      ? `Bonjour ${client.nom}, petit rappel de ${boutique} : votre solde en cours est de ${formatPrix(client.creditEnCours, devise)}. Merci pour votre confiance !`
      : `Bonjour ${client.nom}, merci pour votre fidélité chez ${boutique} ! Nous restons à votre disposition.`;
  return chiffres
    ? `https://wa.me/${chiffres}?text=${encodeURIComponent(msg)}`
    : `https://wa.me/?text=${encodeURIComponent(msg)}`;
}

export default function ClientsPage({
  ventes,
  parametres,
  peutVendre,
  onNouvelleVenteClient,
}: ClientsPageProps) {
  const [recherche, setRecherche] = useState('');
  const [filtre, setFiltre] = useState<FiltreClient>('tous');
  const [clientSelectionne, setClientSelectionne] = useState<ProfilClientCrm | null>(null);

  const tousClients = useMemo(() => construireProfilsClients(ventes), [ventes]);
  const devise = parametres.devise || 'FCFA';

  const limite30j = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString();
  }, []);

  const stats = useMemo(() => {
    const avecCredit = tousClients.filter((c) => c.creditEnCours > 0).length;
    const totalCredit = tousClients.reduce((s, c) => s + c.creditEnCours, 0);
    const recents = tousClients.filter((c) => c.dernierAchat >= limite30j).length;
    const vip = tousClients.filter((c) => c.nbFactures >= 2).length;
    return { avecCredit, totalCredit, recents, vip };
  }, [tousClients, limite30j]);

  const clientsFiltres = useMemo(() => {
    const terme = recherche.trim().toLowerCase();
    const snNorm = normaliserNumeroSerie(terme);
    return tousClients.filter((c) => {
      if (filtre === 'credit' && c.creditEnCours <= 0) return false;
      if (filtre === 'recents' && c.dernierAchat < limite30j) return false;
      if (filtre === 'vip' && c.nbFactures < 2) return false;

      if (!terme) return true;
      const matchSerie = c.seriesAchetees.some(
        (sn) =>
          sn.toLowerCase().includes(terme) ||
          (snNorm.length >= 2 && normaliserNumeroSerie(sn).includes(snNorm))
      );
      const matchFacture = c.ventes.some((v) => v.numeroFacture.toLowerCase().includes(terme));
      return (
        c.nom.toLowerCase().includes(terme) ||
        (c.telephone ?? '').toLowerCase().includes(terme) ||
        matchSerie ||
        matchFacture
      );
    });
  }, [tousClients, recherche, filtre, limite30j]);

  return (
    <div className="space-y-4">
      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Clients enregistrés</span>
            <Users className="h-4 w-4 text-[#0A3072] dark:text-blue-400" />
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
            {tousClients.length}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Actifs (30 jours)</div>
          <div className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
            {stats.recents}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Clients fidèles (2+ achats)</div>
          <div className="mt-1 font-mono text-2xl font-bold text-blue-700 tabular-nums dark:text-blue-400">
            {stats.vip}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Soldes crédit dus</span>
            <CreditCard className="h-4 w-4 text-orange-600 dark:text-orange-400" />
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-orange-600 tabular-nums dark:text-orange-400">
            {formatPrix(stats.totalCredit, devise)}
          </div>
        </div>
      </div>

      {/* Recherche et filtres */}
      <section className="flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Chercher un client, téléphone, facture ou IMEI / S/N..."
            className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          {(
            [
              { id: 'tous', label: `Tous (${tousClients.length})` },
              { id: 'credit', label: `Crédit (${stats.avecCredit})` },
              { id: 'recents', label: `30j (${stats.recents})` },
              { id: 'vip', label: `Fidèles (${stats.vip})` },
            ] as { id: FiltreClient; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFiltre(tab.id)}
              className={`h-8 rounded-md px-2.5 text-xs font-semibold transition-colors ${
                filtre === tab.id
                  ? 'bg-[#0A3072] text-white shadow-sm dark:bg-blue-700'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {/* Liste */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {clientsFiltres.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            {tousClients.length === 0
              ? 'Aucun client nommé enregistré. Saisissez un nom ou téléphone lors de vos ventes pour alimenter le CRM automatiquement.'
              : 'Aucun client ne correspond à votre recherche.'}
          </p>
        ) : (
          <>
            {/* Mobile cards */}
            <div className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
              {clientsFiltres.map((c) => (
                <div key={c.cle} className="space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          {c.nom}
                        </span>
                        {c.nbFactures >= 2 && (
                          <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-[#0A3072] dark:bg-blue-950/60 dark:text-blue-300">
                            Fidèle
                          </span>
                        )}
                        {c.creditEnCours > 0 && (
                          <span className="rounded bg-orange-100 px-1.5 py-0.5 text-[10px] font-bold text-orange-700 dark:bg-orange-950/60 dark:text-orange-300">
                            Crédit dû
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {c.telephone || 'Sans téléphone'} · {c.nbFactures} achat(s)
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Dernier achat : {formatDateCourte(c.dernierAchat)}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="font-mono text-sm font-bold text-slate-900 tabular-nums dark:text-slate-100">
                        {formatPrix(c.totalAchats, devise)}
                      </div>
                      {c.creditEnCours > 0 && (
                        <div className="font-mono text-[11px] font-semibold text-orange-600 tabular-nums dark:text-orange-400">
                          Dû : {formatPrix(c.creditEnCours, devise)}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setClientSelectionne(c)}
                      className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Historique
                    </button>
                    {peutVendre && (
                      <button
                        type="button"
                        onClick={() =>
                          onNouvelleVenteClient({ nom: c.nom, telephone: c.telephone })
                        }
                        className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#0A3072] px-3 text-xs font-semibold text-white hover:bg-blue-900"
                      >
                        <ShoppingCart className="h-3.5 w-3.5" />
                        Vendre
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="bg-[#0D357A] text-xs font-semibold text-white dark:bg-slate-800">
                    <th className="px-4 py-3">Client</th>
                    <th className="px-4 py-3 text-center">Achats</th>
                    <th className="px-4 py-3">Dernier achat</th>
                    <th className="px-4 py-3 text-right">Total dépensé</th>
                    <th className="px-4 py-3 text-right">Crédit dû</th>
                    <th className="px-4 py-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {clientsFiltres.map((c) => (
                    <tr key={c.cle} className="hover:bg-slate-50 dark:hover:bg-slate-800/60">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {c.nom}
                          </span>
                          {c.nbFactures >= 2 && (
                            <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-[#0A3072] dark:bg-blue-950/60 dark:text-blue-300">
                              Fidèle
                            </span>
                          )}
                          {c.nbCreditsRetard > 0 && (
                            <span className="rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-700 dark:bg-red-950/60 dark:text-red-300">
                              Retard
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono">{c.telephone || 'Sans téléphone'}</span>
                          {c.seriesAchetees.length > 0 && (
                            <span>· {c.seriesAchetees.length} IMEI/S/N</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center font-mono text-xs font-semibold text-slate-700 tabular-nums dark:text-slate-300">
                        {c.nbFactures}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                        {formatDateCourte(c.dernierAchat)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-bold text-slate-900 tabular-nums dark:text-slate-100">
                        {formatPrix(c.totalAchats, devise)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-semibold tabular-nums">
                        {c.creditEnCours > 0 ? (
                          <span className="text-orange-600 dark:text-orange-400">
                            {formatPrix(c.creditEnCours, devise)}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1.5">
                          <a
                            href={getLienWhatsApp(c, parametres.nomBoutique, devise)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-[#16A34A] text-white hover:bg-[#15803D]"
                            title="Contacter sur WhatsApp"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                          </a>
                          {c.telephone && (
                            <a
                              href={getLienAppel(c.telephone)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                              title="Appeler"
                            >
                              <Phone className="h-3.5 w-3.5" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => setClientSelectionne(c)}
                            className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Historique
                          </button>
                          {peutVendre && (
                            <button
                              type="button"
                              onClick={() =>
                                onNouvelleVenteClient({ nom: c.nom, telephone: c.telephone })
                              }
                              className="inline-flex h-8 items-center gap-1 rounded-md bg-[#0A3072] px-2.5 text-xs font-semibold text-white hover:bg-blue-900"
                            >
                              <ShoppingCart className="h-3.5 w-3.5" />
                              Vendre
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Modale fiche client & historique complet + garanties */}
      {clientSelectionne && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 dark:bg-slate-950/75">
          <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl dark:border dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <div className="mb-4 flex items-start justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  {clientSelectionne.nom}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {clientSelectionne.telephone || 'Sans téléphone'} · Client depuis le{' '}
                  {formatDateCourte(clientSelectionne.premierAchat)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setClientSelectionne(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Total achats</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-slate-900 tabular-nums dark:text-slate-100">
                  {formatPrix(clientSelectionne.totalAchats, devise)}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Factures</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-slate-900 tabular-nums dark:text-slate-100">
                  {clientSelectionne.nbFactures} ({clientSelectionne.nbArticles} art.)
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Remises reçues</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-amber-700 tabular-nums dark:text-amber-400">
                  {formatPrix(clientSelectionne.totalRemises, devise)}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Crédit restant</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-orange-600 tabular-nums dark:text-orange-400">
                  {formatPrix(clientSelectionne.creditEnCours, devise)}
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Historique des factures &amp; garanties
              </h4>
              {clientSelectionne.ventes.map((v) => {
                const annulee = v.statut === 'annulee';
                return (
                  <div
                    key={v.id}
                    className={`rounded-xl border border-slate-200 p-3 dark:border-slate-700 ${
                      annulee ? 'bg-red-50/40 opacity-75 dark:bg-red-950/10' : 'bg-white dark:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className={`font-mono text-xs font-bold ${annulee ? 'text-red-600 line-through' : 'text-blue-700 dark:text-blue-400'}`}>
                          {v.numeroFacture}
                        </span>
                        {annulee && (
                          <span className="ml-2 rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-700">
                            ANNULÉE
                          </span>
                        )}
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {formatDateHeure(v.date)} · {v.estCredit ? 'Crédit' : v.modePaiement}
                        </div>
                      </div>
                      <div className="font-mono text-sm font-bold text-slate-900 tabular-nums dark:text-slate-100">
                        {formatPrix(v.total, devise)}
                      </div>
                    </div>

                    <div className="mt-2 space-y-1 text-xs">
                      {v.lignes.map((l) => {
                        const garantie = evaluerStatutGarantie(l.dateFinGarantie);
                        return (
                          <div
                            key={`${v.id}-${l.produitId}`}
                            className="flex flex-col gap-0.5 rounded bg-slate-50 px-2.5 py-1.5 dark:bg-slate-900/60"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-medium text-slate-800 dark:text-slate-200">
                                {l.quantite}× {l.nomProduit}
                              </span>
                              <span className="font-mono text-slate-600 tabular-nums dark:text-slate-400">
                                {formatPrix(l.sousTotal, devise)}
                              </span>
                            </div>
                            {l.numerosSerie && l.numerosSerie.length > 0 && (
                              <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                                IMEI/S/N : {l.numerosSerie.join(' · ')}
                              </div>
                            )}
                            {garantie.statut !== 'aucune' && l.dateFinGarantie && (
                              <div
                                className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                                  garantie.statut === 'active'
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-red-600 dark:text-red-400'
                                }`}
                              >
                                <ShieldCheck className="h-3 w-3" />
                                {garantie.statut === 'active'
                                  ? `Garantie active jusqu'au ${formatDateCourte(l.dateFinGarantie)} (${garantie.joursRestants}j)`
                                  : `Garantie expirée le ${formatDateCourte(l.dateFinGarantie)}`}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <a
                href={getLienWhatsApp(clientSelectionne, parametres.nomBoutique, devise)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#16A34A] px-4 text-xs font-semibold text-white hover:bg-[#15803D]"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp
              </a>
              {peutVendre && (
                <button
                  type="button"
                  onClick={() => {
                    const c = clientSelectionne;
                    setClientSelectionne(null);
                    onNouvelleVenteClient({ nom: c.nom, telephone: c.telephone });
                  }}
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#0A3072] px-4 text-xs font-semibold text-white hover:bg-blue-900"
                >
                  <ShoppingCart className="h-4 w-4" />
                  Nouvelle vente pour ce client
                </button>
              )}
              <button
                type="button"
                onClick={() => setClientSelectionne(null)}
                className="h-10 rounded-lg border border-slate-200 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
