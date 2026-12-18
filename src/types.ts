/**
 * Identifiants des écrans de l'application FLASH-SHOP.
 */
export type PageId =
  | 'dashboard'
  | 'produits'
  | 'categories'
  | 'caisse'
  | 'sessions'
  | 'credits'
  | 'clients'
  | 'historique'
  | 'stocks'
  | 'depenses'
  | 'rapports'
  | 'audit'
  | 'utilisateurs'
  | 'parametres';

/**
 * Rôles disponibles dans l'application.
 */
export type RoleUtilisateur = 'super_admin' | 'admin' | 'comptable' | 'caissier';

/**
 * Rôles pouvant être attribués à un employé.
 */
export type RoleAssignable = 'admin' | 'comptable' | 'caissier';

export type StatutStaff = 'pending' | 'active' | 'revoked';

/**
 * Profil employé cloud lié à un compte Firebase Auth vérifié (sans mot de passe stocké).
 */
export interface ProfilStaff {
  uid: string;
  email: string;
  nom: string;
  photoURL?: string;
  role: RoleAssignable;
  status: StatutStaff;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Adresse email pré-autorisée à se connecter directement avec le rôle Administrateur.
 */
export interface AdminAutorise {
  email: string;
  label?: string;
  addedAt: string;
  addedByUid?: string;
  addedByName?: string;
}

/**
 * Compte utilisateur local (conservé pour compatibilité des tests unitaires et migration).
 */
export interface Utilisateur {
  id: string;
  nom: string;
  nomUtilisateur?: string;
  motDePasse: string;
  role: RoleAssignable;
  dateCreation: string;
}

/**
 * Session active de l'utilisateur connecté.
 */
export interface SessionUtilisateur {
  id: string;
  nom: string;
  email?: string;
  nomUtilisateur?: string;
  photoURL?: string;
  role: RoleUtilisateur;
}

/**
 * Statut calculé automatiquement selon la quantité en stock et le seuil d'alerte.
 */
export type StatutStock = 'en_stock' | 'stock_faible' | 'rupture';

/**
 * Représente une catégorie de matériels électroniques.
 */
export interface Categorie {
  id: string;
  nom: string;
  description: string;
  updatedAt?: string;
}

/**
 * Représente un article vendu dans la boutique.
 */
export interface Produit {
  id: string;
  reference: string;
  codeBarre: string;
  codeQr?: string;
  nom: string;
  description: string;
  categorieId: string;
  prixAchat: number;
  prixVente: number;
  stock: number;
  seuil: number;
  suiviSerie?: boolean;
  garantieMois?: number;
  dateAjout: string;
  updatedAt?: string;
}

export type StatutSerie = 'in_stock' | 'sold' | 'returned';

/**
 * Numéro de série / IMEI unique suivi en stock et lié à une vente et une garantie.
 */
export interface SerieProduit {
  id: string;
  serialNumber: string;
  productId: string;
  productName?: string;
  status: StatutSerie;
  saleId?: string;
  numeroFacture?: string;
  soldAt?: string;
  warrantyMonths?: number;
  warrantyUntil?: string;
  registeredBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Ligne d'un panier ou d'une facture de vente.
 */
export interface LigneVente {
  produitId: string;
  reference: string;
  nomProduit: string;
  quantite: number;
  prixAchatUnitaire: number;
  prixUnitaire: number;
  sousTotal: number;
  numerosSerie?: string[];
  garantieMois?: number;
  dateFinGarantie?: string;
}

export type ModePaiement = 'Especes' | 'Orange Money' | 'Moov Money' | 'Carte';

/**
 * Versement effectué pour rembourser une vente à crédit.
 */
export interface PaiementCredit {
  id: string;
  date: string;
  montant: number;
  modePaiement: ModePaiement;
  note?: string;
  shiftId?: string;
  utilisateurUid?: string;
}

export type StatutVente = 'validee' | 'annulee';

/**
 * Vente validée à la caisse (comptant ou à crédit).
 */
export interface Vente {
  id: string;
  numeroFacture: string;
  date: string;
  clientNom: string;
  clientTelephone?: string;
  modePaiement: ModePaiement;
  lignes: LigneVente[];
  sousTotalBrut?: number;
  remise?: number;
  total: number;
  vendeur?: string;
  vendeurUid?: string;
  shiftId?: string;
  estCredit?: boolean;
  montantPaye?: number;
  dateEcheanceCredit?: string;
  paiementsCredit?: PaiementCredit[];
  statut?: StatutVente;
  dateAnnulation?: string;
  motifAnnulation?: string;
  annuleePar?: string;
}

/**
 * Session de caisse (ouverture / clôture à l'aveugle / rapport Z immuable).
 */
export interface SessionCaisse {
  id: string;
  cashierUid: string;
  cashierName: string;
  deviceLabel?: string;
  openedAt: string;
  closedAt?: string;
  status: 'open' | 'closed';
  openingFloat: number;
  salesCount?: number;
  salesCash?: number;
  salesOrangeMoney?: number;
  salesMoovMoney?: number;
  salesCard?: number;
  creditSalesTotal?: number;
  creditRepaymentsCash?: number;
  expensesCash?: number;
  cashIns?: number;
  expectedCash?: number;
  countedCash?: number;
  countedOrangeMoney?: number;
  countedMoovMoney?: number;
  countedCard?: number;
  variance?: number;
  closingNote?: string;
}

/**
 * Entrée immuable du journal d'audit.
 */
export interface EntreeAudit {
  id: string;
  timestamp: string;
  actorUid: string;
  actorName: string;
  actorRole: RoleAssignable;
  actionType: string;
  entityType: string;
  entityId: string;
  summary: string;
  beforeSummary?: string;
  afterSummary?: string;
}

/**
 * Historique des entrées et sorties manuelles de stock.
 */
export interface MouvementStock {
  id: string;
  produitId: string;
  nomProduit: string;
  type: 'entree' | 'sortie';
  quantite: number;
  motif: string;
  date: string;
  utilisateurUid?: string;
}

/**
 * Dépense courante de fonctionnement de la boutique.
 */
export interface Depense {
  id: string;
  libelle: string;
  categorie: 'Loyer' | 'Electricite' | 'Transport' | 'Salaires' | 'Autre';
  montant: number;
  date: string;
  utilisateur?: string;
  utilisateurUid?: string;
  shiftId?: string;
}

/**
 * Fond de caisse initial ou apport manuel de trésorerie.
 */
export interface ApportCaisse {
  id: string;
  libelle: string;
  montant: number;
  date: string;
  utilisateur?: string;
  utilisateurUid?: string;
  shiftId?: string;
}

/**
 * Modèles visuels disponibles pour la Facture A4 Pro.
 */
export type DesignFactureA4 =
  | 'classique_bleu'
  | 'moderne_emeraude'
  | 'prestige_noir'
  | 'minimal_epure';

export type ModeLimiteCredit = 'par_client' | 'globale';

export type ThemeApparence = 'clair' | 'sombre';

/**
 * Informations générales de la boutique affichées dans l'interface et sur les reçus.
 */
export interface ParametresBoutique {
  nomBoutique: string;
  sousTitre: string;
  telephone: string;
  adresse: string;
  nomGerant: string;
  roleGerant: string;
  devise: string;
  logoDataUrl?: string;
  piedFacture?: string;
  designFactureA4?: DesignFactureA4;
  limiteCredit?: number;
  modeLimiteCredit?: ModeLimiteCredit;
  maxRemiseCaissierPct?: number;
  codeMaitreAdmin?: string;
  theme?: ThemeApparence;
  updatedAt?: string;
  updatedBy?: string;
}

/**
 * Structure complète de la base locale (utilisée pour la migration vers le cloud).
 */
export interface BaseDonnees {
  categories: Categorie[];
  produits: Produit[];
  ventes: Vente[];
  mouvementsStock: MouvementStock[];
  depenses: Depense[];
  apportsCaisse?: ApportCaisse[];
  utilisateurs: Utilisateur[];
  parametres: ParametresBoutique;
}
