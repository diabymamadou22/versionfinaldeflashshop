import { FormEvent, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Lock,
  Mail,
  ShieldBan,
  ShieldCheck,
  ShieldPlus,
  Trash2,
  Users,
} from 'lucide-react';
import {
  EntreeSuperviseur,
  construireVueSuperviseurs,
  normaliserEmailAdmin,
  validerEmailAdmin,
} from '../services/admins';
import { LIBELLES_ROLE } from '../services/auth';
import { BOOTSTRAP_ADMIN_EMAIL } from '../services/firebase';
import { AdminAutorise, ProfilStaff, RoleAssignable, StatutStaff } from '../types';
import { formatDateHeure } from '../utils/format';

interface UtilisateursPageProps {
  staff: ProfilStaff[];
  adminsAutorises: AdminAutorise[];
  utilisateurConnecteId: string;
  emailConnecte: string;
  onMettreAJourStaff: (cible: ProfilStaff, role: RoleAssignable, status: StatutStaff) => Promise<void>;
  onSupprimerStaff: (cible: ProfilStaff) => Promise<void>;
  onAjouterAdminAutorise: (
    email: string,
    label?: string,
    membreExistant?: ProfilStaff
  ) => Promise<void>;
  onRetirerAdminAutorise: (
    email: string,
    membreExistant: ProfilStaff | undefined,
    retrograderMembre: boolean
  ) => Promise<void>;
  onRetourParametres: () => void;
}

const LIBELLE_STATUT: Record<StatutStaff, string> = {
  pending: 'En attente',
  active: 'Actif',
  revoked: 'Désactivé',
};

