import { User, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { DONNEES_INITIALES } from '../data/initialData';
import {
  AdminAutorise,
  ApportCaisse,
  BaseDonnees,
  Categorie,
  Depense,
  EntreeAudit,
  MouvementStock,
  PaiementCredit,
  ParametresBoutique,
  Produit,
  ProfilStaff,
  RoleAssignable,
  SerieProduit,
  SessionCaisse,
  StatutStaff,
  Vente,
} from '../types';
import { genererId } from '../utils/format';
import { normaliserEmailAdmin } from './admins';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from './firebase';
import { obtenirCodeQrProduit } from './qrCode';
import { calculerDateFinGarantie, genererIdSerie, normaliserNumeroSerie } from './serials';
import { calculerEcartCaisse, calculerResumeSessionCaisse } from './shifts';

/**
 * Supprime récursivement les clés à `undefined` car Firestore rejette `undefined`.
 */
function nettoyerObjet<T>(obj: T): T {
  if (Array.isArray(obj)) {
    return obj.map((item) => nettoyerObjet(item)) as unknown as T;
  }
  if (obj !== null && typeof obj === 'object') {
    const res: Record<string, unknown> = {};
    for (const [cle, val] of Object.entries(obj as Record<string, unknown>)) {
      if (val !== undefined) {
        res[cle] = nettoyerObjet(val);
      }
    }
    return res as T;
  }
  return obj;
}

function tronquer(valeur: string | undefined, max: number): string | undefined {
  if (!valeur) return undefined;
  return valeur.length > max ? valeur.slice(0, max - 1) + '…' : valeur;
}

function roleVersAssignable(role: string): RoleAssignable {
  if (role === 'admin' || role === 'super_admin') return 'admin';
  if (role === 'comptable') return 'comptable';
  return 'caissier';
}

export interface ActeurAudit {
  uid: string;
  nom: string;
  role: RoleAssignable;
}

function construireAudit(
  acteur: ActeurAudit,
  actionType: string,
  entityType: string,
  entityId: string,
  summary: string,
  beforeSummary?: string,
  afterSummary?: string
): EntreeAudit {
  return nettoyerObjet({
    id: genererId('aud'),
    timestamp: new Date().toISOString(),
    actorUid: acteur.uid,
    actorName: tronquer(acteur.nom, 120) || 'Utilisateur',
    actorRole: roleVersAssignable(acteur.role),
    actionType: tronquer(actionType, 60) || 'action',
    entityType: tronquer(entityType, 60) || 'entity',
    entityId: tronquer(entityId, 128) || 'unknown',
    summary: tronquer(summary, 400) || actionType,
    beforeSummary: tronquer(beforeSummary, 800),
    afterSummary: tronquer(afterSummary, 800),
  });
}

// =========================================================================
// AUTHENTIFICATION & PROFILS STAFF
// =========================================================================

export async function seConnecterGoogle(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function seDeconnecterFirebase(): Promise<void> {
  await signOut(auth);
}

async function estEmailAdminAutorise(user: User): Promise<boolean> {
  if (!user.email || !user.emailVerified) return false;
  const emailLower = normaliserEmailAdmin(user.email);
  if (emailLower === normaliserEmailAdmin(BOOTSTRAP_ADMIN_EMAIL)) return true;
  try {
    const snap = await getDoc(doc(db, 'authorized_admins', emailLower));
    return snap.exists();
  } catch {
    return false;
  }
}

/**
 * Crée ou lit le profil employé cloud correspondant à l'utilisateur Google connecté.
 * Le propriétaire principal et les adresses pré-autorisées obtiennent automatiquement
 * le rôle `admin` actif; les autres comptes démarrent en `pending`.
 */
export async function assurerProfilStaff(user: User): Promise<ProfilStaff> {
  const ref = doc(db, 'staff', user.uid);
  try {
    const estBootstrap =
      user.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL && user.emailVerified;
    const estPreAutorise = estBootstrap || (await estEmailAdminAutorise(user));

    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as ProfilStaff;
      const doitPromouvoirBootstrap =
        estBootstrap && (data.role !== 'admin' || data.status !== 'active');
      const doitPromouvoirPreAutorise =
        estPreAutorise &&
        data.status !== 'revoked' &&
        (data.role !== 'admin' || data.status !== 'active');

      if (doitPromouvoirBootstrap || doitPromouvoirPreAutorise) {
        const maj: Partial<ProfilStaff> = {
          role: 'admin',
          status: 'active',
          updatedAt: new Date().toISOString(),
        };
        await updateDoc(ref, nettoyerObjet(maj));
        return { ...data, ...maj };
      }
      return data;
    }

    const now = new Date().toISOString();
    const nouveau: ProfilStaff = nettoyerObjet({
      uid: user.uid,
      email: (user.email || `${user.uid}@inconnu.local`).slice(0, 180),
      nom: (user.displayName || user.email?.split('@')[0] || 'Utilisateur').slice(0, 120),
      photoURL: user.photoURL ? user.photoURL.slice(0, 500) : undefined,
      role: estPreAutorise ? 'admin' : 'caissier',
      status: estPreAutorise ? 'active' : 'pending',
      createdAt: now,
      updatedAt: now,
    });
    await setDoc(ref, nouveau);

    // Bootstrap de la configuration boutique si absente
    if (estBootstrap) {
      const configRef = doc(db, 'shop_config', 'main');
      const configSnap = await getDoc(configRef);
      if (!configSnap.exists()) {
        await setDoc(
          configRef,
          nettoyerObjet({
            nomBoutique: DONNEES_INITIALES.parametres.nomBoutique,
            sousTitre: DONNEES_INITIALES.parametres.sousTitre,
            telephone: DONNEES_INITIALES.parametres.telephone,
            adresse: DONNEES_INITIALES.parametres.adresse,
            nomGerant: nouveau.nom,
            roleGerant: 'Administrateur',
            devise: DONNEES_INITIALES.parametres.devise,
            piedFacture: DONNEES_INITIALES.parametres.piedFacture,
            designFactureA4: DONNEES_INITIALES.parametres.designFactureA4,
            limiteCredit: DONNEES_INITIALES.parametres.limiteCredit,
            modeLimiteCredit: DONNEES_INITIALES.parametres.modeLimiteCredit,
            theme: DONNEES_INITIALES.parametres.theme,
            updatedAt: now,
            updatedBy: user.uid,
          })
        );
      }
    }

    return nouveau;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `staff/${user.uid}`);
  }
}

