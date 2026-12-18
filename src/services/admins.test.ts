import assert from 'node:assert/strict';
import test from 'node:test';
import { AdminAutorise, ProfilStaff } from '../types';
import {
  construireVueSuperviseurs,
  normaliserEmailAdmin,
  validerEmailAdmin,
} from './admins';

const BOOTSTRAP = 'diabymamadou3344@gmail.com';

test('normaliserEmailAdmin nettoie et passe en minuscules', () => {
  assert.equal(normaliserEmailAdmin('  Associe.Shop@Gmail.COM '), 'associe.shop@gmail.com');
});

test('validerEmailAdmin rejette les formats invalides, doublons et bootstrap', () => {
  assert.equal(validerEmailAdmin('', [], BOOTSTRAP).valide, false);
  assert.equal(validerEmailAdmin('pas-un-email', [], BOOTSTRAP).valide, false);
  assert.equal(validerEmailAdmin('DIABYMAMADOU3344@gmail.com', [], BOOTSTRAP).valide, false);
  assert.equal(
    validerEmailAdmin('gerant@gmail.com', ['gerant@gmail.com'], BOOTSTRAP).valide,
    false
  );
  const ok = validerEmailAdmin('  Nouveau.Admin@Gmail.com ', ['autre@gmail.com'], BOOTSTRAP);
  assert.equal(ok.valide, true);
  assert.equal(ok.email, 'nouveau.admin@gmail.com');
});

test('construireVueSuperviseurs fusionne principal, pré-autorisés et admins promus', () => {
  const autorises: AdminAutorise[] = [
    { email: 'attente@gmail.com', label: 'Associé', addedAt: '2026-12-10T10:00:00.000Z' },
    { email: 'actif@gmail.com', label: 'Co-gérant', addedAt: '2026-12-12T10:00:00.000Z' },
    { email: 'revoque@gmail.com', addedAt: '2026-12-11T10:00:00.000Z' },
  ];
  const staff: ProfilStaff[] = [
    {
      uid: 'u1',
      email: BOOTSTRAP,
      nom: 'Mamadou',
      role: 'admin',
      status: 'active',
    },
    {
      uid: 'u2',
      email: 'Actif@Gmail.com',
      nom: 'Awa',
      role: 'admin',
      status: 'active',
    },
    {
      uid: 'u3',
      email: 'revoque@gmail.com',
      nom: 'Ibrahim',
      role: 'admin',
      status: 'revoked',
    },
    {
      uid: 'u4',
      email: 'promu@gmail.com',
      nom: 'Fatou',
      role: 'admin',
      status: 'active',
    },
  ];

  const vue = construireVueSuperviseurs(autorises, staff, BOOTSTRAP);
  assert.equal(vue.entrees.length, 5);
  assert.equal(vue.nbActifs, 3);
  assert.equal(vue.nbPreAutorises, 4);
  assert.equal(vue.nbEnAttenteConnexion, 1);

  assert.equal(vue.entrees[0].statut, 'principal');
  assert.equal(vue.entrees[1].statut, 'actif');
  assert.equal(vue.entrees[2].statut, 'compte_desactive');
  assert.equal(vue.entrees[3].statut, 'en_attente_connexion');
  assert.equal(vue.entrees[4].statut, 'promu_equipe');
});