export default function UtilisateursPage({
  staff,
  adminsAutorises,
  utilisateurConnecteId,
  emailConnecte,
  onMettreAJourStaff,
  onSupprimerStaff,
  onAjouterAdminAutorise,
  onRetirerAdminAutorise,
  onRetourParametres,
}: UtilisateursPageProps) {
  const [enCoursUid, setEnCoursUid] = useState<string | null>(null);
  const [confirmationSuppression, setConfirmationSuppression] = useState<ProfilStaff | null>(null);
  const [confirmationRetraitAdmin, setConfirmationRetraitAdmin] =
    useState<EntreeSuperviseur | null>(null);
  const [retrograderEnCaissier, setRetrograderEnCaissier] = useState(true);

  const [emailAdminInput, setEmailAdminInput] = useState('');
  const [labelAdminInput, setLabelAdminInput] = useState('');
  const [erreurFormAdmin, setErreurFormAdmin] = useState('');
  const [ajoutAdminEnCours, setAjoutAdminEnCours] = useState(false);

  const [info, setInfo] = useState('');
  const [erreur, setErreur] = useState('');

  const enAttente = staff.filter((s) => s.status === 'pending');
  const emailConnecteNorm = normaliserEmailAdmin(emailConnecte);

  const vueSuperviseurs = useMemo(
    () => construireVueSuperviseurs(adminsAutorises, staff, BOOTSTRAP_ADMIN_EMAIL),
    [adminsAutorises, staff]
  );

  const afficherInfo = (msg: string) => {
    setInfo(msg);
    setTimeout(() => setInfo(''), 4000);
  };

  const executer = async (
    cible: ProfilStaff,
    role: RoleAssignable,
    status: StatutStaff,
    msg: string
  ) => {
    setErreur('');
    setInfo('');
    setEnCoursUid(cible.uid);
    try {
      await onMettreAJourStaff(cible, role, status);
      afficherInfo(msg);
    } catch (err) {
      setErreur(err instanceof Error ? err.message : 'Impossible de mettre à jour ce compte.');
    } finally {
      setEnCoursUid(null);
    }
  };

  const confirmerSuppression = async (cible: ProfilStaff) => {
    setErreur('');
    setEnCoursUid(cible.uid);
    try {
      await onSupprimerStaff(cible);
      setConfirmationSuppression(null);
    } catch (err) {
      setErreur(err instanceof Error ? err.message : 'Suppression refusée.');
    } finally {
      setEnCoursUid(null);
    }
  };

  const soumettreAdminAutorise = async (e: FormEvent) => {
    e.preventDefault();
    setErreurFormAdmin('');
    setErreur('');
    setInfo('');

    const validation = validerEmailAdmin(
      emailAdminInput,
      adminsAutorises.map((a) => a.email),
      BOOTSTRAP_ADMIN_EMAIL
    );
    if (!validation.valide || !validation.email) {
      setErreurFormAdmin(validation.erreur || 'Adresse email invalide.');
      return;
    }

    const emailValide = validation.email;
    const membreExistant = staff.find((m) => normaliserEmailAdmin(m.email) === emailValide);

    setAjoutAdminEnCours(true);
    try {
      await onAjouterAdminAutorise(emailValide, labelAdminInput, membreExistant);
      setEmailAdminInput('');
      setLabelAdminInput('');
      afficherInfo(
        membreExistant
          ? `${membreExistant.nom} (${emailValide}) est maintenant administrateur actif.`
          : `${emailValide} est autorisé : il obtiendra le rôle Administrateur dès sa connexion Google.`
      );
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "Impossible d'ajouter cette adresse.");
    } finally {
      setAjoutAdminEnCours(false);
    }
  };

  const preAutoriserMembreExistant = async (entree: EntreeSuperviseur) => {
    setErreur('');
    setInfo('');
    setEnCoursUid(`allow:${entree.email}`);
    try {
      await onAjouterAdminAutorise(
        entree.email,
        entree.membreStaff?.nom,
        entree.membreStaff
      );
      afficherInfo(`${entree.email} est maintenant inscrit dans la liste des administrateurs autorisés.`);
    } catch (err) {
      setErreur(err instanceof Error ? err.message : 'Autorisation refusée.');
    } finally {
      setEnCoursUid(null);
    }
  };

  const ouvrirModalRetrait = (entree: EntreeSuperviseur) => {
    const aUnCompteActifAdmin =
      entree.membreStaff &&
      entree.membreStaff.uid !== utilisateurConnecteId &&
      entree.membreStaff.role === 'admin' &&
      entree.membreStaff.status === 'active';
    setRetrograderEnCaissier(Boolean(aUnCompteActifAdmin));
    setConfirmationRetraitAdmin(entree);
  };

  const confirmerRetraitAdmin = async (entree: EntreeSuperviseur) => {
    setErreur('');
    setInfo('');
    setEnCoursUid(`allow:${entree.email}`);
    try {
      await onRetirerAdminAutorise(
        entree.email,
        entree.membreStaff,
        retrograderEnCaissier
      );
      setConfirmationRetraitAdmin(null);
      afficherInfo(
        retrograderEnCaissier && entree.membreStaff?.role === 'admin'
          ? `Autorisation admin retirée et ${entree.membreStaff.nom} rétrogradé en caissier.`
          : `Autorisation admin retirée pour ${entree.email}.`
      );
    } catch (err) {
      setErreur(err instanceof Error ? err.message : 'Retrait refusé.');
    } finally {
      setEnCoursUid(null);
    }
  };

  const emailCorrespondantSaisi = useMemo(() => {
    const norm = normaliserEmailAdmin(emailAdminInput);
    if (!norm) return null;
    return staff.find((m) => normaliserEmailAdmin(m.email) === norm) ?? null;
  }, [emailAdminInput, staff]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onRetourParametres}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" />
          <span>Retour aux paramètres</span>
        </button>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {vueSuperviseurs.nbActifs} admin(s) actif(s) · {staff.length} compte(s) ·{' '}
          {enAttente.length} en attente
        </span>
      </div>

      {info && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {info}
        </div>
      )}

      {erreur && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          {erreur}
        </div>
      )}

      {/* Panneau de configuration des rôles administrateurs */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 px-4 py-3.5 dark:border-slate-800 sm:px-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#0A3072] dark:text-blue-400" />
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 sm:text-base">
                  Supervision multi-administrateurs
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Autorisez plusieurs adresses email Google à superviser la boutique simultanément.
                  Chaque adresse ajoutée obtient automatiquement le rôle Administrateur dès sa
                  connexion.
                </p>
              </div>
            </div>
            <div className="text-right text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {vueSuperviseurs.nbActifs}
              </span>{' '}
              actif(s) ·{' '}
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {vueSuperviseurs.nbEnAttenteConnexion}
              </span>{' '}
              en attente de 1re connexion
            </div>
          </div>

          <form
            onSubmit={soumettreAdminAutorise}
            className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto]"
          >
            <div>
              <label htmlFor="admin-email-input" className="sr-only">
                Adresse email Google administrateur
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="admin-email-input"
                  type="email"
                  required
                  value={emailAdminInput}
                  onChange={(e) => {
                    setEmailAdminInput(e.target.value);
                    if (erreurFormAdmin) setErreurFormAdmin('');
                  }}
                  placeholder="ex: associe@gmail.com"
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0A3072] focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label htmlFor="admin-label-input" className="sr-only">
                Nom ou fonction (optionnel)
              </label>
              <input
                id="admin-label-input"
                type="text"
                maxLength={120}
                value={labelAdminInput}
                onChange={(e) => setLabelAdminInput(e.target.value)}
                placeholder="Nom ou fonction (optionnel)"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0A3072] focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <button
              type="submit"
              disabled={ajoutAdminEnCours}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[#0A3072] px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-900 disabled:opacity-60 sm:text-sm"
            >
              <ShieldPlus className="h-4 w-4 shrink-0" />
              <span>{ajoutAdminEnCours ? 'Ajout...' : 'Autoriser'}</span>
            </button>
          </form>

          {emailCorrespondantSaisi && !erreurFormAdmin && (
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
              Compte existant détecté : <strong>{emailCorrespondantSaisi.nom}</strong> (
              {LIBELLES_ROLE[emailCorrespondantSaisi.role]},{' '}
              {LIBELLE_STATUT[emailCorrespondantSaisi.status]}). Il sera immédiatement promu
              Administrateur actif.
            </p>
          )}

          {erreurFormAdmin && (
            <p className="mt-2 text-xs font-semibold text-red-600 dark:text-red-400">
              {erreurFormAdmin}
            </p>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-300">
                <th className="px-4 py-2.5">Adresse email</th>
                <th className="px-4 py-2.5">Statut</th>
                <th className="px-4 py-2.5">Origine / Ajout</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {vueSuperviseurs.entrees.map((entree) => {
                const estMoi =
                  entree.email === emailConnecteNorm ||
                  entree.membreStaff?.uid === utilisateurConnecteId;
                const occupe =
                  enCoursUid === `allow:${entree.email}` ||
                  (entree.membreStaff ? enCoursUid === entree.membreStaff.uid : false);

                return (
                  <tr key={entree.email} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {entree.email} {estMoi ? '(vous)' : ''}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {entree.membreStaff?.nom && entree.membreStaff.nom !== entree.label
                          ? `${entree.membreStaff.nom}${entree.label ? ` · ${entree.label}` : ''}`
                          : entree.label || 'Administrateur autorisé'}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {entree.statut === 'principal' && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0A3072] dark:text-blue-400">
                          <Lock className="h-3.5 w-3.5" />
                          Principal · Actif
                        </span>
                      )}
                      {entree.statut === 'actif' && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Actif
                        </span>
                      )}
                      {entree.statut === 'promu_equipe' && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Actif · Équipe
                        </span>
                      )}
                      {entree.statut === 'en_attente_connexion' && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-400">
                          <Clock className="h-3.5 w-3.5" />
                          En attente de connexion
                        </span>
                      )}
                      {entree.statut === 'compte_desactive' && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 dark:text-red-400">
                          <ShieldBan className="h-3.5 w-3.5" />
                          Compte désactivé
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {entree.estPrincipal
                        ? 'Accès permanent'
                        : entree.addedAt
                          ? `${formatDateHeure(entree.addedAt)}${entree.addedByName ? ` · par ${entree.addedByName}` : ''}`
                          : 'Promu manuellement'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                        {entree.statut === 'compte_desactive' && entree.membreStaff && (
                          <button
                            type="button"
                            disabled={occupe}
                            onClick={() =>
                              void executer(
                                entree.membreStaff!,
                                'admin',
                                'active',
                                `${entree.membreStaff!.nom} est réactivé comme administrateur.`
                              )
                            }
                            className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Réactiver
                          </button>
                        )}
                        {entree.statut === 'promu_equipe' && (
                          <button
                            type="button"
                            disabled={occupe}
                            onClick={() => void preAutoriserMembreExistant(entree)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                          >
                            <ShieldPlus className="h-3.5 w-3.5" />
                            Pré-autoriser
                          </button>
                        )}
                        {entree.estPrincipal ? (
                          <span className="inline-flex h-8 items-center gap-1 px-2 text-xs text-slate-400">
                            <Lock className="h-3.5 w-3.5" />
                            Protégé
                          </span>
                        ) : entree.estPreAutorise && !estMoi ? (
                          <button
                            type="button"
                            disabled={occupe}
                            onClick={() => ouvrirModalRetrait(entree)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-200 px-2.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40"
                            title="Retirer l'autorisation administrateur"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Retirer
                          </button>
                        ) : estMoi && entree.estPreAutorise ? (
                          <span className="px-2 text-xs text-slate-400">Session active</span>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Équipe & contrôle d'accès */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 dark:border-slate-800 sm:px-5">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#0A3072] dark:text-blue-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 sm:text-base">
              Équipe & contrôle d&apos;accès
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Les autres employés se connectent via <strong>Continuer avec Google</strong> puis sont
            activés ici.
          </p>
        </div>

        {staff.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Aucun compte employé enregistré pour le moment.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-300">
                  <th className="px-4 py-2.5">Employé</th>
                  <th className="px-4 py-2.5">Statut</th>
                  <th className="px-4 py-2.5">Rôle</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {staff.map((membre) => {
                  const estMoi = membre.uid === utilisateurConnecteId;
                  const occupe = enCoursUid === membre.uid;
                  return (
                    <tr key={membre.uid} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {membre.nom} {estMoi ? '(vous)' : ''}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {membre.email}
                          {membre.createdAt ? ` · ${formatDateHeure(membre.createdAt)}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold ${
                            membre.status === 'active'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : membre.status === 'pending'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-red-700 dark:text-red-400'
                          }`}
                        >
                          {membre.status === 'pending' ? (
                            <Clock className="h-3.5 w-3.5" />
                          ) : membre.status === 'active' ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : (
                            <ShieldBan className="h-3.5 w-3.5" />
                          )}
                          {LIBELLE_STATUT[membre.status]}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`Rôle de ${membre.nom}`}
                          value={membre.role}
                          disabled={estMoi || occupe}
                          onChange={(e) => {
                            const nouveauRole = e.target.value as RoleAssignable;
                            void executer(
                              membre,
                              nouveauRole,
                              membre.status,
                              `Rôle de ${membre.nom} mis à jour : ${LIBELLES_ROLE[nouveauRole]}.`
                            );
                          }}
                          className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-900 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                        >
                          <option value="caissier">Caissier</option>
                          <option value="comptable">Comptable</option>
                          <option value="admin">Administrateur</option>
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                          {membre.status !== 'active' && (
                            <button
                              type="button"
                              disabled={occupe}
                              onClick={() =>
                                void executer(
                                  membre,
                                  membre.role,
                                  'active',
                                  `${membre.nom} est maintenant actif.`
                                )
                              }
                              className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Activer
                            </button>
                          )}
                          {membre.status === 'active' && !estMoi && (
                            <button
                              type="button"
                              disabled={occupe}
                              onClick={() =>
                                void executer(
                                  membre,
                                  membre.role,
                                  'revoked',
                                  `Accès révoqué pour ${membre.nom}.`
                                )
                              }
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-60 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                            >
                              <ShieldBan className="h-3.5 w-3.5" />
                              Désactiver
                            </button>
                          )}
                          {!estMoi && (
                            <button
                              type="button"
                              disabled={occupe}
                              onClick={() => setConfirmationSuppression(membre)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40"
                              aria-label={`Supprimer ${membre.nom}`}
                              title="Supprimer le profil"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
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

      {confirmationRetraitAdmin && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Retirer cette adresse administrateur ?
            </h3>
            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">
              <strong>{confirmationRetraitAdmin.email}</strong> ne recevra plus automatiquement le
              rôle Administrateur à la connexion.
            </p>
            {confirmationRetraitAdmin.membreStaff &&
              confirmationRetraitAdmin.membreStaff.uid !== utilisateurConnecteId &&
              confirmationRetraitAdmin.membreStaff.role === 'admin' && (
                <label className="mt-3 flex cursor-pointer items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={retrograderEnCaissier}
                    onChange={(e) => setRetrograderEnCaissier(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#0A3072]"
                  />
                  <span>
                    Rétrograder aussi <strong>{confirmationRetraitAdmin.membreStaff.nom}</strong> en{' '}
                    <strong>Caissier</strong> pour retirer immédiatement son accès administrateur.
                  </span>
                </label>
              )}
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmationRetraitAdmin(null)}
                className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => void confirmerRetraitAdmin(confirmationRetraitAdmin)}
                className="h-9 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700"
              >
                Retirer
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmationSuppression && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Supprimer ce compte ?
            </h3>
            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">
              {confirmationSuppression.nom} ({confirmationSuppression.email}) perdra immédiatement
              l&apos;accès à la boutique.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmationSuppression(null)}
                className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => void confirmerSuppression(confirmationSuppression)}
                className="h-9 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700"
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