export function ecouterProfilStaff(
  uid: string,
  onData: (profil: ProfilStaff | null) => void,
  onError?: (err: Error) => void
): () => void {
  const path = `staff/${uid}`;
  return onSnapshot(
    doc(db, 'staff', uid),
    (snap) => {
      onData(snap.exists() ? (snap.data() as ProfilStaff) : null);
    },
    (err) => {
      console.error('Staff profile listener error', err);
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.GET, path);
    }
  );
}

// =========================================================================
// ÉCOUTES TEMPS RÉEL BORNÉES
// =========================================================================

export function ecouterConfigBoutique(
  onData: (config: ParametresBoutique) => void
): () => void {
  const path = 'shop_config/main';
  return onSnapshot(
    doc(db, 'shop_config', 'main'),
    (snap) => {
      if (snap.exists()) {
        onData({
          ...DONNEES_INITIALES.parametres,
          ...(snap.data() as Partial<ParametresBoutique>),
          theme: snap.data().theme === 'sombre' ? 'sombre' : 'clair',
        });
      } else {
        onData(DONNEES_INITIALES.parametres);
      }
    },
    (err) => handleFirestoreError(err, OperationType.GET, path)
  );
}

export function ecouterStaff(
  peutToutLire: boolean,
  uid: string,
  onData: (liste: ProfilStaff[]) => void
): () => void {
  const path = 'staff';
  const q = peutToutLire
    ? query(collection(db, path), limit(100))
    : query(collection(db, path), where('uid', '==', uid), limit(1));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as ProfilStaff);
      items.sort((a, b) => (a.status === 'pending' ? -1 : b.status === 'pending' ? 1 : a.nom.localeCompare(b.nom)));
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function ecouterAdminsAutorises(onData: (liste: AdminAutorise[]) => void): () => void {
  const path = 'authorized_admins';
  const q = query(collection(db, path), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as AdminAutorise);
      items.sort((a, b) => (b.addedAt || '').localeCompare(a.addedAt || ''));
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function ecouterCategories(onData: (liste: Categorie[]) => void): () => void {
  const path = 'categories';
  const q = query(collection(db, path), limit(100));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => d.data() as Categorie)),
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function ecouterProduits(onData: (liste: Produit[]) => void): () => void {
  const path = 'products';
  const q = query(collection(db, path), limit(500));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as Produit);
      items.sort((a, b) => (b.dateAjout || '').localeCompare(a.dateAjout || ''));
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function ecouterSeries(onData: (liste: SerieProduit[]) => void): () => void {
  const path = 'serials';
  const q = query(collection(db, path), limit(1000));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as SerieProduit);
      items.sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''));
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function ecouterVentes(onData: (liste: Vente[]) => void): () => void {
  const path = 'sales';
  const q = query(collection(db, path), orderBy('date', 'desc'), limit(400));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => d.data() as Vente)),
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function ecouterSessionsCaisse(
  peutToutLire: boolean,
  uid: string,
  onData: (liste: SessionCaisse[]) => void
): () => void {
  const path = 'cash_shifts';
  const q = peutToutLire
    ? query(collection(db, path), orderBy('openedAt', 'desc'), limit(150))
    : query(collection(db, path), where('cashierUid', '==', uid), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as SessionCaisse);
      items.sort((a, b) => (b.openedAt || '').localeCompare(a.openedAt || ''));
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function ecouterAuditLogs(onData: (liste: EntreeAudit[]) => void): () => void {
  const path = 'audit_logs';
  const q = query(collection(db, path), orderBy('timestamp', 'desc'), limit(400));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => d.data() as EntreeAudit)),
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function ecouterMouvementsStock(onData: (liste: MouvementStock[]) => void): () => void {
  const path = 'stock_movements';
  const q = query(collection(db, path), orderBy('date', 'desc'), limit(300));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => d.data() as MouvementStock)),
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function ecouterDepenses(
  peutToutLire: boolean,
  uid: string,
  onData: (liste: Depense[]) => void
): () => void {
  const path = 'expenses';
  const q = peutToutLire
    ? query(collection(db, path), orderBy('date', 'desc'), limit(300))
    : query(collection(db, path), where('utilisateurUid', '==', uid), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as Depense);
      items.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function ecouterApportsCaisse(
  peutToutLire: boolean,
  uid: string,
  onData: (liste: ApportCaisse[]) => void
): () => void {
  const path = 'cash_ins';
  const q = peutToutLire
    ? query(collection(db, path), orderBy('date', 'desc'), limit(200))
    : query(collection(db, path), where('utilisateurUid', '==', uid), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as ApportCaisse);
      items.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

// =========================================================================
// PARAMÈTRES & GESTION STAFF
// =========================================================================

export async function sauvegarderConfigCloud(
  parametres: ParametresBoutique,
  acteur: ActeurAudit,
  precedent?: ParametresBoutique
): Promise<void> {
  const { codeMaitreAdmin: _ignorePin, ...propre } = parametres;
  const payload = nettoyerObjet({
    ...propre,
    nomBoutique: (propre.nomBoutique || 'FLASH-SHOP').slice(0, 100),
    sousTitre: (propre.sousTitre || '').slice(0, 150),
    devise: (propre.devise || 'FCFA').slice(0, 20),
    updatedAt: new Date().toISOString(),
    updatedBy: acteur.uid,
  });

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'shop_config', 'main'), payload);
    const estSeulementTheme =
      precedent &&
      precedent.nomBoutique === parametres.nomBoutique &&
      precedent.limiteCredit === parametres.limiteCredit &&
      precedent.modeLimiteCredit === parametres.modeLimiteCredit &&
      precedent.maxRemiseCaissierPct === parametres.maxRemiseCaissierPct &&
      precedent.devise === parametres.devise &&
      precedent.theme !== parametres.theme;
    if (!estSeulementTheme) {
      const audit = construireAudit(
        acteur,
        'settings.update',
        'shop_config',
        'main',
        `Mise à jour des paramètres de "${payload.nomBoutique}"`,
        precedent
          ? `Devise: ${precedent.devise}, Limite crédit: ${precedent.limiteCredit ?? 0}, Remise max caissier: ${precedent.maxRemiseCaissierPct ?? 10}%`
          : undefined,
        `Devise: ${payload.devise}, Limite crédit: ${payload.limiteCredit ?? 0}, Remise max caissier: ${payload.maxRemiseCaissierPct ?? 10}%`
      );
      batch.set(doc(db, 'audit_logs', audit.id), audit);
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'shop_config/main');
  }
}

