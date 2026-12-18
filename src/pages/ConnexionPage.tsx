import { useState } from 'react';
import { Loader2, ShieldCheck } from 'lucide-react';
import { ParametresBoutique } from '../types';

interface ConnexionPageProps {
  parametres: ParametresBoutique;
  onConnexionGoogle: () => Promise<void>;
}

/**
 * Illustration vectorielle du chariot bleu néon avec sac orange sur socle.
 */
function ChariotNeon3D({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 260 250"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="pedestalGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.85" />
          <stop offset="55%" stopColor="#2563EB" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#041538" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="bagOrange" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFB020" />
          <stop offset="55%" stopColor="#FF7A00" />
          <stop offset="100%" stopColor="#EA580C" />
        </linearGradient>
        <linearGradient id="cartBlue" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#93E5FF" />
          <stop offset="45%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
        <filter id="neonGlow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <ellipse cx="130" cy="206" rx="108" ry="30" fill="url(#pedestalGlow)" />
      <ellipse cx="130" cy="198" rx="84" ry="20" fill="#07225A" stroke="#38BDF8" strokeWidth="2.5" />
      <ellipse cx="130" cy="192" rx="84" ry="18" fill="#0B3280" stroke="#7DD3FC" strokeWidth="2" />
      <ellipse cx="130" cy="190" rx="68" ry="12" fill="#072154" stroke="#38BDF8" strokeOpacity="0.7" strokeWidth="1.5" />

      <g filter="url(#neonGlow)">
        <path d="M116 74 C116 55, 146 55, 146 74" stroke="#FDE047" strokeWidth="4.5" strokeLinecap="round" />
        <polygon points="103,75 162,75 156,144 98,144" fill="url(#bagOrange)" />
        <polygon points="162,75 174,84 166,144 156,144" fill="#C2410C" opacity="0.9" />
        <path d="M123 76 C123 60, 150 60, 150 76" stroke="#FDBA74" strokeWidth="3.5" strokeLinecap="round" />
      </g>

      <g filter="url(#neonGlow)">
        <path d="M42 82 L68 82 L88 152 L176 152" stroke="url(#cartBlue)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M36 82 L54 82" stroke="#E0F2FE" strokeWidth="7" strokeLinecap="round" />
        <path d="M74 96 L192 96 L176 152 L88 152 Z" fill="#1E40AF" fillOpacity="0.35" stroke="url(#cartBlue)" strokeWidth="5" strokeLinejoin="round" />
        <line x1="80" y1="115" x2="186" y2="115" stroke="#7DD3FC" strokeWidth="3" strokeOpacity="0.85" />
        <line x1="84" y1="133" x2="181" y2="133" stroke="#7DD3FC" strokeWidth="3" strokeOpacity="0.85" />
        <line x1="102" y1="96" x2="108" y2="152" stroke="#7DD3FC" strokeWidth="3" strokeOpacity="0.85" />
        <line x1="130" y1="96" x2="132" y2="152" stroke="#7DD3FC" strokeWidth="3" strokeOpacity="0.85" />
        <line x1="158" y1="96" x2="155" y2="152" stroke="#7DD3FC" strokeWidth="3" strokeOpacity="0.85" />
        <path d="M88 152 L78 171 L172 171" stroke="url(#cartBlue)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="96" cy="183" r="10" fill="#07225A" stroke="#7DD3FC" strokeWidth="4" />
        <circle cx="96" cy="183" r="3.5" fill="#E0F2FE" />
        <circle cx="160" cy="183" r="10" fill="#07225A" stroke="#7DD3FC" strokeWidth="4" />
        <circle cx="160" cy="183" r="3.5" fill="#E0F2FE" />
      </g>
    </svg>
  );
}

function LogoGoogle() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export default function ConnexionPage({
  parametres,
  onConnexionGoogle,
}: ConnexionPageProps) {
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState('');

  const lancerConnexion = async () => {
    setErreur('');
    setChargement(true);
    try {
      await onConnexionGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('popup-closed-by-user') || msg.includes('cancelled-popup-request')) {
        setErreur('Connexion annulée. Cliquez de nouveau pour vous authentifier.');
      } else if (msg.includes('popup-blocked')) {
        setErreur('La fenêtre Google a été bloquée par votre navigateur. Autorisez les pop-ups.');
      } else {
        setErreur('Impossible de finaliser la connexion Google. Vérifiez votre connexion internet.');
      }
    } finally {
      setChargement(false);
    }
  };

  const nomBoutique = parametres.nomBoutique || 'FLASH-SHOP';
  const indexTiret = nomBoutique.indexOf('-');
  const titreDebut = indexTiret > 0 ? nomBoutique.slice(0, indexTiret) : nomBoutique;
  const titreFin = indexTiret > 0 ? nomBoutique.slice(indexTiret) : '';

  return (
    <div className="pt-safe pb-safe relative flex min-h-[100dvh] items-center justify-center overflow-x-clip overflow-y-auto bg-[#020E2E] p-4 sm:p-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, #0B3A9E 0%, #051D5C 48%, #020B26 100%)',
        }}
      >
        <svg
          viewBox="0 0 600 420"
          className="absolute -left-20 -top-16 h-[300px] w-[420px] sm:h-[420px] sm:w-[580px]"
          fill="none"
        >
          <defs>
            <linearGradient id="topBlueWave" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#021038" stopOpacity="0.1" />
            </linearGradient>
            <linearGradient id="topOrangeWave" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFB020" />
              <stop offset="100%" stopColor="#EA580C" />
            </linearGradient>
          </defs>
          <path d="M0 0 H460 C380 120 230 220 0 265 Z" fill="url(#topBlueWave)" />
          <path d="M0 0 H220 C175 78 96 142 0 170 Z" fill="url(#topOrangeWave)" />
          <path d="M0 245 C195 205 335 110 425 0" stroke="#38BDF8" strokeOpacity="0.45" strokeWidth="2.5" />
        </svg>

        <svg
          viewBox="0 0 600 420"
          className="absolute -bottom-16 -right-20 h-[280px] w-[400px] sm:h-[420px] sm:w-[580px]"
          fill="none"
        >
          <defs>
            <linearGradient id="botBlueWave" x1="1" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#1E40AF" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#031342" stopOpacity="0.05" />
            </linearGradient>
            <linearGradient id="botOrangeWave" x1="1" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#FF9E1B" />
              <stop offset="100%" stopColor="#EA580C" />
            </linearGradient>
          </defs>
          <path d="M600 420 H140 C225 275 375 180 600 135 Z" fill="url(#botBlueWave)" />
          <path d="M600 420 H340 C405 315 485 245 600 220 Z" fill="url(#botOrangeWave)" />
          <path d="M175 420 C265 290 405 190 600 148" stroke="#38BDF8" strokeOpacity="0.4" strokeWidth="2.5" />
        </svg>
      </div>

      <div className="relative z-10 w-full max-w-[740px] rounded-[28px] border border-cyan-300/60 bg-gradient-to-br from-[#07266B]/80 via-[#051B52]/85 to-[#03123A]/90 px-6 py-8 shadow-[0_0_45px_rgba(34,211,238,0.28),inset_0_0_28px_rgba(59,130,246,0.25)] backdrop-blur-xl sm:px-10 sm:py-9">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-cyan-200/90 to-transparent"
        />

        <div className="mb-7 text-center">
          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            <span>{titreDebut}</span>
            {titreFin && <span className="text-[#FF951C]">{titreFin}</span>}
          </h1>
          <div className="mx-auto mt-1.5 flex max-w-md items-center gap-3">
            <span className="h-px flex-1 bg-gradient-to-r from-transparent to-blue-200/60" />
            <p className="text-xs font-medium tracking-wide text-blue-100/95 sm:text-sm">
              {parametres.sousTitre}
            </p>
            <span className="h-px flex-1 bg-gradient-to-l from-transparent to-blue-200/60" />
          </div>
        </div>

        <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-[215px_1fr] md:gap-8">
          <div className="hidden items-center justify-center md:flex">
            <ChariotNeon3D className="h-52 w-52 drop-shadow-[0_10px_25px_rgba(37,99,235,0.45)]" />
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <h2 className="text-lg font-bold text-white">Connexion sécurisée</h2>
              <p className="text-xs leading-relaxed text-blue-100/85 sm:text-sm">
                Synchronisation temps réel du stock, des ventes, des numéros IMEI, des sessions de
                caisse et du journal d&apos;audit sur tous vos appareils.
              </p>
            </div>

            {erreur && (
              <div
                role="alert"
                className="rounded-xl border border-red-300/40 bg-red-500/85 px-3.5 py-2.5 text-xs font-semibold text-white"
              >
                {erreur}
              </div>
            )}

            <button
              type="button"
              onClick={lancerConnexion}
              disabled={chargement}
              className="inline-flex h-12 w-full items-center justify-center gap-3 rounded-xl bg-white px-4 text-sm font-bold text-slate-900 shadow-lg transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-75"
            >
              {chargement ? (
                <Loader2 className="h-5 w-5 animate-spin text-[#0A3072]" />
              ) : (
                <LogoGoogle />
              )}
              <span>{chargement ? 'Connexion en cours…' : 'Continuer avec Google'}</span>
            </button>

            <div className="flex items-start gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-[11px] leading-relaxed text-blue-100/90">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
              <span>
                Les nouveaux comptes employés doivent être approuvés par l&apos;administrateur
                avant d&apos;accéder à la caisse ou aux stocks.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
