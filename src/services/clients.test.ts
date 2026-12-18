import assert from 'node:assert/strict';
import test from 'node:test';
import { Vente } from '../types';
import { construireProfilsClients } from './clients';

test('construireProfilsClients fusionne par téléphone normalisé et exclut les annulées et comptoir', () => {
  const ventes: Vente[] = [
    {
      id: 'v1',
      numeroFacture: 'FAC-1',
      date: '2026-12-01T10:00:00.000Z',
      clientNom: 'Awa Diallo',
      clientTelephone: '76 11 22 33',
      modePaiement: 'Especes',
      lignes: [
        {
          produitId: 'p1',
          reference: 'R1',
          nomProduit: 'iPhone 15',
          quantite: 1,
          prixAchatUnitaire: 400000,
          prixUnitaire: 500000,
          sousTotal: 500000,
          numerosSerie: ['356789012345678'],
        },
      ],
      remise: 10000,
      total: 490000,
    },
    {
      id: 'v2',
      numeroFacture: 'FAC-2',
      date: '2026-12-05T12:00:00.000Z',
      clientNom: 'Awa D.',
      clientTelephone: '+223 76112233',
      modePaiement: 'Orange Money',
      estCredit: true,
      montantPaye: 100000,
      lignes: [
        {
          produitId: 'p2',
          reference: 'R2',
          nomProduit: 'Chargeur',
          quantite: 2,
          prixAchatUnitaire: 5000,
          prixUnitaire: 10000,
          sousTotal: 20000,
        },
      ],
      total: 200000,
    },
    {
      id: 'v3',
      numeroFacture: 'FAC-3',
      date: '2026-12-06T12:00:00.000Z',
      clientNom: 'Awa Diallo',
      clientTelephone: '76112233',
      modePaiement: 'Especes',
      statut: 'annulee',
      lignes: [],
      total: 300000,
    },
    {
      id: 'v4',
      numeroFacture: 'FAC-4',
      date: '2026-12-06T14:00:00.000Z',
      clientNom: 'Client comptoir',
      modePaiement: 'Especes',
      lignes: [],
      total: 15000,
    },
  ];

  const profils = construireProfilsClients(ventes);
  assert.equal(profils.length, 1);
  assert.equal(profils[0].nbFactures, 2);
  assert.equal(profils[0].nbAnnulees, 1);
  assert.equal(profils[0].totalAchats, 690000);
  assert.equal(profils[0].creditEnCours, 100000);
  assert.equal(profils[0].totalRemises, 10000);
  assert.deepEqual(profils[0].seriesAchetees, ['356789012345678']);
});