export async function ajouterAdminAutoriseCloud(
  emailBrut: string,
  label: string | undefined,
  membreExistant: ProfilStaff | undefined,
  acteur: ActeurAudit
): Promise<AdminAutorise> {
  const email = normaliserEmailAdmin(emailBrut);
  const now = new Date().toISOString();
  const payload: AdminAutorise = nettoyerObjet({
    email,
    label: label?.trim().slice(0, 120) || undefined,
    addedAt: now,
    addedByUid: acteur.uid,
    addedByName: acteur.nom.slice(0, 120),
  });

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'authorized_admins', email), payload);
    const doitPromouvoir =
      membreExistant && (membreExistant.role !== 'admin' || membreExistant.status !== 'active');
    if (doitPromouvoir && membreExistant) {
      batch.update(doc(db, 'staff', membreExistant.uid), {
        role: 'admin',
        status: 'active',
        updatedAt: now,
      });
    }
    const audit = construireAudit(
      acteur,
      'admin_email.authorize',
      'authorized_admin',
      email,
      doitPromouvoir && membreExistant
        ? `Adresse admin autorisée et compte promu : ${membreExistant.nom} (${email})`
        : `Adresse email autorisée comme administrateur : ${email}`,
      membreExistant ? `Rôle: ${membreExistant.role}, Statut: ${membreExistant.status}` : undefined,
      `Rôle: admin, Statut: active${payload.label ? ` (${payload.label})` : ''}`
    );
    batch.set(doc(db, 'audit_logs', audit.id), audit);
    await batch.commit();
    return payload;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `authorized_admins/${email}`);
  }
}

export async function retirerAdminAutoriseCloud(
  emailBrut: string,
  membreExistant: ProfilStaff | undefined,
  retrograderMembre: boolean,
  acteur: ActeurAudit
): Promise<void> {
  const email = normaliserEmailAdmin(emailBrut);
  const now = new Date().toISOString();
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'authorized_admins', email));
    const doitRetrograder =
      retrograderMembre &&
      membreExistant &&
      membreExistant.uid !== acteur.uid &&
      normaliserEmailAdmin(membreExistant.email) !== normaliserEmailAdmin(BOOTSTRAP_ADMIN_EMAIL) &&
      membreExistant.role === 'admin';
    if (doitRetrograder && membreExistant) {
      batch.update(doc(db, 'staff', membreExistant.uid), {
        role: 'caissier',
        updatedAt: now,
      });
    }
    const audit = construireAudit(
      acteur,
      'admin_email.revoke',
      'authorized_admin',
      email,
      doitRetrograder && membreExistant
        ? `Autorisation admin retirée et ${membreExistant.nom} rétrogradé en caissier (${email})`
        : `Autorisation admin retirée pour ${email}`,
      `Email pré-autorisé admin`,
      doitRetrograder ? `Retiré + rôle: caissier` : `Retiré de la liste blanche`
    );
    batch.set(doc(db, 'audit_logs', audit.id), audit);
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `authorized_admins/${email}`);
  }
}

export async function mettreAJourStaffCloud(
  cible: ProfilStaff,
  role: RoleAssignable,
  status: StatutStaff,
  acteur: ActeurAudit
): Promise<void> {
  const now = new Date().toISOString();
  const emailLower = normaliserEmailAdmin(cible.email);
  const doitRetirerAllowlist =
    (role !== 'admin' || status === 'revoked') &&
    emailLower !== normaliserEmailAdmin(BOOTSTRAP_ADMIN_EMAIL) &&
    emailLower !== normaliserEmailAdmin(auth.currentUser?.email || '');

  try {
    let presentDansAllowlist = false;
    if (doitRetirerAllowlist) {
      const snapAllow = await getDoc(doc(db, 'authorized_admins', emailLower));
      presentDansAllowlist = snapAllow.exists();
    }

    const batch = writeBatch(db);
    batch.update(doc(db, 'staff', cible.uid), {
      role,
      status,
      updatedAt: now,
    });
    if (presentDansAllowlist) {
      batch.delete(doc(db, 'authorized_admins', emailLower));
    }
    const audit = construireAudit(
      acteur,
      'staff.role_change',
      'staff',
      cible.uid,
      `Accès employé mis à jour pour ${cible.nom} (${cible.email})`,
      `Rôle: ${cible.role}, Statut: ${cible.status}`,
      `Rôle: ${role}, Statut: ${status}${presentDansAllowlist ? ' (retiré des admins autorisés)' : ''}`
    );
    batch.set(doc(db, 'audit_logs', audit.id), audit);
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `staff/${cible.uid}`);
  }
}

