import assert from 'node:assert/strict';
import test from 'node:test';
import { verifierRemiseCaissier } from './heldCarts';

test('verifierRemiseCaissier bloque les remises au-dessus du plafond pour les caissiers', () => {
  const ok = verifierRemiseCaissier(100000, 10000, 'caissier', 10);
  assert.equal(ok.autorise, true);

  const trop = verifierRemiseCaissier(100000, 15000, 'caissier', 10);
  assert.equal(trop.autorise, false);
  assert.equal(trop.pctMax, 10);
  assert.equal(trop.montantMax, 10000);

  const bloqueZero = verifierRemiseCaissier(50000, 500, 'caissier', 0);
  assert.equal(bloqueZero.autorise, false);
});

test('verifierRemiseCaissier exempte les administrateurs et comptables', () => {
  assert.equal(verifierRemiseCaissier(100000, 50000, 'admin', 5).autorise, true);
  assert.equal(verifierRemiseCaissier(100000, 50000, 'super_admin', 0).autorise, true);
  assert.equal(verifierRemiseCaissier(100000, 50000, 'comptable', 0).autorise, true);
});
