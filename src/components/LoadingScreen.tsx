import { useEffect, useState } from 'react';
import { SynoraLogo } from './SynoraLogo';

const MESSAGES = [
  'Preparing your research workspace...',
  'Connecting your AI research team...',
  'Getting your data ready...',
  'Almost ready!',
];

interface LoadingScreenProps {
  visible: boolean;
}

export function LoadingScreen({ visible }: LoadingScreenProps) {
  const [msgIndex, setMsgIndex] = useState(0);
  const [progress, setProgress] = useState(25);
  const [mounted, setMounted] = useState(visible);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      const msgTimer = setInterval(() => {
        setMsgIndex((prev) => (prev < MESSAGES.length - 1 ? prev + 1 : prev));
      }, 200);
      const progTimer = setInterval(() => {
        setProgress((prev) => (prev < 100 ? Math.min(100, prev + 25) : 100));
      }, 160);
      return () => {
        clearInterval(msgTimer);
        clearInterval(progTimer);
      };
    }
    const unmountTimer = setTimeout(() => setMounted(false), 380);
    return () => clearTimeout(unmountTimer);
  }, [visible]);

  if (!mounted) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#EEEAFF]/70 backdrop-blur-md px-6 transition-opacity duration-300 ${
        visible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-col items-center text-center max-w-sm w-full">
        <div className="mb-6">
          <SynoraLogo size={88} animated />
        </div>
        <h1 className="synora-brand-text text-4xl pr-1">
          SYNORA
        </h1>
        <p className="mt-1.5 text-sm font-medium italic text-[#627084]">
          Research Smarter. Discover Better.
        </p>

        {/* Smooth loading progress line */}
        <div className="mt-8 w-64 h-1.5 rounded-full bg-[#E8EDF5] overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-200 ease-out"
            style={{
              width: `${progress}%`,
              background: 'linear-gradient(90deg, #648DE5 0%, #9B89E0 55%, #48AFA0 100%)',
            }}
          />
        </div>

        <p className="mt-4 h-5 text-xs font-medium text-[#627084]">
          {MESSAGES[msgIndex]}
        </p>
      </div>
    </div>
  );
}