export async function supprimerStaffCloud(
  cible: ProfilStaff,
  acteur: ActeurAudit
): Promise<void> {
  const emailLower = normaliserEmailAdmin(cible.email);
  const peutRetirerAllowlist =
    emailLower !== normaliserEmailAdmin(BOOTSTRAP_ADMIN_EMAIL) &&
    emailLower !== normaliserEmailAdmin(auth.currentUser?.email || '');
  try {
    let presentDansAllowlist = false;
    if (peutRetirerAllowlist) {
      const snapAllow = await getDoc(doc(db, 'authorized_admins', emailLower));
      presentDansAllowlist = snapAllow.exists();
    }

    const batch = writeBatch(db);
    batch.delete(doc(db, 'staff', cible.uid));
    if (presentDansAllowlist) {
      batch.delete(doc(db, 'authorized_admins', emailLower));
    }
    const audit = construireAudit(
      acteur,
      'staff.delete',
      'staff',
      cible.uid,
      `Profil employé supprimé : ${cible.nom} (${cible.email})`,
      `Rôle: ${cible.role}, Statut: ${cible.status}`,
      presentDansAllowlist ? `Retiré aussi des admins autorisés` : undefined
    );
    batch.set(doc(db, 'audit_logs', audit.id), audit);
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `staff/${cible.uid}`);
  }
}

// =========================================================================
// CATÉGORIES & PRODUITS
// =========================================================================

export async function enregistrerCategorieCloud(
  cat: Categorie,
  estEdition: boolean,
  acteur: ActeurAudit,
  precedente?: Categorie
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.set(
      doc(db, 'categories', cat.id),
      nettoyerObjet({ ...cat, updatedAt: new Date().toISOString() })
    );
    const audit = construireAudit(
      acteur,
      estEdition ? 'category.update' : 'category.create',
      'category',
      cat.id,
      estEdition ? `Catégorie modifiée : ${cat.nom}` : `Catégorie créée : ${cat.nom}`,
      precedente ? precedente.nom : undefined,
      cat.nom
    );
    batch.set(doc(db, 'audit_logs', audit.id), audit);
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `categories/${cat.id}`);
  }
}

export async function supprimerCategorieCloud(
  cat: Categorie,
  acteur: ActeurAudit
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'categories', cat.id));
    const audit = construireAudit(
      acteur,
      'category.delete',
      'category',
      cat.id,
      `Catégorie supprimée : ${cat.nom}`,
      cat.nom
    );
    batch.set(doc(db, 'audit_logs', audit.id), audit);
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `categories/${cat.id}`);
  }
}

export async function enregistrerProduitCloud(
  produit: Produit,
  estEdition: boolean,
  acteur: ActeurAudit,
  precedent?: Produit
): Promise<void> {
  try {
    const now = new Date().toISOString();
    const payload = nettoyerObjet({
      ...produit,
      codeQr: obtenirCodeQrProduit(produit),
      updatedAt: now,
    });
    const batch = writeBatch(db);
    batch.set(doc(db, 'products', produit.id), payload);

    let resume = estEdition ? `Produit modifié : ${produit.nom}` : `Produit créé : ${produit.nom}`;
    if (estEdition && precedent && precedent.prixVente !== produit.prixVente) {
      resume = `Prix modifié pour ${produit.nom} (${precedent.prixVente} → ${produit.prixVente})`;
    }
    const audit = construireAudit(
      acteur,
      estEdition ? 'product.update' : 'product.create',
      'product',
      produit.id,
      resume,
      precedent
        ? `Achat: ${precedent.prixAchat}, Vente: ${precedent.prixVente}, Stock: ${precedent.stock}, Série: ${precedent.suiviSerie ? 'Oui' : 'Non'}, Garantie: ${precedent.garantieMois ?? 0}m`
        : undefined,
      `Achat: ${produit.prixAchat}, Vente: ${produit.prixVente}, Stock: ${produit.stock}, Série: ${produit.suiviSerie ? 'Oui' : 'Non'}, Garantie: ${produit.garantieMois ?? 0}m`
    );
    batch.set(doc(db, 'audit_logs', audit.id), audit);
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `products/${produit.id}`);
  }
}

export async function supprimerProduitCloud(
  produit: Produit,
  acteur: ActeurAudit
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'products', produit.id));
    const audit = construireAudit(
      acteur,
      'product.delete',
      'product',
      produit.id,
      `Produit supprimé : ${produit.nom}`,
      `Réf: ${produit.reference}, Stock: ${produit.stock}, Vente: ${produit.prixVente}`
    );
    batch.set(doc(db, 'audit_logs', audit.id), audit);
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `products/${produit.id}`);
  }
}

// =========================================================================
// NUMÉROS DE SÉRIE / IMEI
// =========================================================================

export async function enregistrerSeriesLotCloud(
  produit: Produit,
  numerosBruts: string[],
  acteur: ActeurAudit
): Promise<{ ajoutes: number; ignores: string[] }> {
  const now = new Date().toISOString();
  const ignores: string[] = [];
  const valides: SerieProduit[] = [];

  for (const brut of numerosBruts) {
    const sn = normaliserNumeroSerie(brut);
    const id = genererIdSerie(sn);
    if (!sn || !id) continue;
    const snap = await getDoc(doc(db, 'serials', id));
    if (snap.exists()) {
      ignores.push(sn);
      continue;
    }
    valides.push(
      nettoyerObjet({
        id,
        serialNumber: sn,
        productId: produit.id,
        productName: produit.nom,
        status: 'in_stock',
        warrantyMonths: produit.garantieMois ?? 0,
        registeredBy: acteur.uid,
        createdAt: now,
        updatedAt: now,
      })
    );
  }

  if (valides.length === 0) return { ajoutes: 0, ignores };

  try {
    const batch = writeBatch(db);
    for (const s of valides) {
      batch.set(doc(db, 'serials', s.id), s);
    }
    const audit = construireAudit(
      acteur,
      'serial.intake',
      'product',
      produit.id,
      `${valides.length} numéro(s) de série/IMEI ajouté(s) pour ${produit.nom}`,
      undefined,
      valides.map((v) => v.serialNumber).slice(0, 12).join(', ')
    );
    batch.set(doc(db, 'audit_logs', audit.id), audit);
    await batch.commit();
    return { ajoutes: valides.length, ignores };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'serials');
  }
}

