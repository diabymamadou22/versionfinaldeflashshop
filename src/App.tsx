import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import Header from './components/Header';
import MobileBottomNav from './components/MobileBottomNav';
import ModalMigrationLocale from './components/ModalMigrationLocale';
import Sidebar from './components/Sidebar';
import { useToast } from './context/ToastContext';
import { DONNEES_INITIALES } from './data/initialData';
import AuditLogPage from './pages/AuditLogPage';
import CategoriesPage from './pages/CategoriesPage';
import ClientsPage from './pages/ClientsPage';
import ConnexionPage from './pages/ConnexionPage';
import CreditsPage from './pages/CreditsPage';
import DashboardPage from './pages/DashboardPage';
import DepensesPage from './pages/DepensesPage';
import EnAttenteApprobationPage from './pages/EnAttenteApprobationPage';
import HistoriqueVentesPage from './pages/HistoriqueVentesPage';
import ParametresPage from './pages/ParametresPage';
import ProduitsPage from './pages/ProduitsPage';
import RapportsPage from './pages/RapportsPage';
import SessionsCaissePage from './pages/SessionsCaissePage';
import StocksPage from './pages/StocksPage';
import UtilisateursPage from './pages/UtilisateursPage';
import VentesCaissePage from './pages/VentesCaissePage';
import { getPageDefautRole, peutAccederPage } from './services/auth';
import {
  ActeurAudit,
  ajouterAdminAutoriseCloud,
  ajouterPaiementCreditCloud,
  annulerVenteAtomique,
  assurerProfilStaff,
  cloturerSessionCaisseCloud,
  ecouterAdminsAutorises,
  ecouterApportsCaisse,
  ecouterAuditLogs,
  ecouterCategories,
  ecouterConfigBoutique,
  ecouterDepenses,
  ecouterMouvementsStock,
  ecouterProduits,
  ecouterProfilStaff,
  ecouterSeries,
  ecouterSessionsCaisse,
  ecouterStaff,
  ecouterVentes,
  enregistrerApportCloud,
  enregistrerCategorieCloud,
  enregistrerDepenseCloud,
  enregistrerMouvementStockCloud,
  enregistrerMouvementsStockLotCloud,
  enregistrerProduitCloud,
  enregistrerSeriesLotCloud,
  importerDonneesLocalesVersCloud,
  mettreAJourStaffCloud,
  modifierEcheanceCreditCloud,
  ouvrirSessionCaisseCloud,
  retirerAdminAutoriseCloud,
  sauvegarderConfigCloud,
  seConnecterGoogle,
  seDeconnecterFirebase,
  supprimerApportCloud,
  supprimerCategorieCloud,
  supprimerDepenseCloud,
  supprimerProduitCloud,
  supprimerSerieCloud,
  supprimerStaffCloud,
  validerVenteAtomique,
  verifierCloudVide,
} from './services/cloudStore';
import { chargerBase } from './services/database';
import { verifierDepenseAutorisee } from './services/depenses';
import { auth, testConnection } from './services/firebase';
import { prechargerLogoPdf } from './services/logoPdf';
import { genererCodeQr, obtenirCodeQrProduit } from './services/qrCode';
import {
  AdminAutorise,
  ApportCaisse,
  BaseDonnees,
  Categorie,
  Depense,
  EntreeAudit,
  MouvementStock,
  PageId,
  PaiementCredit,
  ParametresBoutique,
  Produit,
  ProfilStaff,
  RoleAssignable,
  SerieProduit,
  SessionCaisse,
  SessionUtilisateur,
  StatutStaff,
  ThemeApparence,
  Vente,
} from './types';
import { getStatutStock } from './utils/format';

const CLE_MIGRATION_DONE = 'flash_shop_migration_done_v1';

function aDesDonneesLocales(base: BaseDonnees): boolean {
  return (
    base.produits.length > 0 ||
    base.ventes.length > 0 ||
    base.categories.length > 0 ||
    base.depenses.length > 0 ||
    base.mouvementsStock.length > 0
  );
}

