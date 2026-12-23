import { motion } from 'framer-motion';
import { ArrowRight, Users, BookOpen, FileText } from 'lucide-react';
import { SynoraLogo } from '../components/SynoraLogo';
import { AmbientBackdrop } from '../components/AmbientBackdrop';

interface WelcomePageProps {
  onEnter: () => void;
  onStartNew: () => void;
}

const HERO_IMG = '/src/assets/images/synora_hero_lab_1797844897438.jpg';

export function WelcomePage({ onEnter, onStartNew }: WelcomePageProps) {
  return (
    <div className="min-h-screen relative flex items-center justify-center px-4 py-6 sm:px-8 sm:py-8 lg:px-12 overflow-x-hidden text-[#344256]">
      <AmbientBackdrop />

      <motion.main
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-[1380px] rounded-[32px] p-6 sm:p-10 lg:p-12 xl:p-14 border border-[#D8CEFA]/85 backdrop-blur-xl"
        style={{
          background:
            'linear-gradient(135deg, rgba(244, 238, 255, 0.88) 0%, rgba(232, 242, 255, 0.86) 52%, rgba(233, 250, 244, 0.85) 82%, rgba(255, 241, 229, 0.84) 100%)',
          boxShadow:
            '0 24px 60px -20px rgba(108, 92, 198, 0.24), 0 4px 16px rgba(100, 141, 229, 0.09), inset 0 1px 0 rgba(255, 255, 255, 0.78)',
        }}
      >
        {/* Wide horizontal hero split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left: Greeting, headline, copy, actions */}
          <div className="lg:col-span-7 text-center lg:text-left">
            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.1 }}
              className="text-sm sm:text-base font-medium italic tracking-wide text-[#6A5DC0]"
            >
              Hello, nice to meet you!
            </motion.p>

            <motion.h1
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.16 }}
              className="mt-2 font-display text-4xl sm:text-5xl xl:text-6xl font-bold text-[#344256] leading-[1.1] [text-wrap:balance]"
            >
              Hello, Welcome to{' '}
              <span className="synora-brand-text whitespace-nowrap pr-1.5">SYNORA</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.22 }}
              className="mt-3 text-sm sm:text-base font-medium italic text-[#5B77C7]"
            >
              Research Smarter. Discover Better.
            </motion.p>

            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.28 }}
              className="mt-5 text-[15px] sm:text-base leading-relaxed text-[#4F5E74] max-w-2xl mx-auto lg:mx-0"
            >
              Your friendly team of seven AI research agents is ready to help you find real
              scientific papers, understand your data, run statistical tests, and create complete
              reports.
            </motion.p>

            {/* Actions */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.34 }}
              className="mt-8 flex flex-col sm:flex-row items-center lg:justify-start justify-center gap-3.5"
            >
              <button
                type="button"
                onClick={onEnter}
                className="synora-glow-opt w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#648DE5] via-[#7B74E0] to-[#48AFA0] hover:opacity-95 text-white px-8 py-3.5 text-sm font-semibold shadow-[0_10px_26px_-8px_rgba(100,141,229,0.5)] cursor-pointer whitespace-nowrap shrink-0"
              >
                Enter SYNORA
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onStartNew}
                className="synora-glow-opt w-full sm:w-auto inline-flex items-center justify-center rounded-2xl bg-[#FFFFFF]/65 hover:bg-[#FFFFFF]/92 border border-[#D4C8FA] text-[#344256] px-7 py-3.5 text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0"
              >
                Start New Research
              </button>
            </motion.div>
          </div>

          {/* Right: Pastel studio visual + floating orbital SYNORA logo */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.55, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-5 relative rounded-[28px] overflow-hidden border border-[#DDD4FB]/80 min-h-[260px] sm:min-h-[300px] lg:min-h-[320px] flex items-center justify-center bg-gradient-to-br from-[#EDE8FF] via-[#E5F0FF] to-[#FFEFE3]"
            style={{
              boxShadow: '0 16px 38px -18px rgba(124, 95, 212, 0.28)',
            }}
          >
            <img
              src={HERO_IMG}
              alt="Bright pastel scientific research workspace"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-55 mix-blend-multiply"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-tr from-[#EEE9FF]/55 via-transparent to-[#E8F0FF]/55 pointer-events-none" />
            <div className="relative z-10 p-5 rounded-[30px] bg-[#FFFFFF]/70 backdrop-blur-md border border-[#FFFFFF]/80 shadow-[0_14px_34px_-12px_rgba(100,141,229,0.3)]">
              <SynoraLogo size={116} animated />
            </div>
          </motion.div>
        </div>

        {/* Wide horizontal 3-column feature strip */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.4 }}
          className="mt-10 pt-8 border-t border-[#D8CEFA]/75 grid grid-cols-1 md:grid-cols-3 gap-4"
        >
          {[
            { icon: Users, label: '7 AI Agents', sub: 'Collaborate step-by-step in real time', bg: '#E6DFFF', fg: '#5B4A9E' },
            { icon: BookOpen, label: 'Real Papers', sub: 'Verified literature from OpenAlex & CrossRef', bg: '#DCEBFF', fg: '#3A5BA0' },
            { icon: FileText, label: 'Full Reports', sub: '14-section studies with PDF & DOCX export', bg: '#D6F3E8', fg: '#27766A' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="synora-stat-card rounded-2xl px-5 py-4 bg-[#FFFFFF]/55 border border-[#DDD4FB]/70 flex items-center gap-4 text-left"
              >
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: item.bg, color: item.fg }}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#344256]">{item.label}</p>
                  <p className="text-xs text-[#6A788E] mt-0.5">{item.sub}</p>
                </div>
              </div>
            );
          })}
        </motion.div>
      </motion.main>
    </div>
  );
}