export async function supprimerSerieCloud(
  serie: SerieProduit,
  acteur: ActeurAudit
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'serials', serie.id));
    const audit = construireAudit(
      acteur,
      'serial.delete',
      'serial',
      serie.id,
      `N° série/IMEI retiré du stock : ${serie.serialNumber}`,
      `Produit: ${serie.productName || serie.productId}`
    );
    batch.set(doc(db, 'audit_logs', audit.id), audit);
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `serials/${serie.id}`);
  }
}

// =========================================================================
// VENTE ATOMIQUE (STOCK + IMEI + SESSION + AUDIT)
// =========================================================================

export async function validerVenteAtomique(
  vente: Vente,
  acteur: ActeurAudit
): Promise<void> {
  const now = new Date().toISOString();

  // Préparer la vente avec les garanties calculées par ligne
  const lignesPreparees = vente.lignes.map((ligne) => {
    const dateFinGarantie = calculerDateFinGarantie(vente.date, ligne.garantieMois);
    const numerosSerie = ligne.numerosSerie?.map(normaliserNumeroSerie).filter(Boolean);
    return nettoyerObjet({
      ...ligne,
      numerosSerie: numerosSerie && numerosSerie.length > 0 ? numerosSerie : undefined,
      dateFinGarantie,
    });
  });

  const venteFinale: Vente = nettoyerObjet({
    ...vente,
    lignes: lignesPreparees,
    statut: 'validee',
    vendeur: vente.vendeur || acteur.nom,
    vendeurUid: acteur.uid,
  });

  try {
    await runTransaction(db, async (tx) => {
      // 1. Lire & vérifier tous les produits vendus
      const quantitesParProduit = new Map<string, number>();
      for (const l of lignesPreparees) {
        quantitesParProduit.set(
          l.produitId,
          (quantitesParProduit.get(l.produitId) ?? 0) + l.quantite
        );
      }

      const prodSnaps = new Map<string, { ref: ReturnType<typeof doc>; stock: number; nom: string }>();
      for (const [prodId, qte] of quantitesParProduit.entries()) {
        const ref = doc(db, 'products', prodId);
        const snap = await tx.get(ref);
        if (!snap.exists()) {
          throw new Error('Un produit du panier est introuvable dans le catalogue cloud.');
        }
        const data = snap.data() as Produit;
        if (data.stock < qte) {
          throw new Error(
            `Stock insuffisant pour "${data.nom}" (${data.stock} disponible(s), ${qte} demandé(s)).`
          );
        }
        prodSnaps.set(prodId, { ref, stock: data.stock, nom: data.nom });
      }

      // 2. Lire & vérifier tous les numéros de série / IMEI (unicité absolue)
      const seriesAEnregistrer: SerieProduit[] = [];
      const idsVus = new Set<string>();
      for (const ligne of lignesPreparees) {
        for (const snBrut of ligne.numerosSerie ?? []) {
          const sn = normaliserNumeroSerie(snBrut);
          const id = genererIdSerie(sn);
          if (!id) continue;
          if (idsVus.has(id)) {
            throw new Error(`Le numéro de série / IMEI "${sn}" apparaît plusieurs fois dans le panier.`);
          }
          idsVus.add(id);
          const sRef = doc(db, 'serials', id);
          const sSnap = await tx.get(sRef);
          if (sSnap.exists()) {
            const existant = sSnap.data() as SerieProduit;
            if (existant.status === 'sold') {
              throw new Error(
                `Le numéro de série / IMEI "${sn}" a déjà été vendu (facture ${existant.numeroFacture || ''}).`
              );
            }
            if (existant.productId !== ligne.produitId) {
              throw new Error(
                `Le numéro de série / IMEI "${sn}" est déjà rattaché au produit "${existant.productName || existant.productId}".`
              );
            }
          }
          seriesAEnregistrer.push(
            nettoyerObjet({
              id,
              serialNumber: sn,
              productId: ligne.produitId,
              productName: ligne.nomProduit,
              status: 'sold',
              saleId: venteFinale.id,
              numeroFacture: venteFinale.numeroFacture,
              soldAt: venteFinale.date,
              warrantyMonths: ligne.garantieMois ?? 0,
              warrantyUntil: ligne.dateFinGarantie,
              registeredBy: acteur.uid,
              createdAt: sSnap.exists()
                ? ((sSnap.data() as SerieProduit).createdAt ?? now)
                : now,
              updatedAt: now,
            })
          );
        }
      }

      // 3. Vérifier la session de caisse si liée
      let shiftSnapData: SessionCaisse | null = null;
      const shiftRef = venteFinale.shiftId
        ? doc(db, 'cash_shifts', venteFinale.shiftId)
        : null;
      if (shiftRef) {
        const sSnap = await tx.get(shiftRef);
        if (!sSnap.exists()) {
          throw new Error('La session de caisse associée est introuvable.');
        }
        shiftSnapData = sSnap.data() as SessionCaisse;
        if (shiftSnapData.status !== 'open') {
          throw new Error('Cette session de caisse est déjà clôturée.');
        }
      }

      // 4. Appliquer les écritures atomiquement
      tx.set(doc(db, 'sales', venteFinale.id), venteFinale);

      for (const [prodId, qte] of quantitesParProduit.entries()) {
        const info = prodSnaps.get(prodId)!;
        tx.update(info.ref, {
          stock: Math.max(0, info.stock - qte),
          updatedAt: now,
        });
      }

      for (const s of seriesAEnregistrer) {
        tx.set(doc(db, 'serials', s.id), s);
      }

      if (shiftRef && shiftSnapData) {
        const montantInit = venteFinale.estCredit
          ? Math.max(0, Math.min(venteFinale.total, venteFinale.montantPaye ?? 0))
          : venteFinale.total;
        const majShift: Partial<SessionCaisse> = {
          salesCount: (shiftSnapData.salesCount ?? 0) + 1,
          salesCash:
            (shiftSnapData.salesCash ?? 0) +
            (venteFinale.modePaiement === 'Especes' ? montantInit : 0),
          salesOrangeMoney:
            (shiftSnapData.salesOrangeMoney ?? 0) +
            (venteFinale.modePaiement === 'Orange Money' ? montantInit : 0),
          salesMoovMoney:
            (shiftSnapData.salesMoovMoney ?? 0) +
            (venteFinale.modePaiement === 'Moov Money' ? montantInit : 0),
          salesCard:
            (shiftSnapData.salesCard ?? 0) +
            (venteFinale.modePaiement === 'Carte' ? montantInit : 0),
          creditSalesTotal:
            (shiftSnapData.creditSalesTotal ?? 0) +
            (venteFinale.estCredit ? venteFinale.total : 0),
        };
        tx.update(shiftRef, nettoyerObjet(majShift));
      }

      // Audit automatique pour remise, vente à crédit, vente sans session ou création
      const aRemise = (venteFinale.remise ?? 0) > 0;
      const actionType = aRemise
        ? 'sale.discount'
        : !venteFinale.shiftId
          ? 'sale.override_no_shift'
          : 'sale.create';
      const detailRemise = aRemise
        ? ` (remise ${venteFinale.remise} sur brut ${venteFinale.sousTotalBrut ?? venteFinale.total})`
        : '';
      const detailShift = !venteFinale.shiftId ? ' [hors session]' : '';
      const audit = construireAudit(
        acteur,
        actionType,
        'sale',
        venteFinale.id,
        `Facture ${venteFinale.numeroFacture} — ${venteFinale.clientNom} (${venteFinale.total})${detailRemise}${detailShift}`,
        undefined,
        `Mode: ${venteFinale.modePaiement}, Total: ${venteFinale.total}${seriesAEnregistrer.length > 0 ? `, IMEI: ${seriesAEnregistrer.map((s) => s.serialNumber).join(', ')}` : ''}`
      );
      tx.set(doc(db, 'audit_logs', audit.id), audit);
    });
  } catch (err) {
    if (
      err instanceof Error &&
      !err.message.toLowerCase().includes('permission') &&
      (err.message.includes('Stock insuffisant') ||
        err.message.includes('déjà été vendu') ||
        err.message.includes('plusieurs fois') ||
        err.message.includes('déjà rattaché') ||
        err.message.includes('introuvable') ||
        err.message.includes('déjà clôturée'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `sales/${venteFinale.id}`);
  }
}

export async function annulerVenteAtomique(
  vente: Vente,
  motif: string,
  produits: Produit[],
  acteur: ActeurAudit
): Promise<void> {
  const now = new Date().toISOString();
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'sales', vente.id), {
      statut: 'annulee',
      dateAnnulation: now,
      motifAnnulation: (motif.trim() || 'Annulation administrative').slice(0, 300),
      annuleePar: acteur.nom.slice(0, 120),
    });

    // Restaurer les stocks
    const qteRestaurer = new Map<string, number>();
    for (const l of vente.lignes) {
      qteRestaurer.set(l.produitId, (qteRestaurer.get(l.produitId) ?? 0) + l.quantite);
    }
    for (const [prodId, qte] of qteRestaurer.entries()) {
      const p = produits.find((item) => item.id === prodId);
      if (p) {
        batch.update(doc(db, 'products', prodId), {
          stock: p.stock + qte,
          updatedAt: now,
        });
      }
    }

    // Remettre les IMEI / séries en statut returned
    for (const l of vente.lignes) {
      for (const sn of l.numerosSerie ?? []) {
        const id = genererIdSerie(sn);
        if (id) {
          batch.update(doc(db, 'serials', id), {
            status: 'returned',
            updatedAt: now,
          });
        }
      }
    }

    const audit = construireAudit(
      acteur,
      'sale.cancel',
      'sale',
      vente.id,
      `Vente annulée : ${vente.numeroFacture} (${vente.total}) — Motif : ${motif.trim() || 'Annulation'}`,
      `Statut: validee, Total: ${vente.total}, Client: ${vente.clientNom}`,
      `Statut: annulee`
    );
    batch.set(doc(db, 'audit_logs', audit.id), audit);
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `sales/${vente.id}`);
  }
}

