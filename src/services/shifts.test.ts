import assert from 'node:assert/strict';
import test from 'node:test';
import { ApportCaisse, Depense, Vente } from '../types';
import { calculerEcartCaisse, calculerResumeSessionCaisse } from './shifts';

test('calculerResumeSessionCaisse exclut les ventes annulées et réconcilie les espèces', () => {
  const ventes: Vente[] = [
    {
      id: 'v1',
      numeroFacture: 'FAC-1',
      date: '2026-12-18T10:00:00.000Z',
      clientNom: 'Client A',
      modePaiement: 'Especes',
      lignes: [],
      total: 50000,
      shiftId: 'shf-1',
      statut: 'validee',
    },
    {
      id: 'v2',
      numeroFacture: 'FAC-2',
      date: '2026-12-18T11:00:00.000Z',
      clientNom: 'Client B',
      modePaiement: 'Orange Money',
      lignes: [],
      total: 25000,
      shiftId: 'shf-1',
      statut: 'validee',
    },
    {
      id: 'v3',
      numeroFacture: 'FAC-3',
      date: '2026-12-18T12:00:00.000Z',
      clientNom: 'Client Annulé',
      modePaiement: 'Especes',
      lignes: [],
      total: 100000,
      shiftId: 'shf-1',
      statut: 'annulee',
    },
    {
      id: 'v4',
      numeroFacture: 'FAC-4',
      date: '2026-12-10T10:00:00.000Z',
      clientNom: 'Client Crédit',
      modePaiement: 'Especes',
      lignes: [],
      total: 40000,
      estCredit: true,
      montantPaye: 15000,
      paiementsCredit: [
        {
          id: 'p1',
          date: '2026-12-18T13:00:00.000Z',
          montant: 15000,
          modePaiement: 'Especes',
          shiftId: 'shf-1',
        },
      ],
    },
  ];

  const depenses: Depense[] = [
    {
      id: 'd1',
      libelle: 'Transport',
      categorie: 'Transport',
      montant: 5000,
      date: '2026-12-18T14:00:00.000Z',
      shiftId: 'shf-1',
    },
  ];

  const apports: ApportCaisse[] = [
    {
      id: 'a1',
      libelle: 'Monnaie ajoutée',
      montant: 10000,
      date: '2026-12-18T09:30:00.000Z',
      shiftId: 'shf-1',
    },
  ];

  const resume = calculerResumeSessionCaisse(
    { id: 'shf-1', openingFloat: 20000 },
    ventes,
    depenses,
    apports
  );

  assert.equal(resume.salesCount, 2);
  assert.equal(resume.salesCash, 50000);
  assert.equal(resume.salesOrangeMoney, 25000);
  assert.equal(resume.creditRepaymentsCash, 15000);
  assert.equal(resume.expensesCash, 5000);
  assert.equal(resume.cashIns, 10000);
  // 20000 + 50000 + 15000 + 10000 - 5000 = 90000
  assert.equal(resume.expectedCash, 90000);
  assert.equal(calculerEcartCaisse(88500, resume.expectedCash), -1500);
  assert.equal(calculerEcartCaisse(90000, resume.expectedCash), 0);
});