export default function App() {
  const toast = useToast();

  // Authentification Firebase & profil employé cloud
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profilStaff, setProfilStaff] = useState<ProfilStaff | null>(null);
  const [erreurProfil, setErreurProfil] = useState('');
  const [recheckProfilTick, setRecheckProfilTick] = useState(0);

  // Données cloud temps réel
  const [parametres, setParametres] = useState<ParametresBoutique>(DONNEES_INITIALES.parametres);
  const [staff, setStaff] = useState<ProfilStaff[]>([]);
  const [adminsAutorises, setAdminsAutorises] = useState<AdminAutorise[]>([]);
  const [categories, setCategories] = useState<Categorie[]>([]);
  const [produits, setProduits] = useState<Produit[]>([]);
  const [series, setSeries] = useState<SerieProduit[]>([]);
  const [ventes, setVentes] = useState<Vente[]>([]);
  const [sessionsCaisse, setSessionsCaisse] = useState<SessionCaisse[]>([]);
  const [auditLogs, setAuditLogs] = useState<EntreeAudit[]>([]);
  const [mouvementsStock, setMouvementsStock] = useState<MouvementStock[]>([]);
  const [depenses, setDepenses] = useState<Depense[]>([]);
  const [apportsCaisse, setApportsCaisse] = useState<ApportCaisse[]>([]);

  // Navigation & UI
  const [pageActive, setPageActive] = useState<PageId>('produits');
  const [menuMobileOuvert, setMenuMobileOuvert] = useState(false);
  const [clientPrefill, setClientPrefill] = useState<{
    nom: string;
    telephone?: string;
    tick: number;
  } | null>(null);

  // Migration explicite des anciennes données locales
  const donneesLocales = useMemo<BaseDonnees>(() => chargerBase(), []);
  const aDonneesLocales = useMemo(() => aDesDonneesLocales(donneesLocales), [donneesLocales]);
  const [migrationOuverte, setMigrationOuverte] = useState(false);

  // Test de connectivité Firestore au démarrage
  useEffect(() => {
    void testConnection();
  }, []);

  // Écoute de la session Firebase Auth
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      if (!user) {
        setProfilStaff(null);
        setErreurProfil('');
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Initialisation et écoute du profil employé dès la connexion
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    let actif = true;
    let unsubProfil: (() => void) | undefined;

    setErreurProfil('');
    void assurerProfilStaff(firebaseUser)
      .then((profil) => {
        if (!actif) return;
        setProfilStaff(profil);
        if (profil.status === 'active') {
          setPageActive((prev) =>
            peutAccederPage(profil.role, prev) ? prev : getPageDefautRole(profil.role)
          );
        }
        unsubProfil = ecouterProfilStaff(firebaseUser.uid, (maj) => {
          if (!actif || !maj) return;
          setProfilStaff(maj);
        });
      })
      .catch((err) => {
        if (!actif) return;
        const msg = err instanceof Error ? err.message : 'Impossible de charger votre profil employé.';
        setErreurProfil(msg);
        toast.erreur('Accès refusé', msg);
      });

    return () => {
      actif = false;
      if (unsubProfil) unsubProfil();
    };
  }, [authReady, firebaseUser, recheckProfilTick, toast]);

  // Synchronise les collections cloud uniquement pour un employé approuvé (`active`)
  useEffect(() => {
    if (!authReady || !firebaseUser || !profilStaff || profilStaff.status !== 'active') {
      return;
    }

    const estAdminOuCompta = profilStaff.role === 'admin' || profilStaff.role === 'comptable';
    const uid = firebaseUser.uid;
    const unsubs: Array<() => void> = [];

    unsubs.push(ecouterConfigBoutique(setParametres));
    unsubs.push(ecouterCategories(setCategories));
    unsubs.push(ecouterProduits(setProduits));
    unsubs.push(ecouterSeries(setSeries));
    unsubs.push(ecouterVentes(setVentes));
    unsubs.push(ecouterMouvementsStock(setMouvementsStock));
    unsubs.push(ecouterSessionsCaisse(estAdminOuCompta, uid, setSessionsCaisse));
    unsubs.push(ecouterDepenses(estAdminOuCompta, uid, setDepenses));
    unsubs.push(ecouterApportsCaisse(estAdminOuCompta, uid, setApportsCaisse));

    if (estAdminOuCompta) {
      unsubs.push(ecouterStaff(true, uid, setStaff));
      unsubs.push(ecouterAuditLogs(setAuditLogs));
    } else {
      setStaff([]);
      setAuditLogs([]);
    }

    if (profilStaff.role === 'admin') {
      unsubs.push(ecouterAdminsAutorises(setAdminsAutorises));
    } else {
      setAdminsAutorises([]);
    }

    return () => {
      for (const unsub of unsubs) unsub();
    };
  }, [authReady, firebaseUser, profilStaff?.uid, profilStaff?.status, profilStaff?.role]);

  // Propose l'import unique des anciennes données locales si le cloud est encore vide (admin uniquement)
  useEffect(() => {
    if (!profilStaff || profilStaff.status !== 'active' || profilStaff.role !== 'admin') return;
    if (!aDonneesLocales) return;
    try {
      if (localStorage.getItem(CLE_MIGRATION_DONE) === '1') return;
    } catch {
      // Ignore storage error
    }
    let actif = true;
    void verifierCloudVide().then((vide) => {
      if (actif && vide) {
        setMigrationOuverte(true);
      }
    });
    return () => {
      actif = false;
    };
  }, [profilStaff, aDonneesLocales]);

  // Précharge le logo (par défaut ou personnalisé) pour l'impression et les PDF
  useEffect(() => {
    void prechargerLogoPdf(parametres.logoDataUrl);
  }, [parametres.logoDataUrl]);

  // Synchronise la classe .dark sur <html> et la couleur système selon les paramètres
  useEffect(() => {
    const estSombre = parametres.theme === 'sombre';
    document.documentElement.classList.toggle('dark', estSombre);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', estSombre ? '#0f172a' : '#0A3072');
    }
  }, [parametres.theme]);

  // Assemble l'objet BaseDonnees attendu par les pages de rapports/exports/paramètres
  const donnees: BaseDonnees = useMemo(
    () => ({
      produits,
      categories,
      ventes,
      mouvementsStock,
      depenses,
      apportsCaisse,
      utilisateurs: [],
      parametres,
    }),
    [produits, categories, ventes, mouvementsStock, depenses, apportsCaisse, parametres]
  );

  const produitsEnAlerte = useMemo(
    () => produits.filter((p) => getStatutStock(p.stock, p.seuil) !== 'en_stock'),
    [produits]
  );

  const sessionUtilisateur: SessionUtilisateur | null = useMemo(() => {
    if (!profilStaff) return null;
    return {
      id: profilStaff.uid,
      nom: profilStaff.nom,
      email: profilStaff.email,
      nomUtilisateur: profilStaff.email.split('@')[0] || profilStaff.nom,
      role: profilStaff.role,
    };
  }, [profilStaff]);

  const acteurAudit: ActeurAudit | null = useMemo(() => {
    if (!profilStaff) return null;
    return {
      uid: profilStaff.uid,
      nom: profilStaff.nom,
      role: profilStaff.role,
    };
  }, [profilStaff]);

  // Session de caisse ouverte appartenant à l'utilisateur courant (ou n'importe laquelle ouverte pour info admin)
  const sessionCaisseActive: SessionCaisse | null = useMemo(() => {
    if (!profilStaff) return null;
    return (
      sessionsCaisse.find((s) => s.status === 'open' && s.cashierUid === profilStaff.uid) ?? null
    );
  }, [sessionsCaisse, profilStaff]);

  const afficherErreurCloud = useCallback(
    (titre: string, err: unknown) => {
      const msg = err instanceof Error ? err.message : 'Opération impossible. Vérifiez votre connexion.';
      toast.erreur(titre, msg);
    },
    [toast]
  );

  // --- Authentification ---
  const gererConnexionGoogle = async () => {
    try {
      await seConnecterGoogle();
    } catch (err) {
      afficherErreurCloud('Connexion refusée', err);
      throw err;
    }
  };

  const gererDeconnexion = () => {
    setMenuMobileOuvert(false);
    void seDeconnecterFirebase().catch((err) => afficherErreurCloud('Erreur de déconnexion', err));
  };

  const changerPage = (page: PageId) => {
    if (!sessionUtilisateur) return;
    if (peutAccederPage(sessionUtilisateur.role, page)) {
      setPageActive(page);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  };

  // --- Migration locale -> cloud ---
  const importerLocalVersCloud = async () => {
    if (!acteurAudit) return;
    const total = await importerDonneesLocalesVersCloud(donneesLocales, acteurAudit);
    try {
      localStorage.setItem(CLE_MIGRATION_DONE, '1');
    } catch {
      // Ignore
    }
    setMigrationOuverte(false);
    toast.succes('Import terminé', `${total} enregistrement(s) transféré(s) vers le cloud.`);
  };

  const ignorerMigrationLocale = () => {
    try {
      localStorage.setItem(CLE_MIGRATION_DONE, '1');
    } catch {
      // Ignore
    }
    setMigrationOuverte(false);
  };

  // --- Opérations CRUD Produits & Séries/IMEI ---
  const ajouterProduit = (produit: Produit) => {
    if (!acteurAudit) return;
    const codesExistants = produits.map((p) => obtenirCodeQrProduit(p));
    const codeQr =
      produit.codeQr?.trim() || genererCodeQr(produit.reference || produit.id, codesExistants);
    void enregistrerProduitCloud({ ...produit, codeQr }, false, acteurAudit).catch((err) =>
      afficherErreurCloud('Ajout produit refusé', err)
    );
  };

  const modifierProduit = (produitModifie: Produit) => {
    if (!acteurAudit) return;
    const precedent = produits.find((p) => p.id === produitModifie.id);
    const codesExistants = produits
      .filter((p) => p.id !== produitModifie.id)
      .map((p) => obtenirCodeQrProduit(p));
    const codeQr =
      produitModifie.codeQr?.trim() ||
      genererCodeQr(produitModifie.reference || produitModifie.id, codesExistants);
    void enregistrerProduitCloud({ ...produitModifie, codeQr }, true, acteurAudit, precedent).catch(
      (err) => afficherErreurCloud('Modification produit refusée', err)
    );
  };

  const supprimerProduit = (id: string) => {
    if (!acteurAudit) return;
    const cible = produits.find((p) => p.id === id);
    if (!cible) return;
    void supprimerProduitCloud(cible, acteurAudit)
      .then(() => {
        toast.succes('Produit supprimé', `${cible.nom} a été retiré du catalogue.`);
      })
      .catch((err) => afficherErreurCloud('Suppression refusée', err));
  };

  const ajouterSeriesLot = async (
    produit: Produit,
    numeros: string[]
  ): Promise<{ ajoutes: number; ignores: string[] }> => {
    if (!acteurAudit) throw new Error('Session utilisateur introuvable.');
    const res = await enregistrerSeriesLotCloud(produit, numeros, acteurAudit);
    if (res.ajoutes > 0) {
      toast.succes(
        'Séries enregistrées',
        `${res.ajoutes} IMEI/S/N ajouté(s) pour ${produit.nom}.`
      );
    }
    return res;
  };

  const supprimerSerie = async (serie: SerieProduit) => {
    if (!acteurAudit) return;
    await supprimerSerieCloud(serie, acteurAudit);
    toast.succes('Numéro de série retiré', `${serie.serialNumber} supprimé du stock.`);
  };

  // --- Opérations CRUD Catégories ---
  const ajouterCategorie = (categorie: Categorie) => {
    if (!acteurAudit) return;
    void enregistrerCategorieCloud(categorie, false, acteurAudit).catch((err) =>
      afficherErreurCloud('Ajout catégorie refusé', err)
    );
  };

  const modifierCategorie = (categorieModifiee: Categorie) => {
    if (!acteurAudit) return;
    const precedente = categories.find((c) => c.id === categorieModifiee.id);
    void enregistrerCategorieCloud(categorieModifiee, true, acteurAudit, precedente).catch((err) =>
      afficherErreurCloud('Modification catégorie refusée', err)
    );
  };

  const supprimerCategorie = (id: string) => {
    if (!acteurAudit) return;
    const cible = categories.find((c) => c.id === id);
    if (!cible) return;
    void supprimerCategorieCloud(cible, acteurAudit)
      .then(() => {
        toast.succes('Catégorie supprimée', `"${cible.nom}" a été supprimée.`);
      })
      .catch((err) => afficherErreurCloud('Suppression refusée', err));
  };

  // --- Ventes (atomiques), annulations & crédits ---
  const validerVente = async (vente: Vente) => {
    if (!acteurAudit) throw new Error('Vous devez être connecté pour valider une vente.');
    const venteAvecSession: Vente = {
      ...vente,
      shiftId: sessionCaisseActive?.id ?? vente.shiftId,
      vendeurUid: acteurAudit.uid,
    };
    await validerVenteAtomique(venteAvecSession, acteurAudit);
  };

  const annulerVente = (id: string, motif?: string) => {
    if (!acteurAudit) return;
    const cible = ventes.find((v) => v.id === id);
    if (!cible || cible.statut === 'annulee') return;
    void annulerVenteAtomique(
      cible,
      motif || 'Annulation administrative',
      produits,
      acteurAudit
    )
      .then(() => {
        toast.succes(
          'Facture annulée',
          `${cible.numeroFacture} annulée, stock et IMEI restaurés.`
        );
      })
      .catch((err) => afficherErreurCloud('Annulation refusée', err));
  };

  const enregistrerPaiementCredit = (venteId: string, paiement: PaiementCredit) => {
    if (!acteurAudit) return;
    const cible = ventes.find((v) => v.id === venteId);
    if (!cible) return;
    const paiementAvecShift: PaiementCredit = {
      ...paiement,
      shiftId: sessionCaisseActive?.id,
      utilisateurUid: acteurAudit.uid,
    };
    void ajouterPaiementCreditCloud(cible, paiementAvecShift, acteurAudit).catch((err) =>
      afficherErreurCloud('Paiement crédit refusé', err)
    );
  };

  const modifierEcheanceCredit = (venteId: string, nouvelleDate?: string) => {
    if (!acteurAudit) return;
    const cible = ventes.find((v) => v.id === venteId);
    if (!cible) return;
    void modifierEcheanceCreditCloud(cible, nouvelleDate, acteurAudit).catch((err) =>
      afficherErreurCloud('Mise à jour échéance refusée', err)
    );
  };

  // --- Mouvements de stock ---
  const enregistrerMouvementStock = (mouvement: MouvementStock) => {
    if (!acteurAudit) return;
    const produit = produits.find((p) => p.id === mouvement.produitId);
    if (!produit) return;
    void enregistrerMouvementStockCloud(mouvement, produit, acteurAudit)
      .then(() => {
        toast.succes(
          mouvement.type === 'entree' ? 'Entrée de stock enregistrée' : 'Sortie de stock enregistrée',
          `${mouvement.nomProduit} (${mouvement.type === 'entree' ? '+' : '-'}${mouvement.quantite}).`
        );
      })
      .catch((err) => afficherErreurCloud('Mouvement de stock refusé', err));
  };

  const enregistrerMouvementsStockLot = (mouvements: MouvementStock[]) => {
    if (!acteurAudit || mouvements.length === 0) return;
    void enregistrerMouvementsStockLotCloud(mouvements, produits, acteurAudit)
      .then(() => {
        toast.succes(
          'Inventaire appliqué',
          `${mouvements.length} ajustement(s) de stock enregistré(s).`
        );
      })
      .catch((err) => afficherErreurCloud('Inventaire refusé', err));
  };

  // --- Dépenses & Apports de caisse ---
  const ajouterDepense = (depense: Depense) => {
    if (!acteurAudit) return;
    const verif = verifierDepenseAutorisee(
      depense.montant,
      ventes,
      depenses,
      parametres.devise,
      apportsCaisse
    );
    if (!verif.autorise) return;
    const depenseAvecShift: Depense = {
      ...depense,
      utilisateurUid: acteurAudit.uid,
      shiftId: sessionCaisseActive?.id,
    };
    void enregistrerDepenseCloud(depenseAvecShift, acteurAudit).catch((err) =>
      afficherErreurCloud('Dépense refusée', err)
    );
  };

  const supprimerDepense = (id: string) => {
    if (!acteurAudit) return;
    const cible = depenses.find((d) => d.id === id);
    if (!cible) return;
    void supprimerDepenseCloud(cible, acteurAudit)
      .then(() => {
        toast.succes('Dépense supprimée', `"${cible.libelle}" supprimée.`);
      })
      .catch((err) => afficherErreurCloud('Suppression refusée', err));
  };

  const ajouterApportCaisse = (apport: ApportCaisse) => {
    if (!acteurAudit) return;
    const apportAvecShift: ApportCaisse = {
      ...apport,
      utilisateurUid: acteurAudit.uid,
      shiftId: sessionCaisseActive?.id,
    };
    void enregistrerApportCloud(apportAvecShift, acteurAudit).catch((err) =>
      afficherErreurCloud('Apport refusé', err)
    );
  };

  const supprimerApportCaisse = (id: string) => {
    if (!acteurAudit) return;
    const cible = apportsCaisse.find((a) => a.id === id);
    if (!cible) return;
    void supprimerApportCloud(cible, acteurAudit)
      .then(() => {
        toast.succes('Apport supprimé', `"${cible.libelle}" supprimé.`);
      })
      .catch((err) => afficherErreurCloud('Suppression refusée', err));
  };

  // --- Sessions de caisse & Rapport Z ---
  const ouvrirSessionCaisse = async (
    openingFloat: number,
    deviceLabel: string
  ): Promise<SessionCaisse> => {
    if (!acteurAudit) throw new Error('Session utilisateur introuvable.');
    return ouvrirSessionCaisseCloud(openingFloat, deviceLabel, acteurAudit);
  };

  const cloturerSessionCaisse = async (
    shift: SessionCaisse,
    countedCash: number,
    closingNote: string,
    autres: { countedOrangeMoney?: number; countedMoovMoney?: number; countedCard?: number }
  ): Promise<SessionCaisse> => {
    if (!acteurAudit) throw new Error('Session utilisateur introuvable.');
    return cloturerSessionCaisseCloud(
      shift,
      countedCash,
      closingNote,
      autres,
      ventes,
      depenses,
      apportsCaisse,
      acteurAudit
    );
  };

  // --- Gestion du personnel & Paramètres ---
  const mettreAJourStaff = async (
    cible: ProfilStaff,
    role: RoleAssignable,
    status: StatutStaff
  ) => {
    if (!acteurAudit) return;
    try {
      await mettreAJourStaffCloud(cible, role, status, acteurAudit);
    } catch (err) {
      afficherErreurCloud('Mise à jour employé refusée', err);
      throw err;
    }
  };

  const supprimerStaff = async (cible: ProfilStaff) => {
    if (!acteurAudit) return;
    try {
      await supprimerStaffCloud(cible, acteurAudit);
      toast.succes('Compte supprimé', `${cible.nom} (${cible.email}) a été retiré.`);
    } catch (err) {
      afficherErreurCloud('Suppression refusée', err);
      throw err;
    }
  };

  const ajouterAdminAutorise = async (
    email: string,
    label?: string,
    membreExistant?: ProfilStaff
  ) => {
    if (!acteurAudit) return;
    try {
      await ajouterAdminAutoriseCloud(email, label, membreExistant, acteurAudit);
    } catch (err) {
      afficherErreurCloud('Autorisation admin refusée', err);
      throw err;
    }
  };

  const retirerAdminAutorise = async (
    email: string,
    membreExistant: ProfilStaff | undefined,
    retrograderMembre: boolean
  ) => {
    if (!acteurAudit) return;
    try {
      await retirerAdminAutoriseCloud(email, membreExistant, retrograderMembre, acteurAudit);
    } catch (err) {
      afficherErreurCloud('Retrait admin refusé', err);
      throw err;
    }
  };

  const sauvegarderParametres = (nouveauxParams: ParametresBoutique) => {
    if (!acteurAudit) return;
    const precedent = parametres;
    setParametres(nouveauxParams);
    void sauvegarderConfigCloud(nouveauxParams, acteurAudit, precedent).catch((err) => {
      setParametres(precedent);
      afficherErreurCloud('Enregistrement paramètres refusé', err);
    });
  };

  const changerTheme = (nouveauTheme: ThemeApparence) => {
    const themeActuel = parametres.theme ?? 'clair';
    if (themeActuel === nouveauTheme) return;
    const maj: ParametresBoutique = { ...parametres, theme: nouveauTheme };
    setParametres(maj);
    if (acteurAudit && profilStaff?.role === 'admin') {
      void sauvegarderConfigCloud(maj, acteurAudit, parametres).catch(() => {
        // Silencieux : le thème reste appliqué localement pour les non-admins
      });
    }
  };

  // --- Écrans d'attente / connexion / approbation ---
  if (!authReady) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3 text-slate-600 dark:text-slate-300">
          <Loader2 className="h-8 w-8 animate-spin text-[#0A3072] dark:text-blue-400" />
          <p className="text-sm font-medium">Connexion au cloud FLASH-SHOP...</p>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <ConnexionPage parametres={parametres} onConnexionGoogle={gererConnexionGoogle} />;
  }

  if (!profilStaff) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-slate-50 p-4 dark:bg-slate-950">
        <div className="flex max-w-sm flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
          {erreurProfil ? (
            <>
              <p className="text-sm font-semibold text-red-600 dark:text-red-400">{erreurProfil}</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setRecheckProfilTick((n) => n + 1)}
                  className="h-10 rounded-lg bg-[#0A3072] px-4 text-xs font-semibold text-white hover:bg-blue-900"
                >
                  Réessayer
                </button>
                <button
                  type="button"
                  onClick={gererDeconnexion}
                  className="h-10 rounded-lg border border-slate-200 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Se déconnecter
                </button>
              </div>
            </>
          ) : (
            <>
              <Loader2 className="h-8 w-8 animate-spin text-[#0A3072] dark:text-blue-400" />
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                Vérification du compte employé...
              </p>
            </>
          )}
        </div>
      </div>
    );
  }

  if (profilStaff.status !== 'active' || !sessionUtilisateur) {
    return (
      <EnAttenteApprobationPage
        profil={profilStaff}
        onActualiser={() => setRecheckProfilTick((n) => n + 1)}
        onDeconnexion={gererDeconnexion}
      />
    );
  }

  const pageCourante = peutAccederPage(sessionUtilisateur.role, pageActive)
    ? pageActive
    : getPageDefautRole(sessionUtilisateur.role);

  return (
    <div className="flex min-h-[100dvh] w-full overflow-x-clip bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      <Sidebar
        pageActive={pageCourante}
        role={sessionUtilisateur.role}
        onChangerPage={changerPage}
        parametres={parametres}
        theme={parametres.theme ?? 'clair'}
        onChangerTheme={changerTheme}
        ouvertMobile={menuMobileOuvert}
        onFermerMobile={() => setMenuMobileOuvert(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          pageActive={pageCourante}
          session={sessionUtilisateur}
          produitsEnAlerte={produitsEnAlerte}
          onOuvrirMenu={() => setMenuMobileOuvert(true)}
          onAllerPage={changerPage}
          onDeconnexion={gererDeconnexion}
        />

        <main className="flex-1 p-3 pb-[calc(5.25rem+env(safe-area-inset-bottom,0px))] sm:p-6 lg:pb-6">
          {pageCourante === 'dashboard' && (
            <DashboardPage
              donnees={donnees}
              role={sessionUtilisateur.role}
              onAllerPage={changerPage}
            />
          )}

          {pageCourante === 'produits' && (
            <ProduitsPage
              produits={produits}
              categories={categories}
              series={series}
              devise={parametres.devise}
              nomBoutique={parametres.nomBoutique}
              lectureSeule={sessionUtilisateur.role === 'caissier'}
              onAjouterProduit={ajouterProduit}
              onModifierProduit={modifierProduit}
              onSupprimerProduit={supprimerProduit}
              onAjouterSeriesLot={ajouterSeriesLot}
              onSupprimerSerie={supprimerSerie}
            />
          )}

          {pageCourante === 'categories' && (
            <CategoriesPage
              categories={categories}
              produits={produits}
              onAjouterCategorie={ajouterCategorie}
              onModifierCategorie={modifierCategorie}
              onSupprimerCategorie={supprimerCategorie}
            />
          )}

          {pageCourante === 'caisse' && (
            <VentesCaissePage
              produits={produits}
              categories={categories}
              ventes={ventes}
              series={series}
              sessionCaisseActive={sessionCaisseActive}
              role={sessionUtilisateur.role}
              parametres={parametres}
              nombreVentesExistantes={ventes.length}
              vendeurNom={sessionUtilisateur.nomUtilisateur || sessionUtilisateur.nom}
              clientPrefill={clientPrefill}
              onValiderVente={validerVente}
              onAjouterProduit={ajouterProduit}
              onOuvrirSessions={() => changerPage('sessions')}
            />
          )}

          {pageCourante === 'clients' && (
            <ClientsPage
              ventes={ventes}
              parametres={parametres}
              role={sessionUtilisateur.role}
              peutVendre={peutAccederPage(sessionUtilisateur.role, 'caisse')}
              onNouvelleVenteClient={(client) => {
                setClientPrefill({
                  nom: client.nom,
                  telephone: client.telephone,
                  tick: Date.now(),
                });
                changerPage('caisse');
              }}
            />
          )}

          {pageCourante === 'sessions' && (
            <SessionsCaissePage
              sessions={sessionsCaisse}
              ventes={ventes}
              depenses={depenses}
              apports={apportsCaisse}
              sessionUtilisateur={sessionUtilisateur}
              parametres={parametres}
              role={sessionUtilisateur.role}
              onOuvrirSession={ouvrirSessionCaisse}
              onCloturerSession={cloturerSessionCaisse}
            />
          )}

          {pageCourante === 'credits' && (
            <CreditsPage
              ventes={ventes}
              parametres={parametres}
              role={sessionUtilisateur.role}
              onEnregistrerPaiementCredit={enregistrerPaiementCredit}
              onModifierEcheanceCredit={modifierEcheanceCredit}
              onSupprimerVente={annulerVente}
              onSauvegarderParametres={sauvegarderParametres}
            />
          )}

          {pageCourante === 'historique' && (
            <HistoriqueVentesPage
              ventes={ventes}
              parametres={parametres}
              role={sessionUtilisateur.role}
              onSupprimerVente={annulerVente}
            />
          )}

          {pageCourante === 'stocks' && (
            <StocksPage
              produits={produits}
              mouvements={mouvementsStock}
              devise={parametres.devise}
              nomBoutique={parametres.nomBoutique}
              onEnregistrerMouvement={enregistrerMouvementStock}
              onEnregistrerMouvementsLot={enregistrerMouvementsStockLot}
            />
          )}

          {pageCourante === 'depenses' && (
            <DepensesPage
              depenses={depenses}
              apportsCaisse={apportsCaisse}
              ventes={ventes}
              devise={parametres.devise}
              utilisateurNom={sessionUtilisateur.nomUtilisateur || sessionUtilisateur.nom}
              onAjouterDepense={ajouterDepense}
              onSupprimerDepense={supprimerDepense}
              onAjouterApportCaisse={ajouterApportCaisse}
              onSupprimerApportCaisse={supprimerApportCaisse}
            />
          )}

          {pageCourante === 'rapports' && (
            <RapportsPage donnees={donnees} role={sessionUtilisateur.role} />
          )}

          {pageCourante === 'audit' && <AuditLogPage logs={auditLogs} />}

          {pageCourante === 'utilisateurs' && (
            <UtilisateursPage
              staff={staff}
              adminsAutorises={adminsAutorises}
              utilisateurConnecteId={sessionUtilisateur.id}
              emailConnecte={sessionUtilisateur.email || ''}
              onMettreAJourStaff={mettreAJourStaff}
              onSupprimerStaff={supprimerStaff}
              onAjouterAdminAutorise={ajouterAdminAutorise}
              onRetirerAdminAutorise={retirerAdminAutorise}
              onRetourParametres={() => changerPage('parametres')}
            />
          )}

          {pageCourante === 'parametres' && (
            <ParametresPage
              donnees={donnees}
              nbStaff={staff.length}
              peutMigrerLocal={profilStaff.role === 'admin' && aDonneesLocales}
              onOuvrirMigration={() => setMigrationOuverte(true)}
              onSauvegarderParametres={sauvegarderParametres}
              onAllerUtilisateurs={() => changerPage('utilisateurs')}
            />
          )}
        </main>
      </div>

      <MobileBottomNav
        pageActive={pageCourante}
        role={sessionUtilisateur.role}
        onChangerPage={changerPage}
        onOuvrirMenu={() => setMenuMobileOuvert(true)}
      />

      <ModalMigrationLocale
        ouvert={migrationOuverte}
        donneesLocales={donneesLocales}
        onImporter={importerLocalVersCloud}
        onIgnorer={ignorerMigrationLocale}
      />
    </div>
  );
}