export async function ajouterPaiementCreditCloud(
  vente: Vente,
  paiement: PaiementCredit,
  acteur: ActeurAudit
): Promise<void> {
  const precedentPaye = vente.montantPaye ?? 0;
  const nouveauPaye = Math.min(vente.total, precedentPaye + paiement.montant);
  const nouveauxPaiements = [...(vente.paiementsCredit ?? []), nettoyerObjet(paiement)];
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'sales', vente.id), {
      montantPaye: nouveauPaye,
      paiementsCredit: nouveauxPaiements,
    });
    const audit = construireAudit(
      acteur,
      'credit.repayment',
      'sale',
      vente.id,
      `Remboursement crédit de ${paiement.montant} sur ${vente.numeroFacture} (${paiement.modePaiement})`,
      `Payé: ${precedentPaye} / ${vente.total}`,
      `Payé: ${nouveauPaye} / ${vente.total}`
    );
    batch.set(doc(db, 'audit_logs', audit.id), audit);
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `sales/${vente.id}`);
  }
}

export async function modifierEcheanceCreditCloud(
  vente: Vente,
  nouvelleDate: string | undefined,
  acteur: ActeurAudit
): Promise<void> {
  const propre = nouvelleDate?.trim() || undefined;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'sales', vente.id), {
      dateEcheanceCredit: propre ?? deleteField(),
    });
    const audit = construireAudit(
      acteur,
      'credit.due_date_update',
      'sale',
      vente.id,
      propre
        ? `Échéance crédit mise à jour sur ${vente.numeroFacture} (${propre})`
        : `Échéance crédit retirée sur ${vente.numeroFacture}`,
      vente.dateEcheanceCredit ? `Échéance: ${vente.dateEcheanceCredit}` : 'Aucune échéance',
      propre ? `Échéance: ${propre}` : 'Aucune échéance'
    );
    batch.set(doc(db, 'audit_logs', audit.id), audit);
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `sales/${vente.id}`);
  }
}

