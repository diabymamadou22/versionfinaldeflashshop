import assert from 'node:assert/strict';
import test from 'node:test';
import { Depense, Vente } from '../types';
import { calculerAnalytiquePeriode } from './analytics';

test('calculerAnalytiquePeriode calcule CA, bénéfice net et mix paiement en excluant les annulées', () => {
  const maintenant = new Date('2026-12-10T18:00:00.000Z');
  const ventes: Vente[] = [
    {
      id: 'v1',
      numeroFacture: 'FAC-1',
      date: '2026-12-10T10:00:00.000Z',
      clientNom: 'Moussa',
      modePaiement: 'Especes',
      lignes: [
        {
          produitId: 'p1',
          reference: 'R1',
          nomProduit: 'Téléphone',
          quantite: 1,
          prixAchatUnitaire: 60000,
          prixUnitaire: 100000,
          sousTotal: 100000,
        },
      ],
      total: 100000,
    },
    {
      id: 'v2',
      numeroFacture: 'FAC-2',
      date: '2026-12-09T11:00:00.000Z',
      clientNom: 'Salif',
      modePaiement: 'Orange Money',
      estCredit: true,
      montantPaye: 20000,
      lignes: [
        {
          produitId: 'p2',
          reference: 'R2',
          nomProduit: 'Accessoire',
          quantite: 1,
          prixAchatUnitaire: 30000,
          prixUnitaire: 50000,
          sousTotal: 50000,
        },
      ],
      total: 50000,
    },
    {
      id: 'v3',
      numeroFacture: 'FAC-3',
      date: '2026-12-10T12:00:00.000Z',
      clientNom: 'Annulé',
      modePaiement: 'Carte',
      statut: 'annulee',
      lignes: [],
      total: 99999,
    },
  ];
  const depenses: Depense[] = [
    {
      id: 'd1',
      libelle: 'Transport',
      categorie: 'Transport',
      montant: 10000,
      date: '2026-12-10T15:00:00.000Z',
    },
  ];

  const res = calculerAnalytiquePeriode(ventes, depenses, 7, maintenant);
  assert.equal(res.tendance.length, 7);
  assert.equal(res.caPeriode, 150000);
  assert.equal(res.depensesPeriode, 10000);
  // Marge = (100k - 60k) + (50k - 30k) = 60k ; Bénéfice = 60k - 10k = 50k
  assert.equal(res.beneficePeriode, 50000);
  assert.equal(res.nbVentesPeriode, 2);
  assert.equal(res.panierMoyen, 75000);

  const parMode = new Map(res.repartitionPaiements.map((p) => [p.mode, p.montant]));
  assert.equal(parMode.get('Especes'), 100000);
  assert.equal(parMode.get('Orange Money'), 20000);
  assert.equal(parMode.get('Credit'), 30000);
});
