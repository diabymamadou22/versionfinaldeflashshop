import { useMemo, useState } from 'react';
import { Download, Search, ShieldCheck } from 'lucide-react';
import { LIBELLES_ROLE } from '../services/auth';
import { EntreeAudit } from '../types';
import { formatDateHeure } from '../utils/format';

interface AuditLogPageProps {
  logs: EntreeAudit[];
}

const LIBELLES_ACTION: Record<string, string> = {
  'sale.create': 'Vente créée',
  'sale.discount': 'Vente avec remise',
  'sale.override_no_shift': 'Vente hors session',
  'sale.cancel': 'Vente annulée',
  'credit.repayment': 'Remboursement crédit',
  'product.create': 'Produit créé',
  'product.update': 'Produit / prix modifié',
  'product.delete': 'Produit supprimé',
  'category.create': 'Catégorie créée',
  'category.update': 'Catégorie modifiée',
  'category.delete': 'Catégorie supprimée',
  'serial.intake': 'Ajout IMEI / Série',
  'serial.delete': 'Suppression IMEI / Série',
  'stock.adjust': 'Ajustement de stock',
  'stock.inventory_batch': 'Inventaire physique',
  'expense.create': 'Dépense ajoutée',
  'expense.delete': 'Dépense supprimée',
  'cash_in.create': 'Apport caisse',
  'cash_in.delete': 'Apport supprimé',
  'shift.open': 'Ouverture de caisse',
  'shift.close': 'Clôture / Rapport Z',
  'staff.role_change': 'Rôle / accès modifié',
  'staff.delete': 'Employé supprimé',
  'settings.update': 'Paramètres modifiés',
  'migration.local_import': 'Import local → cloud',
};

export default function AuditLogPage({ logs }: AuditLogPageProps) {
  const [recherche, setRecherche] = useState('');
  const [categorieAction, setCategorieAction] = useState('tous');
  const [dateDebut, setDateDebut] = useState('');
  const [dateFin, setDateFin] = useState('');
  const [logDetailId, setLogDetailId] = useState<string | null>(null);

  const logsFiltres = useMemo(() => {
    const terme = recherche.trim().toLowerCase();
    return logs.filter((l) => {
      if (categorieAction !== 'tous' && !l.actionType.startsWith(categorieAction)) {
        return false;
      }
      const cleDate = l.timestamp.slice(0, 10);
      if (dateDebut && cleDate < dateDebut) return false;
      if (dateFin && cleDate > dateFin) return false;
      if (!terme) return true;
      return (
        l.summary.toLowerCase().includes(terme) ||
        l.actorName.toLowerCase().includes(terme) ||
        (l.beforeSummary ?? '').toLowerCase().includes(terme) ||
        (l.afterSummary ?? '').toLowerCase().includes(terme) ||
        l.entityId.toLowerCase().includes(terme)
      );
    });
  }, [logs, recherche, categorieAction, dateDebut, dateFin]);

  const exporterCsv = () => {
    const entetes = ['Date', 'Employe', 'Role', 'Action', 'Resume', 'Avant', 'Apres'];
    const echapper = (val?: string) => `"${(val ?? '').replace(/"/g, '""')}"`;
    const lignes = logsFiltres.map((l) =>
      [
        echapper(formatDateHeure(l.timestamp)),
        echapper(l.actorName),
        echapper(LIBELLES_ROLE[l.actorRole]),
        echapper(LIBELLES_ACTION[l.actionType] ?? l.actionType),
        echapper(l.summary),
        echapper(l.beforeSummary),
        echapper(l.afterSummary),
      ].join(';')
    );
    const csv = [entetes.join(';'), ...lignes].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `journal-audit-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#0A3072] dark:text-blue-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 sm:text-base">
              Journal d&apos;audit immuable ({logsFiltres.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={exporterCsv}
            disabled={logsFiltres.length === 0}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Download className="h-3.5 w-3.5" />
            Exporter CSV
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Employé, facture, IMEI…"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <select
            aria-label="Filtrer par type d'action"
            value={categorieAction}
            onChange={(e) => setCategorieAction(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="tous">Toutes les actions</option>
            <option value="sale.">Ventes & remises</option>
            <option value="credit.">Crédits</option>
            <option value="product.">Produits & prix</option>
            <option value="serial.">IMEI / Séries</option>
            <option value="stock.">Stocks & inventaire</option>
            <option value="shift.">Sessions de caisse</option>
            <option value="expense.">Dépenses</option>
            <option value="cash_in.">Apports caisse</option>
            <option value="staff.">Employés & rôles</option>
            <option value="settings.">Paramètres</option>
          </select>

          <input
            type="date"
            aria-label="Date début"
            value={dateDebut}
            onChange={(e) => setDateDebut(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />

          <input
            type="date"
            aria-label="Date fin"
            value={dateFin}
            onChange={(e) => setDateFin(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {logsFiltres.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
            Aucune entrée d&apos;audit ne correspond à ces filtres.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-300">
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Employé</th>
                  <th className="px-4 py-2.5">Action</th>
                  <th className="px-4 py-2.5">Détail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {logsFiltres.map((log) => {
                  const estSensible =
                    log.actionType.includes('delete') ||
                    log.actionType.includes('cancel') ||
                    log.actionType === 'sale.discount' ||
                    log.actionType === 'sale.override_no_shift';
                  const aDiff = Boolean(log.beforeSummary || log.afterSummary);
                  const ouvert = logDetailId === log.id;

                  return (
                    <tr
                      key={log.id}
                      onClick={() => aDiff && setLogDetailId(ouvert ? null : log.id)}
                      className={`${aDiff ? 'cursor-pointer' : ''} hover:bg-slate-50/70 dark:hover:bg-slate-800/40`}
                    >
                      <td className="px-4 py-2.5 align-top font-mono whitespace-nowrap text-slate-600 dark:text-slate-400 tabular-nums">
                        {formatDateHeure(log.timestamp)}
                      </td>
                      <td className="px-4 py-2.5 align-top whitespace-nowrap">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {log.actorName}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {LIBELLES_ROLE[log.actorRole]}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 align-top whitespace-nowrap">
                        <span
                          className={`font-semibold ${
                            log.actionType.includes('delete') || log.actionType.includes('cancel')
                              ? 'text-red-700 dark:text-red-400'
                              : estSensible
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          {LIBELLES_ACTION[log.actionType] ?? log.actionType}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 align-top text-slate-700 dark:text-slate-300">
                        <div>{log.summary}</div>
                        {ouvert && aDiff && (
                          <div className="mt-2 grid grid-cols-1 gap-1.5 border-t border-slate-100 pt-2 text-[11px] sm:grid-cols-2 dark:border-slate-800">
                            <div>
                              <span className="font-semibold text-slate-500">Avant : </span>
                              <span className="font-mono text-slate-700 dark:text-slate-300">
                                {log.beforeSummary || '—'}
                              </span>
                            </div>
                            <div>
                              <span className="font-semibold text-slate-500">Après : </span>
                              <span className="font-mono text-slate-900 dark:text-slate-100">
                                {log.afterSummary || '—'}
                              </span>
                            </div>
                          </div>
                        )}
                        {!ouvert && aDiff && (
                          <span className="mt-0.5 inline-block text-[11px] text-blue-700 dark:text-blue-400">
                            Cliquer pour voir avant / après
                          </span>
                        )}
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
