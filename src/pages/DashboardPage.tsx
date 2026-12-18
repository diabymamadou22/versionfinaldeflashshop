import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  CreditCard,
  Package,
  ShoppingCart,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PeriodeGraphique, calculerAnalytiquePeriode } from '../services/analytics';
import { peutAccederPage } from '../services/auth';
import { BaseDonnees, PageId, RoleUtilisateur } from '../types';
import { formatDateHeure, formatPrix, getStatutStock } from '../utils/format';

interface DashboardPageProps {
  donnees: BaseDonnees;
  role: RoleUtilisateur;
  onAllerPage: (page: PageId) => void;
}

function formatCourt(val: number): string {
  if (Math.abs(val) >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
  if (Math.abs(val) >= 1_000) return `${Math.round(val / 1_000)}k`;
  return String(Math.round(val));
}

export default function DashboardPage({ donnees, role, onAllerPage }: DashboardPageProps) {
  const { produits, ventes, depenses, parametres } = donnees;
  const [periode, setPeriode] = useState<PeriodeGraphique>(7);

  const resume = useMemo(() => {
    const ventesValides = ventes.filter((v) => v.statut !== 'annulee');
    const chiffreAffaires = ventesValides.reduce(
      (acc, v) => acc + (v.estCredit ? Math.min(v.total, v.montantPaye ?? 0) : v.total),
      0
    );
    const creditsEnCours = ventesValides.reduce(
      (acc, v) => acc + (v.estCredit ? Math.max(0, v.total - (v.montantPaye ?? 0)) : 0),
      0
    );
    const nbCreditsOuverts = ventesValides.filter(
      (v) => v.estCredit && v.total - (v.montantPaye ?? 0) > 0
    ).length;
    const valeurStock = produits.reduce((acc, p) => acc + p.prixAchat * p.stock, 0);
    const totalDepenses = depenses.reduce((acc, d) => acc + d.montant, 0);
    const alertes = produits.filter((p) => getStatutStock(p.stock, p.seuil) !== 'en_stock');

    return {
      chiffreAffaires,
      creditsEnCours,
      nbCreditsOuverts,
      valeurStock,
      totalDepenses,
      nombreVentes: ventesValides.length,
      alertes,
    };
  }, [produits, ventes, depenses]);

  const analytique = useMemo(
    () => calculerAnalytiquePeriode(ventes, depenses, periode),
    [ventes, depenses, periode]
  );

  const totalMixPaiements = useMemo(
    () => analytique.repartitionPaiements.reduce((s, p) => s + p.montant, 0),
    [analytique.repartitionPaiements]
  );

  const dernieresVentes = ventes.slice(0, 5);
  const devise = parametres.devise || 'FCFA';

  return (
    <div className="space-y-6">
      {/* Cartes statistiques principales */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">CA encaissé</span>
            <TrendingUp className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
            {formatPrix(resume.chiffreAffaires, devise)}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {resume.nombreVentes} vente(s) · Crédits dus :{' '}
            <span className="font-semibold text-orange-600 dark:text-orange-400">
              {formatPrix(resume.creditsEnCours, devise)}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Valeur du stock (achat)
            </span>
            <Boxes className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
            {formatPrix(resume.valeurStock, devise)}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {produits.length} référence(s) au catalogue
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total des dépenses
            </span>
            <ShoppingCart className="h-4 w-4 text-slate-600 dark:text-slate-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
            {formatPrix(resume.totalDepenses, devise)}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {depenses.length} dépense(s) saisie(s)
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Alertes de stock
            </span>
            <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-amber-600 tabular-nums dark:text-amber-400">
            {resume.alertes.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Produits à réapprovisionner
          </div>
        </div>
      </div>

      {/* Analytique soir : Tendance CA / Bénéfice + Répartition des paiements */}
      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Tendance revenus, bénéfices &amp; paiements
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Bilan des {periode} derniers jours (factures annulées exclues)
            </p>
          </div>
          <div className="inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {([7, 30, 90] as PeriodeGraphique[]).map((j) => (
              <button
                key={j}
                type="button"
                onClick={() => setPeriode(j)}
                className={`h-8 rounded-md px-3 text-xs font-semibold transition-colors ${
                  periode === j
                    ? 'bg-[#0A3072] text-white shadow-sm dark:bg-blue-700'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {j} jours
              </button>
            ))}
          </div>
        </div>

        {/* Bandeau indicateurs période */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg bg-slate-50 px-3 py-2.5 dark:bg-slate-800/70">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">CA période</div>
            <div className="font-mono text-sm font-bold text-[#0A3072] tabular-nums dark:text-blue-400">
              {formatPrix(analytique.caPeriode, devise)}
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 px-3 py-2.5 dark:bg-slate-800/70">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Bénéfice net estimé</div>
            <div
              className={`font-mono text-sm font-bold tabular-nums ${
                analytique.beneficePeriode >= 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              {formatPrix(analytique.beneficePeriode, devise)}
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 px-3 py-2.5 dark:bg-slate-800/70">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Panier moyen</div>
            <div className="font-mono text-sm font-bold text-slate-900 tabular-nums dark:text-slate-100">
              {formatPrix(analytique.panierMoyen, devise)}
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 px-3 py-2.5 dark:bg-slate-800/70">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Marge brute / Remises
            </div>
            <div className="font-mono text-sm font-bold text-slate-900 tabular-nums dark:text-slate-100">
              {analytique.tauxMargePct}%{' '}
              <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                (-{formatCourt(analytique.remisesPeriode)})
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Graphique aire CA vs Bénéfice */}
          <div className="lg:col-span-8">
            <div className="mb-2 flex items-center gap-4 text-xs font-medium text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#0A3072] dark:bg-blue-500" />
                Chiffre d&apos;affaires
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
                Bénéfice net
              </span>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={analytique.tendance}
                  margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="gradCa" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0A3072" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#0A3072" stopOpacity={0.01} />
                    </linearGradient>
                    <linearGradient id="gradBenef" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#059669" stopOpacity={0.24} />
                      <stop offset="95%" stopColor="#059669" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    minTickGap={16}
                  />
                  <YAxis
                    tickFormatter={formatCourt}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    width={46}
                  />
                  <Tooltip
                    formatter={(value, name) => [
                      formatPrix(Number(value ?? 0), devise),
                      name === 'ca' ? "Chiffre d'affaires" : 'Bénéfice net',
                    ]}
                    contentStyle={{
                      borderRadius: '0.75rem',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="ca"
                    stroke="#0A3072"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#gradCa)"
                  />
                  <Area
                    type="monotone"
                    dataKey="benefice"
                    stroke="#059669"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#gradBenef)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Répartition des paiements */}
          <div className="flex flex-col lg:col-span-4">
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Répartition des paiements
            </h3>
            {analytique.repartitionPaiements.length === 0 ? (
              <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                Aucune vente sur les {periode} derniers jours.
              </div>
            ) : (
              <div className="flex flex-1 flex-col gap-3">
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={analytique.repartitionPaiements}
                        dataKey="montant"
                        nameKey="label"
                        innerRadius={46}
                        outerRadius={70}
                        paddingAngle={2}
                      >
                        {analytique.repartitionPaiements.map((entry) => (
                          <Cell key={entry.mode} fill={entry.couleur} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value) => formatPrix(Number(value ?? 0), devise)}
                        contentStyle={{
                          borderRadius: '0.75rem',
                          border: '1px solid #e2e8f0',
                          fontSize: '12px',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-1.5 text-xs">
                  {analytique.repartitionPaiements.map((entry) => {
                    const pct =
                      totalMixPaiements > 0
                        ? Math.round((entry.montant / totalMixPaiements) * 100)
                        : 0;
                    return (
                      <div key={entry.mode} className="flex items-center justify-between gap-2">
                        <span className="inline-flex min-w-0 items-center gap-2 text-slate-700 dark:text-slate-300">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: entry.couleur }}
                          />
                          <span className="truncate">{entry.label}</span>
                        </span>
                        <span className="shrink-0 font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                          {formatPrix(entry.montant, devise)} ({pct}%)
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Raccourcis d'action filtrés selon le rôle */}
      <div className="flex flex-wrap gap-2.5">
        {peutAccederPage(role, 'caisse') && (
          <button
            type="button"
            onClick={() => onAllerPage('caisse')}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 text-xs font-semibold text-white hover:bg-blue-800 sm:text-sm"
          >
            <ShoppingCart className="h-4 w-4" />
            Ouvrir la caisse
          </button>
        )}
        {peutAccederPage(role, 'produits') && (
          <button
            type="button"
            onClick={() => onAllerPage('produits')}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 sm:text-sm"
          >
            <Package className="h-4 w-4" />
            Gérer les produits
          </button>
        )}
        {peutAccederPage(role, 'clients') && (
          <button
            type="button"
            onClick={() => onAllerPage('clients')}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 sm:text-sm"
          >
            <Users className="h-4 w-4" />
            Clients (CRM)
          </button>
        )}
        {peutAccederPage(role, 'credits') && (
          <button
            type="button"
            onClick={() => onAllerPage('credits')}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-orange-200 bg-orange-50 px-3.5 text-xs font-semibold text-orange-700 hover:bg-orange-100 dark:border-orange-800/70 dark:bg-orange-950/40 dark:text-orange-300 dark:hover:bg-orange-900/40 sm:text-sm"
          >
            <CreditCard className="h-4 w-4" />
            Gérer les crédits ({resume.nbCreditsOuverts})
          </button>
        )}
        {peutAccederPage(role, 'stocks') && (
          <button
            type="button"
            onClick={() => onAllerPage('stocks')}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 sm:text-sm"
          >
            <Boxes className="h-4 w-4" />
            Entrée de stock
          </button>
        )}
      </div>

      {/* Deux colonnes : Dernières ventes + Alertes stock */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Dernières ventes
            </h2>
            <button
              type="button"
              onClick={() => onAllerPage('historique')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
            >
              Tout voir <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {dernieresVentes.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
              Aucune vente enregistrée pour le moment.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {dernieresVentes.map((v) => {
                const annulee = v.statut === 'annulee';
                return (
                  <div
                    key={v.id}
                    className={`flex items-center justify-between py-3 text-sm ${
                      annulee ? 'opacity-60' : ''
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                        <span className={annulee ? 'line-through' : ''}>
                          {v.numeroFacture} · {v.clientNom}
                        </span>
                        {annulee && (
                          <span className="rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-700 dark:bg-red-950/60 dark:text-red-300">
                            ANNULÉE
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {formatDateHeure(v.date)} · {v.modePaiement}
                      </div>
                    </div>
                    <div
                      className={`font-mono font-bold tabular-nums ${
                        annulee ? 'text-slate-400 line-through' : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {formatPrix(v.total, devise)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Produits sous le seuil
            </h2>
            {peutAccederPage(role, 'stocks') && (
              <button
                type="button"
                onClick={() => onAllerPage('stocks')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
              >
                Réapprovisionner <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {resume.alertes.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
              Tous les articles ont un niveau de stock normal.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {resume.alertes.map((p) => (
                <div key={p.id} className="flex items-center justify-between py-3 text-sm">
                  <div className="min-w-0 pr-3">
                    <div className="truncate font-semibold text-slate-900 dark:text-slate-100">
                      {p.nom}
                    </div>
                    <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                      Réf: {p.reference} · Seuil: {p.seuil}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 font-mono text-xs font-bold tabular-nums ${
                      p.stock === 0 ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {p.stock === 0 ? 'Rupture (0)' : `${p.stock} en stock`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
