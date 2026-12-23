import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Plus, Search, X } from 'lucide-react';

export interface ResearchFieldGroup {
  category: string;
  fields: string[];
}

export const RESEARCH_FIELD_GROUPS: ResearchFieldGroup[] = [
  {
    category: 'Computer Science, AI & Data',
    fields: [
      'Computer Science & AI',
      'Artificial Intelligence & Machine Learning',
      'Data Science & Analytics',
      'Deep Learning & Neural Networks',
      'Natural Language Processing',
      'Computer Vision',
      'Cybersecurity & Cryptography',
      'Software Engineering',
      'Cloud Computing & Distributed Systems',
      'Human-Computer Interaction',
      'Robotics & Autonomous Systems',
      'Internet of Things (IoT)',
      'Quantum Computing',
      'Bioinformatics & Computational Biology',
    ],
  },
  {
    category: 'Life Sciences & Biology',
    fields: [
      'Biology & Life Sciences',
      'Molecular Biology',
      'Genetics & Genomics',
      'Microbiology & Virology',
      'Biotechnology',
      'Biochemistry',
      'Botany & Plant Sciences',
      'Zoology & Animal Science',
      'Ecology & Conservation Biology',
      'Marine Biology',
      'Neuroscience',
      'Cell & Developmental Biology',
      'Evolutionary Biology',
      'Immunology',
    ],
  },
  {
    category: 'Health, Medicine & Clinical',
    fields: [
      'Health & Medicine',
      'Clinical Medicine',
      'Public Health & Epidemiology',
      'Pharmacology & Toxicology',
      'Pharmacy & Drug Discovery',
      'Biomedical Engineering',
      'Nursing & Healthcare',
      'Nutrition & Dietetics',
      'Mental Health & Psychiatry',
      'Dentistry & Oral Health',
      'Oncology & Cancer Research',
      'Cardiology',
      'Sports Science & Kinesiology',
    ],
  },
  {
    category: 'Physical Sciences & Mathematics',
    fields: [
      'Physics',
      'Astrophysics & Astronomy',
      'Quantum Physics',
      'Condensed Matter Physics',
      'Optics & Photonics',
      'Chemistry',
      'Organic Chemistry',
      'Analytical Chemistry',
      'Materials Science & Nanotechnology',
      'Mathematics',
      'Applied Mathematics',
      'Statistics & Probability',
      'Operations Research',
    ],
  },
  {
    category: 'Engineering & Technology',
    fields: [
      'Electrical & Electronics Engineering',
      'Mechanical Engineering',
      'Civil & Structural Engineering',
      'Chemical Engineering',
      'Aerospace Engineering',
      'Environmental Engineering',
      'Renewable Energy & Power Systems',
      'Industrial & Manufacturing Engineering',
      'Telecommunications Engineering',
      'Transportation Engineering',
    ],
  },
  {
    category: 'Earth, Environment & Agriculture',
    fields: [
      'Environmental Science',
      'Climate Science & Meteorology',
      'Geology & Earth Sciences',
      'Hydrology & Water Resources',
      'Oceanography',
      'Remote Sensing & GIS',
      'Sustainability & Green Technology',
      'Agriculture & Agronomy',
      'Food Science & Technology',
      'Forestry & Soil Science',
    ],
  },
  {
    category: 'Social, Behavioral & Education',
    fields: [
      'Psychology & Behavior',
      'Cognitive Science',
      'Education & Learning',
      'Educational Technology',
      'Sociology',
      'Anthropology',
      'Political Science & International Relations',
      'Public Policy & Governance',
      'Communication & Media Studies',
      'Linguistics',
      'Criminology & Justice Studies',
    ],
  },
  {
    category: 'Business, Economics & Law',
    fields: [
      'Economics & Finance',
      'Economics & Social Science',
      'Finance & Banking',
      'Business Administration & Management',
      'Marketing & Consumer Behavior',
      'Entrepreneurship & Innovation',
      'Supply Chain & Logistics',
      'Accounting & Auditing',
      'Law & Legal Studies',
      'Ethics & Technology Policy',
    ],
  },
  {
    category: 'Humanities, Arts & Interdisciplinary',
    fields: [
      'History',
      'Philosophy',
      'Literature & Cultural Studies',
      'Architecture & Urban Planning',
      'Design & Digital Arts',
      'Music & Performing Arts',
      'Library & Information Science',
      'Digital Humanities',
      'Interdisciplinary Studies',
      'General Science',
    ],
  },
];

export const ALL_RESEARCH_FIELDS: string[] = Array.from(
  new Set(RESEARCH_FIELD_GROUPS.flatMap((g) => g.fields))
);

interface ResearchFieldSelectProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  id?: string;
  compact?: boolean;
}

