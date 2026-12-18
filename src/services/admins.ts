import { AdminAutorise, ProfilStaff } from '../types';

export const REGEX_EMAIL_ADMIN = /^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$/;

export function normaliserEmailAdmin(brut: string): string {
  return brut.trim().toLowerCase();
}

export interface ResultatValidationEmailAdmin {
  valide: boolean;
  email?: string;
  erreur?: string;
}

export function validerEmailAdmin(
  brut: string,
  existants: string[],
  emailBootstrap: string
): ResultatValidationEmailAdmin {
  const email = normaliserEmailAdmin(brut);
  if (!email) {
    return { valide: false, erreur: 'Veuillez saisir une adresse email Google.' };
  }
  if (email.length > 180) {
    return { valide: false, erreur: 'Cette adresse email est trop longue (max 180 caractères).' };
  }
  if (!REGEX_EMAIL_ADMIN.test(email)) {
    return {
      valide: false,
      erreur: "Format d'adresse email invalide (ex: associe@gmail.com).",
    };
  }
  if (email === normaliserEmailAdmin(emailBootstrap)) {
    return {
      valide: false,
      erreur: 'Le propriétaire principal est déjà administrateur permanent.',
    };
  }
  if (existants.some((e) => normaliserEmailAdmin(e) === email)) {
    return {
      valide: false,
      erreur: 'Cette adresse email est déjà autorisée comme administrateur.',
    };
  }
  return { valide: true, email };
}

export type StatutSuperviseur =
  | 'principal'
  | 'actif'
  | 'en_attente_connexion'
  | 'compte_desactive'
  | 'promu_equipe';

export interface EntreeSuperviseur {
  email: string;
  label?: string;
  statut: StatutSuperviseur;
  estPrincipal: boolean;
  estPreAutorise: boolean;
  membreStaff?: ProfilStaff;
  addedAt?: string;
  addedByName?: string;
}

/**
 * Construit une vue unifiée des administrateurs autorisés :
 * propriétaire principal + emails pré-autorisés + admins promus depuis la table équipe.
 */
export function construireVueSuperviseurs(
  adminsAutorises: AdminAutorise[],
  staff: ProfilStaff[],
  emailBootstrap: string
): {
  entrees: EntreeSuperviseur[];
  nbActifs: number;
  nbPreAutorises: number;
  nbEnAttenteConnexion: number;
} {
  const boot = normaliserEmailAdmin(emailBootstrap);
  const staffParEmail = new Map<string, ProfilStaff>();
  for (const m of staff) {
    staffParEmail.set(normaliserEmailAdmin(m.email), m);
  }

  const emailsTraites = new Set<string>([boot]);
  const entrees: EntreeSuperviseur[] = [
    {
      email: boot,
      label: 'Propriétaire principal',
      statut: 'principal',
      estPrincipal: true,
      estPreAutorise: true,
      membreStaff: staffParEmail.get(boot),
    },
  ];

  const preAutorisesTries = [...adminsAutorises].sort((a, b) =>
    (b.addedAt || '').localeCompare(a.addedAt || '')
  );

  for (const item of preAutorisesTries) {
    const email = normaliserEmailAdmin(item.email);
    if (!email || emailsTraites.has(email)) continue;
    emailsTraites.add(email);
    const membre = staffParEmail.get(email);

    let statut: StatutSuperviseur = 'en_attente_connexion';
    if (membre) {
      if (membre.status === 'revoked') {
        statut = 'compte_desactive';
      } else if (membre.status === 'active' && membre.role === 'admin') {
        statut = 'actif';
      } else {
        statut = 'en_attente_connexion';
      }
    }

    entrees.push({
      email,
      label: item.label,
      statut,
      estPrincipal: false,
      estPreAutorise: true,
      membreStaff: membre,
      addedAt: item.addedAt,
      addedByName: item.addedByName,
    });
  }

  // Inclut aussi les administrateurs actifs promus directement via la table d'équipe
  for (const m of staff) {
    const email = normaliserEmailAdmin(m.email);
    if (m.role !== 'admin' || m.status !== 'active' || emailsTraites.has(email)) continue;
    emailsTraites.add(email);
    entrees.push({
      email,
      label: 'Promu depuis l’équipe',
      statut: 'promu_equipe',
      estPrincipal: false,
      estPreAutorise: false,
      membreStaff: m,
    });
  }

  const nbActifs = entrees.filter(
    (e) =>
      e.statut === 'principal' ||
      e.statut === 'actif' ||
      e.statut === 'promu_equipe'
  ).length;
  const nbPreAutorises = entrees.filter((e) => e.estPreAutorise).length;
  const nbEnAttenteConnexion = entrees.filter((e) => e.statut === 'en_attente_connexion').length;

  return {
    entrees,
    nbActifs,
    nbPreAutorises,
    nbEnAttenteConnexion,
  };
}
