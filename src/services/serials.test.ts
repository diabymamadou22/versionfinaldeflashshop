import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculerDateFinGarantie,
  evaluerStatutGarantie,
  genererIdSerie,
  normaliserNumeroSerie,
  validerListeSeries,
} from './serials';

test('normaliserNumeroSerie et genererIdSerie produisent des IDs Firestore sûrs', () => {
  assert.equal(normaliserNumeroSerie(' 35-6938 035643809 '), '35-6938035643809');
  assert.equal(genererIdSerie('imei/12345 67'), 'sn_IMEI_1234567');
  assert.equal(genererIdSerie('   '), '');
});

test('validerListeSeries détecte les doublons et quantités insuffisantes', () => {
  const ok = validerListeSeries(['SN001', 'sn002'], 2);
  assert.equal(ok.valide, true);
  assert.deepEqual(ok.normalises, ['SN001', 'SN002']);

  const doublon = validerListeSeries(['SN001', 'sn001'], 2);
  assert.equal(doublon.valide, false);
  assert.match(doublon.erreur || '', /double/i);

  const manquant = validerListeSeries(['SN001'], 2);
  assert.equal(manquant.valide, false);
});

test('calculerDateFinGarantie et evaluerStatutGarantie', () => {
  const fin = calculerDateFinGarantie('2026-01-15T10:00:00.000Z', 12);
  assert.ok(fin && fin.startsWith('2027-01-15'));

  const active = evaluerStatutGarantie(fin, new Date('2026-06-01T10:00:00.000Z'));
  assert.equal(active.statut, 'active');
  assert.ok(active.joursRestants > 100);

  const expiree = evaluerStatutGarantie(fin, new Date('2027-02-01T10:00:00.000Z'));
  assert.equal(expiree.statut, 'expiree');
  assert.equal(expiree.joursRestants, 0);

  assert.equal(calculerDateFinGarantie('2026-01-15T10:00:00.000Z', 0), undefined);
});