export function ResearchFieldSelect({
  value,
  onChange,
  placeholder = 'Search or type any research field...',
  id,
  compact = false,
}: ResearchFieldSelectProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightIndex, setHighlightIndex] = useState(0);

  // Close when clicking outside
  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const trimmedQuery = query.trim();

  const filteredGroups = useMemo(() => {
    const q = trimmedQuery.toLowerCase();
    if (!q) return RESEARCH_FIELD_GROUPS;
    return RESEARCH_FIELD_GROUPS.map((group) => {
      const catMatches = group.category.toLowerCase().includes(q);
      const matches = catMatches
        ? group.fields
        : group.fields.filter((f) => f.toLowerCase().includes(q));
      return { category: group.category, fields: matches };
    }).filter((g) => g.fields.length > 0);
  }, [trimmedQuery]);

  const flatMatches = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const g of filteredGroups) {
      for (const f of g.fields) {
        if (!seen.has(f)) {
          seen.add(f);
          list.push(f);
        }
      }
    }
    return list;
  }, [filteredGroups]);

  const exactMatchExists = useMemo(
    () =>
      trimmedQuery.length > 0 &&
      ALL_RESEARCH_FIELDS.some((f) => f.toLowerCase() === trimmedQuery.toLowerCase()),
    [trimmedQuery]
  );

  const showCustomOption = trimmedQuery.length > 0 && !exactMatchExists;

  const selectableItems = useMemo(() => {
    const items: { label: string; isCustom: boolean }[] = [];
    if (showCustomOption) {
      items.push({ label: trimmedQuery, isCustom: true });
    }
    for (const f of flatMatches) {
      items.push({ label: f, isCustom: false });
    }
    return items;
  }, [showCustomOption, trimmedQuery, flatMatches]);

  useEffect(() => {
    setHighlightIndex(0);
  }, [trimmedQuery, open]);

  const selectField = (field: string) => {
    const cleaned = field.trim();
    if (!cleaned) return;
    onChange(cleaned);
    setOpen(false);
    setQuery('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      setOpen(true);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIndex((i) => Math.min(selectableItems.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIndex((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = selectableItems[highlightIndex];
      if (target) {
        selectField(target.label);
      } else if (trimmedQuery) {
        selectField(trimmedQuery);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
      setQuery('');
      inputRef.current?.blur();
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <Search className="w-4 h-4 text-[#7B8798] absolute left-3.5 pointer-events-none" />
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          value={open ? query : value}
          placeholder={open ? (value || placeholder) : placeholder}
          onFocus={() => {
            setOpen(true);
            setQuery('');
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!open) setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          className={`w-full rounded-xl border border-[#E8EDF5] bg-[#F8FAFF] pl-10 pr-14 ${
            compact ? 'py-2 text-xs' : 'py-2.5 text-sm'
          } text-[#344256] placeholder:text-[#8E9AAE] focus:outline-none focus:border-[#648DE5] focus:bg-white transition-colors`}
        />
        <div className="absolute right-2 flex items-center gap-0.5">
          {(open ? query : value) && (
            <button
              type="button"
              onClick={() => {
                if (open && query) {
                  setQuery('');
                } else {
                  onChange('');
                  setQuery('');
                  setOpen(true);
                }
                inputRef.current?.focus();
              }}
              className="p-1 rounded-md text-[#7B8798] hover:text-[#344256] hover:bg-[#EEF2F8] cursor-pointer"
              aria-label="Clear research field"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setOpen((v) => !v);
              if (!open) inputRef.current?.focus();
            }}
            className="p-1 rounded-md text-[#7B8798] hover:text-[#344256] hover:bg-[#EEF2F8] cursor-pointer"
            aria-label="Toggle research fields list"
          >
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </div>

      {open && (
        <div
          role="listbox"
          className="absolute z-40 mt-1.5 w-full max-h-72 overflow-y-auto rounded-2xl border border-[#DCD3FB] bg-white/98 backdrop-blur-xl shadow-xl p-1.5 space-y-1"
        >
          {showCustomOption && (
            <button
              type="button"
              role="option"
              aria-selected={highlightIndex === 0}
              onMouseDown={(e) => {
                e.preventDefault();
                selectField(trimmedQuery);
              }}
              className={`w-full flex items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer ${
                highlightIndex === 0
                  ? 'bg-[#E8F0FF] text-[#3A5BA0]'
                  : 'bg-[#F5F2FF] text-[#5B4A9E] hover:bg-[#EAE3FF]'
              }`}
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Use custom field: &ldquo;{trimmedQuery}&rdquo;</span>
            </button>
          )}

          {filteredGroups.map((group) => (
            <div key={group.category} className="pt-1 first:pt-0">
              <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#7B8798]">
                {group.category}
              </p>
              {group.fields.map((f) => {
                const isSelected = value === f;
                const flatIdx = (showCustomOption ? 1 : 0) + flatMatches.indexOf(f);
                const isHighlighted = open && flatIdx === highlightIndex;
                return (
                  <button
                    key={`${group.category}-${f}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      selectField(f);
                    }}
                    className={`w-full flex items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#E8F0FF] text-[#3A5BA0] font-semibold'
                        : isHighlighted
                        ? 'bg-[#F4F7FF] text-[#344256]'
                        : 'text-[#344256] hover:bg-[#F8FAFF]'
                    }`}
                  >
                    <span className="truncate">{f}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 shrink-0 text-[#648DE5]" />}
                  </button>
                );
              })}
            </div>
          ))}

          {filteredGroups.length === 0 && !showCustomOption && (
            <p className="px-3 py-4 text-center text-xs text-[#7B8798]">
              Start typing to search all fields or add your own custom field.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