// =========================================================================
// MOUVEMENTS DE STOCK (SIMPLE & INVENTAIRE EN LOT)
// =========================================================================

export async function enregistrerMouvementStockCloud(
  mouvement: MouvementStock,
  produit: Produit,
  acteur: ActeurAudit
): Promise<void> {
  const delta = mouvement.type === 'entree' ? mouvement.quantite : -mouvement.quantite;
  const nouveauStock = Math.max(0, produit.stock + delta);
  const now = new Date().toISOString();
  try {
    const batch = writeBatch(db);
    batch.set(
      doc(db, 'stock_movements', mouvement.id),
      nettoyerObjet({ ...mouvement, utilisateurUid: acteur.uid })
    );
    batch.update(doc(db, 'products', produit.id), {
      stock: nouveauStock,
      updatedAt: now,
    });
    const audit = construireAudit(
      acteur,
      'stock.adjust',
      'product',
      produit.id,
      `${mouvement.type === 'entree' ? 'Entrée' : 'Sortie'} stock ${mouvement.quantite} × ${produit.nom} (${mouvement.motif})`,
      `Stock: ${produit.stock}`,
      `Stock: ${nouveauStock}`
    );
    batch.set(doc(db, 'audit_logs', audit.id), audit);
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `stock_movements/${mouvement.id}`);
  }
}

export async function enregistrerMouvementsStockLotCloud(
  mouvements: MouvementStock[],
  produits: Produit[],
  acteur: ActeurAudit
): Promise<void> {
  if (mouvements.length === 0) return;
  const now = new Date().toISOString();
  const deltaMap = new Map<string, number>();
  for (const m of mouvements) {
    const delta = m.type === 'entree' ? m.quantite : -m.quantite;
    deltaMap.set(m.produitId, (deltaMap.get(m.produitId) ?? 0) + delta);
  }
  try {
    const batch = writeBatch(db);
    for (const m of mouvements) {
      batch.set(
        doc(db, 'stock_movements', m.id),
        nettoyerObjet({ ...m, utilisateurUid: acteur.uid })
      );
    }
    for (const [prodId, delta] of deltaMap.entries()) {
      const p = produits.find((item) => item.id === prodId);
      if (p) {
        batch.update(doc(db, 'products', prodId), {
          stock: Math.max(0, p.stock + delta),
          updatedAt: now,
        });
      }
    }
    const audit = construireAudit(
      acteur,
      'stock.inventory_batch',
      'inventory',
      genererId('inv'),
      `Inventaire physique validé (${mouvements.length} écart(s) corrigé(s))`,
      undefined,
      mouvements.map((m) => `${m.nomProduit}: ${m.type === 'entree' ? '+' : '-'}${m.quantite}`).slice(0, 10).join(', ')
    );
    batch.set(doc(db, 'audit_logs', audit.id), audit);
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'stock_movements');
  }
}

// =========================================================================
// DÉPENSES & APPORTS CAISSE
// =========================================================================

export async function enregistrerDepenseCloud(
  depense: Depense,
  acteur: ActeurAudit
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.set(
      doc(db, 'expenses', depense.id),
      nettoyerObjet({ ...depense, utilisateur: acteur.nom, utilisateurUid: acteur.uid })
    );
    const audit = construireAudit(
      acteur,
      'expense.create',
      'expense',
      depense.id,
      `Dépense enregistrée : ${depense.libelle} (${depense.montant} — ${depense.categorie})`
    );
    batch.set(doc(db, 'audit_logs', audit.id), audit);
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `expenses/${depense.id}`);
  }
}

export async function supprimerDepenseCloud(
  depense: Depense,
  acteur: ActeurAudit
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'expenses', depense.id));
    const audit = construireAudit(
      acteur,
      'expense.delete',
      'expense',
      depense.id,
      `Dépense supprimée : ${depense.libelle} (${depense.montant})`,
      `${depense.categorie} · ${depense.montant}`
    );
    batch.set(doc(db, 'audit_logs', audit.id), audit);
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `expenses/${depense.id}`);
  }
}

export async function enregistrerApportCloud(
  apport: ApportCaisse,
  acteur: ActeurAudit
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.set(
      doc(db, 'cash_ins', apport.id),
      nettoyerObjet({ ...apport, utilisateur: acteur.nom, utilisateurUid: acteur.uid })
    );
    const audit = construireAudit(
      acteur,
      'cash_in.create',
      'cash_in',
      apport.id,
      `Apport en caisse : ${apport.libelle} (${apport.montant})`
    );
    batch.set(doc(db, 'audit_logs', audit.id), audit);
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `cash_ins/${apport.id}`);
  }
}

export async function supprimerApportCloud(
  apport: ApportCaisse,
  acteur: ActeurAudit
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'cash_ins', apport.id));
    const audit = construireAudit(
      acteur,
      'cash_in.delete',
      'cash_in',
      apport.id,
      `Apport supprimé : ${apport.libelle} (${apport.montant})`
    );
    batch.set(doc(db, 'audit_logs', audit.id), audit);
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `cash_ins/${apport.id}`);
  }
}

// =========================================================================
// SESSIONS DE CAISSE & RAPPORT Z IMMUABLE
// =========================================================================

