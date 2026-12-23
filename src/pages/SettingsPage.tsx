import { useState, useEffect } from 'react';
import { CheckCircle2, Save } from 'lucide-react';
import { ResearchFieldSelect } from '../components/ResearchFieldSelect';
import type { UserSettings } from '../types';

interface SettingsPageProps {
  settings: UserSettings;
  geminiConfigured: boolean;
  onSave: (patch: Partial<UserSettings>) => Promise<void>;
}

export function SettingsPage({ settings, geminiConfigured, onSave }: SettingsPageProps) {
  const [form, setForm] = useState<UserSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(form);
      setSaved(true);
      setTimeout(() => setSaved(false), 2400);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#344256]">
          Research Settings
        </h1>
        <p className="text-sm text-[#627084] mt-1">
          Personalize your profile and choose how your AI research team explains findings.
        </p>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="synora-card p-6 sm:p-8 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-[#344256] mb-1.5">Your Name</label>
            <input
              type="text"
              value={form.researcherName}
              onChange={(e) => setForm({ ...form, researcherName: e.target.value })}
              className="w-full rounded-xl border border-[#E8EDF5] bg-[#F8FAFF] px-3.5 py-2.5 text-sm text-[#344256] focus:outline-none focus:border-[#648DE5] focus:bg-white"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#344256] mb-1.5">Role</label>
            <input
              type="text"
              value={form.researcherRole}
              onChange={(e) => setForm({ ...form, researcherRole: e.target.value })}
              className="w-full rounded-xl border border-[#E8EDF5] bg-[#F8FAFF] px-3.5 py-2.5 text-sm text-[#344256] focus:outline-none focus:border-[#648DE5] focus:bg-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-[#344256] mb-1.5">University / Organization</label>
            <input
              type="text"
              value={form.institution}
              onChange={(e) => setForm({ ...form, institution: e.target.value })}
              className="w-full rounded-xl border border-[#E8EDF5] bg-[#F8FAFF] px-3.5 py-2.5 text-sm text-[#344256] focus:outline-none focus:border-[#648DE5] focus:bg-white"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#344256] mb-1.5">Default Research Field</label>
            <ResearchFieldSelect
              value={form.defaultField}
              onChange={(val) => setForm({ ...form, defaultField: val })}
              placeholder="Search all fields or type your own..."
            />
          </div>
        </div>

        <div className="pt-4 border-t border-[#EEF2F8] space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#344256] mb-2">
              Explanation Style
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {[
                { key: 'simple' as const, title: 'Simple English', desc: 'Best for first-time students' },
                { key: 'standard' as const, title: 'Balanced', desc: 'Friendly academic tone' },
                { key: 'advanced' as const, title: 'Academic', desc: 'Formal journal style' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setForm({ ...form, preferredLanguageLevel: opt.key })}
                  className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                    form.preferredLanguageLevel === opt.key
                      ? 'bg-[#E8F0FF] border-[#648DE5] text-[#344256]'
                      : 'bg-[#F8FAFF] border-[#E8EDF5] text-[#627084] hover:border-[#CFDDF8]'
                  }`}
                >
                  <p className="text-xs font-semibold text-[#344256]">{opt.title}</p>
                  <p className="text-[11px] text-[#627084] mt-0.5">{opt.desc}</p>
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-start gap-3 p-4 rounded-xl bg-[#F8FAFF] border border-[#EEF2F8] cursor-pointer">
            <input
              type="checkbox"
              checked={form.autoCriticRevision}
              onChange={(e) => setForm({ ...form, autoCriticRevision: e.target.checked })}
              className="mt-1 accent-[#648DE5]"
            />
            <div>
              <p className="text-sm font-medium text-[#344256]">
                Allow Critic Agent to run a revision pass automatically
              </p>
              <p className="text-xs text-[#627084] mt-0.5">
                When enabled, the Critic Agent can ask the Experiment Agent to double-check a simpler statistical model before writing your final report.
              </p>
            </div>
          </label>
        </div>

        <div className="pt-4 border-t border-[#EEF2F8] flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-[#627084]">
            Workspace storage: <strong className="text-[#344256]">SQLite</strong> · Literature APIs:{' '}
            <strong className="text-[#344256]">OpenAlex &amp; CrossRef</strong> · AI Agents:{' '}
            <strong className={geminiConfigured ? 'text-[#27766A]' : 'text-[#9A5420]'}>
              {geminiConfigured ? 'Connected' : 'Configure key in Secrets'}
            </strong>
          </div>
          <div className="flex items-center gap-3">
            {saved && (
              <span className="text-xs font-semibold text-[#27766A] inline-flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4" />
                Saved
              </span>
            )}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#648DE5] hover:bg-[#4F78D3] text-white px-5 py-2.5 text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
