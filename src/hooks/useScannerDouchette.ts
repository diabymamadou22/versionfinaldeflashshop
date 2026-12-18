import { useEffect, useRef } from 'react';
import { normaliserCodeScanne } from '../services/qrCode';

interface OptionsScannerDouchette {
  actif: boolean;
  onScan: (code: string) => void;
  delaiMaxEntreTouchesMs?: number;
  longueurMin?: number;
  ignorerSiChampActif?: boolean;
}

const TOUCHES_MODIFICATRICES = new Set([
  'Shift',
  'CapsLock',
  'NumLock',
  'ScrollLock',
  'Dead',
  'Tab',
]);

/**
 * Détecte les scans d'une douchette USB/Bluetooth (frappes très rapides terminées par Entrée).
 */
export function useScannerDouchette({
  actif,
  onScan,
  delaiMaxEntreTouchesMs = 100,
  longueurMin = 4,
  ignorerSiChampActif = true,
}: OptionsScannerDouchette): void {
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  useEffect(() => {
    if (!actif) return;

    let tampon = '';
    let dernierTemps = 0;

    const gererTouche = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (TOUCHES_MODIFICATRICES.has(e.key)) return;

      if (ignorerSiChampActif) {
        const cible = e.target as HTMLElement | null;
        if (
          cible &&
          (cible.tagName === 'INPUT' ||
            cible.tagName === 'TEXTAREA' ||
            cible.tagName === 'SELECT' ||
            cible.isContentEditable)
        ) {
          tampon = '';
          return;
        }
      }

      const maintenant = Date.now();
      if (maintenant - dernierTemps > delaiMaxEntreTouchesMs) {
        tampon = '';
      }
      dernierTemps = maintenant;

      if (e.key === 'Enter') {
        const propre = normaliserCodeScanne(tampon);
        if (propre.length >= longueurMin) {
          e.preventDefault();
          tampon = '';
          onScanRef.current(propre);
        } else {
          tampon = '';
        }
        return;
      }

      if (e.key.length === 1) {
        tampon += e.key;
      }
    };

    window.addEventListener('keydown', gererTouche);
    return () => window.removeEventListener('keydown', gererTouche);
  }, [actif, delaiMaxEntreTouchesMs, longueurMin, ignorerSiChampActif]);
}