export async function ouvrirSessionCaisseCloud(
  openingFloat: number,
  deviceLabel: string,
  acteur: ActeurAudit
): Promise<SessionCaisse> {
  const session: SessionCaisse = nettoyerObjet({
    id: genererId('shf'),
    cashierUid: acteur.uid,
    cashierName: acteur.nom.slice(0, 120),
    deviceLabel: deviceLabel.trim().slice(0, 80) || undefined,
    openedAt: new Date().toISOString(),
    status: 'open',
    openingFloat: Math.max(0, openingFloat),
    salesCount: 0,
    salesCash: 0,
    salesOrangeMoney: 0,
    salesMoovMoney: 0,
    salesCard: 0,
    creditSalesTotal: 0,
    creditRepaymentsCash: 0,
    expensesCash: 0,
    cashIns: 0,
  });

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'cash_shifts', session.id), session);
    const audit = construireAudit(
      acteur,
      'shift.open',
      'cash_shift',
      session.id,
      `Session de caisse ouverte par ${acteur.nom} (fond: ${session.openingFloat})`,
      undefined,
      `Poste: ${session.deviceLabel || 'Non précisé'}, Fond: ${session.openingFloat}`
    );
    batch.set(doc(db, 'audit_logs', audit.id), audit);
    await batch.commit();
    return session;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `cash_shifts/${session.id}`);
  }
}

export async function cloturerSessionCaisseCloud(
  shift: SessionCaisse,
  countedCash: number,
  closingNote: string,
  autresTotaux: {
    countedOrangeMoney?: number;
    countedMoovMoney?: number;
    countedCard?: number;
  },
  ventes: Vente[],
  depenses: Depense[],
  apports: ApportCaisse[],
  acteur: ActeurAudit
): Promise<SessionCaisse> {
  const resume = calculerResumeSessionCaisse(shift, ventes, depenses, apports);
  const variance = calculerEcartCaisse(countedCash, resume.expectedCash);
  const closedAt = new Date().toISOString();

  const majCloture = nettoyerObjet({
    status: 'closed' as const,
    closedAt,
    salesCount: resume.salesCount,
    salesCash: resume.salesCash,
    salesOrangeMoney: resume.salesOrangeMoney,
    salesMoovMoney: resume.salesMoovMoney,
    salesCard: resume.salesCard,
    creditSalesTotal: resume.creditSalesTotal,
    creditRepaymentsCash: resume.creditRepaymentsCash,
    expensesCash: resume.expensesCash,
    cashIns: resume.cashIns,
    expectedCash: resume.expectedCash,
    countedCash: Math.max(0, countedCash),
    countedOrangeMoney: autresTotaux.countedOrangeMoney,
    countedMoovMoney: autresTotaux.countedMoovMoney,
    countedCard: autresTotaux.countedCard,
    variance,
    closingNote: closingNote.trim().slice(0, 400) || undefined,
  });

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'cash_shifts', shift.id), majCloture);
    const audit = construireAudit(
      acteur,
      'shift.close',
      'cash_shift',
      shift.id,
      `Session clôturée (Rapport Z) — Attendu: ${resume.expectedCash}, Compté: ${countedCash}, Écart: ${variance}`,
      `Fond: ${shift.openingFloat}, Statut: open`,
      `Attendu: ${resume.expectedCash}, Compté: ${countedCash}, Écart: ${variance}`
    );
    batch.set(doc(db, 'audit_logs', audit.id), audit);
    await batch.commit();
    return { ...shift, ...majCloture };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `cash_shifts/${shift.id}`);
  }
}

// =========================================================================
// MIGRATION LOCALE -> CLOUD (UNIQUE & EXPLICITE)
// =========================================================================

export async function verifierCloudVide(): Promise<boolean> {
  try {
    const snap = await getDocs(query(collection(db, 'products'), limit(1)));
    return snap.empty;
  } catch {
    return false;
  }
}

export async function importerDonneesLocalesVersCloud(
  localDb: BaseDonnees,
  acteur: ActeurAudit
): Promise<number> {
  const operations: { path: string; id: string; data: Record<string, unknown> }[] = [];
  const now = new Date().toISOString();

  for (const c of localDb.categories) {
    operations.push({ path: 'categories', id: c.id, data: nettoyerObjet({ ...c, updatedAt: now }) });
  }
  for (const p of localDb.produits) {
    operations.push({
      path: 'products',
      id: p.id,
      data: nettoyerObjet({ ...p, codeQr: obtenirCodeQrProduit(p), updatedAt: now }),
    });
  }
  for (const v of localDb.ventes) {
    operations.push({
      path: 'sales',
      id: v.id,
      data: nettoyerObjet({ ...v, statut: v.statut ?? 'validee' }),
    });
  }
  for (const m of localDb.mouvementsStock) {
    operations.push({
      path: 'stock_movements',
      id: m.id,
      data: nettoyerObjet({ ...m, utilisateurUid: acteur.uid }),
    });
  }
  for (const d of localDb.depenses) {
    operations.push({
      path: 'expenses',
      id: d.id,
      data: nettoyerObjet({ ...d, utilisateurUid: acteur.uid }),
    });
  }
  for (const a of localDb.apportsCaisse ?? []) {
    operations.push({
      path: 'cash_ins',
      id: a.id,
      data: nettoyerObjet({ ...a, utilisateurUid: acteur.uid }),
    });
  }

  // Envoyer par lots de 350 max
  const TAILLE_LOT = 350;
  for (let i = 0; i < operations.length; i += TAILLE_LOT) {
    const tranche = operations.slice(i, i + TAILLE_LOT);
    const batch = writeBatch(db);
    for (const op of tranche) {
      batch.set(doc(db, op.path, op.id), op.data);
    }
    if (i === 0) {
      const { codeMaitreAdmin: _ignorePin, ...paramsPropres } = localDb.parametres;
      batch.set(
        doc(db, 'shop_config', 'main'),
        nettoyerObjet({ ...paramsPropres, updatedAt: now, updatedBy: acteur.uid })
      );
      const audit = construireAudit(
        acteur,
        'migration.local_import',
        'shop_config',
        'main',
        `Import des données locales vers le cloud (${operations.length} enregistrements)`
      );
      batch.set(doc(db, 'audit_logs', audit.id), audit);
    }
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'migration');
    }
  }

  return operations.length;
}
