import type {
  HypothesisTestResult,
  IeeePaper,
  IeeePaperSections,
  ProjectDetailResponse,
  ResearchReportSections,
  StatsAnalysisResult,
} from '../types';

export const REPORT_SECTION_META: { key: keyof ResearchReportSections; label: string }[] = [
  { key: 'title', label: '1. Research Title' },
  { key: 'abstract', label: '2. Abstract' },
  { key: 'introduction', label: '3. Introduction' },
  { key: 'literatureReview', label: '4. Literature Review' },
  { key: 'objectives', label: '5. Research Objectives' },
  { key: 'hypothesis', label: '6. Hypothesis' },
  { key: 'methodology', label: '7. Research Methodology' },
  { key: 'datasetDescription', label: '8. Dataset Description' },
  { key: 'statisticalAnalysis', label: '9. Statistical Analysis' },
  { key: 'experimentalResults', label: '10. Experimental Results' },
  { key: 'discussion', label: '11. Discussion' },
  { key: 'limitations', label: '12. Limitations' },
  { key: 'conclusion', label: '13. Conclusion' },
  { key: 'references', label: '14. References' },
];

export const IEEE_SECTION_META: { key: keyof IeeePaperSections; label: string }[] = [
  { key: 'abstract', label: 'Abstract' },
  { key: 'keywords', label: 'Index Terms / Keywords' },
  { key: 'introduction', label: 'I. INTRODUCTION' },
  { key: 'problemStatement', label: 'II. PROBLEM STATEMENT' },
  { key: 'literatureReview', label: 'III. LITERATURE REVIEW' },
  { key: 'researchObjectives', label: 'IV. RESEARCH OBJECTIVES' },
  { key: 'researchMethodology', label: 'V. RESEARCH METHODOLOGY' },
  { key: 'experimentalSetup', label: 'VI. EXPERIMENTAL SETUP' },
  { key: 'resultsAndDiscussion', label: 'VII. RESULTS AND DISCUSSION' },
  { key: 'conclusion', label: 'VIII. CONCLUSION' },
  { key: 'futureScope', label: 'IX. FUTURE SCOPE' },
  { key: 'references', label: 'REFERENCES' },
];

function safeFilename(title: string, ext: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return `${base || 'synora_research_report'}.${ext}`;
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadTextFile(filename: string, content: string, mime = 'text/markdown;charset=utf-8') {
  triggerBlobDownload(new Blob([content], { type: mime }), filename);
}

export async function downloadReportAsPdf(title: string, sections: ResearchReportSections) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 52;
  const maxWidth = pageWidth - margin * 2;
  let y = margin;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
  };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(100, 141, 229);
  doc.text('SYNORA  |  Research Smarter. Discover Better.', margin, y);
  y += 22;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(52, 66, 86);
  const titleLines = doc.splitTextToSize(sections.title || title, maxWidth);
  doc.text(titleLines, margin, y);
  y += titleLines.length * 24 + 10;

  doc.setDrawColor(232, 237, 245);
  doc.setLineWidth(1);
  doc.line(margin, y, pageWidth - margin, y);
  y += 22;

  for (const meta of REPORT_SECTION_META) {
    if (meta.key === 'title') continue;
    const body = (sections[meta.key] || '').trim();
    if (!body) continue;

    ensureSpace(48);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(52, 66, 86);
    doc.text(meta.label, margin, y);
    y += 18;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(72, 85, 106);

    const paragraphs = body.split(/\n+/);
    for (const p of paragraphs) {
      const lines = doc.splitTextToSize(p, maxWidth);
      for (const line of lines) {
        ensureSpace(16);
        doc.text(line, margin, y);
        y += 14.5;
      }
      y += 6;
    }
    y += 8;
  }

  doc.save(safeFilename(title, 'pdf'));
}

export async function downloadReportAsDocx(title: string, sections: ResearchReportSections) {
  const { Document, HeadingLevel, Packer, Paragraph, TextRun } = await import('docx');
  const children = [
    new Paragraph({
      children: [
        new TextRun({
          text: 'SYNORA — Research Smarter. Discover Better.',
          size: 18,
          color: '648DE5',
          bold: true,
        }),
      ],
      spacing: { after: 120 },
    }),
    new Paragraph({
      text: sections.title || title,
      heading: HeadingLevel.TITLE,
      spacing: { after: 280 },
    }),
  ];

  for (const meta of REPORT_SECTION_META) {
    if (meta.key === 'title') continue;
    const body = (sections[meta.key] || '').trim();
    if (!body) continue;

    children.push(
      new Paragraph({
        text: meta.label,
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 260, after: 100 },
      })
    );

    for (const line of body.split(/\n+/)) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: line, size: 22, color: '344256' })],
          spacing: { after: 120 },
        })
      );
    }
  }

  const doc = new Document({
    sections: [{ children }],
  });

  const blob = await Packer.toBlob(doc);
  triggerBlobDownload(blob, safeFilename(title, 'docx'));
}

export async function downloadIeeePaperAsPdf(paper: IeeePaper) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 48;
  const maxWidth = pageWidth - margin * 2;
  let y = margin;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
  };

  // Centered IEEE Title Block
  doc.setFont('times', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(25, 32, 44);
  const titleLines = doc.splitTextToSize(paper.sections.title || paper.title, maxWidth);
  doc.text(titleLines, pageWidth / 2, y, { align: 'center' });
  y += titleLines.length * 22 + 8;

  if (paper.authorsLine) {
    doc.setFont('times', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(55, 65, 81);
    doc.text(paper.authorsLine, pageWidth / 2, y, { align: 'center' });
    y += 15;
  }
  if (paper.affiliation) {
    doc.setFont('times', 'italic');
    doc.setFontSize(10);
    doc.setTextColor(75, 85, 99);
    doc.text(paper.affiliation, pageWidth / 2, y, { align: 'center' });
    y += 18;
  }

  doc.setDrawColor(180, 190, 205);
  doc.setLineWidth(0.8);
  doc.line(margin, y, pageWidth - margin, y);
  y += 18;

  // Abstract & Keywords
  if (paper.sections.abstract?.trim()) {
    ensureSpace(44);
    doc.setFont('times', 'bolditalic');
    doc.setFontSize(9.5);
    doc.setTextColor(25, 32, 44);
    const absText = `Abstract—${paper.sections.abstract.trim()}`;
    const lines = doc.splitTextToSize(absText, maxWidth);
    for (const line of lines) {
      ensureSpace(13);
      doc.text(line, margin, y);
      y += 12.5;
    }
    y += 8;
  }

  if (paper.sections.keywords?.trim()) {
    ensureSpace(26);
    doc.setFont('times', 'bolditalic');
    doc.setFontSize(9.5);
    const kwText = `Index Terms—${paper.sections.keywords.trim()}`;
    const lines = doc.splitTextToSize(kwText, maxWidth);
    for (const line of lines) {
      ensureSpace(13);
      doc.text(line, margin, y);
      y += 12.5;
    }
    y += 14;
  }

  // Body Sections
  for (const meta of IEEE_SECTION_META) {
    if (meta.key === 'abstract' || meta.key === 'keywords') continue;
    const body = (paper.sections[meta.key] || '').trim();
    if (!body) continue;

    ensureSpace(40);
    doc.setFont('times', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(25, 32, 44);
    if (meta.key === 'references') {
      doc.text(meta.label, pageWidth / 2, y, { align: 'center' });
    } else {
      doc.text(meta.label, margin, y);
    }
    y += 15;

    doc.setFont('times', 'normal');
    doc.setFontSize(meta.key === 'references' ? 9 : 10);
    doc.setTextColor(40, 48, 60);

    for (const p of body.split(/\n+/)) {
      const lines = doc.splitTextToSize(p, maxWidth);
      for (const line of lines) {
        ensureSpace(14);
        doc.text(line, margin, y);
        y += meta.key === 'references' ? 12 : 13.5;
      }
      y += 5;
    }
    y += 10;
  }

  // Footer page count & provenance
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFont('times', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(120, 130, 145);
    doc.text(
      `Generated with SYNORA Research Platform  |  Verified citations: ${paper.verifiedCitationCount}/${paper.citationCount}`,
      margin,
      pageHeight - 24
    );
    doc.text(`Page ${i} of ${pageCount}`, pageWidth - margin, pageHeight - 24, { align: 'right' });
  }

  doc.save(safeFilename(`${paper.title}_ieee`, 'pdf'));
}

export async function downloadIeeePaperAsDocx(paper: IeeePaper) {
  const { AlignmentType, Document, HeadingLevel, Packer, Paragraph, TextRun } = await import('docx');
  const children = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: paper.sections.title || paper.title,
          font: 'Times New Roman',
          bold: true,
          size: 36,
          color: '19202C',
        }),
      ],
      spacing: { after: 140 },
    }),
  ];

  if (paper.authorsLine) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ text: paper.authorsLine, font: 'Times New Roman', size: 22 })],
        spacing: { after: 60 },
      })
    );
  }
  if (paper.affiliation) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ text: paper.affiliation, font: 'Times New Roman', italics: true, size: 20 })],
        spacing: { after: 200 },
      })
    );
  }

  if (paper.sections.abstract?.trim()) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({ text: 'Abstract—', font: 'Times New Roman', bold: true, italics: true, size: 20 }),
          new TextRun({ text: paper.sections.abstract.trim(), font: 'Times New Roman', size: 20 }),
        ],
        spacing: { after: 120 },
      })
    );
  }
  if (paper.sections.keywords?.trim()) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({ text: 'Index Terms—', font: 'Times New Roman', bold: true, italics: true, size: 20 }),
          new TextRun({ text: paper.sections.keywords.trim(), font: 'Times New Roman', size: 20 }),
        ],
        spacing: { after: 200 },
      })
    );
  }

  for (const meta of IEEE_SECTION_META) {
    if (meta.key === 'abstract' || meta.key === 'keywords') continue;
    const body = (paper.sections[meta.key] || '').trim();
    if (!body) continue;

    children.push(
      new Paragraph({
        alignment: meta.key === 'references' ? AlignmentType.CENTER : AlignmentType.LEFT,
        heading: HeadingLevel.HEADING_1,
        children: [
          new TextRun({ text: meta.label, font: 'Times New Roman', bold: true, size: 22, color: '19202C' }),
        ],
        spacing: { before: 220, after: 100 },
      })
    );

    for (const line of body.split(/\n+/)) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: line,
              font: 'Times New Roman',
              size: meta.key === 'references' ? 18 : 20,
              color: '28303C',
            }),
          ],
          spacing: { after: 100 },
        })
      );
    }
  }

  const doc = new Document({ sections: [{ children }] });
  const blob = await Packer.toBlob(doc);
  triggerBlobDownload(blob, safeFilename(`${paper.title}_ieee`, 'docx'));
}

export function downloadAnalysisReportMarkdown(
  projectTitle: string,
  datasetName: string,
  stats: StatsAnalysisResult,
  tests: HypothesisTestResult[]
) {
  const lines: string[] = [
    `# Data Analysis Report — ${projectTitle}`,
    '',
    `- **Dataset:** ${datasetName}`,
    `- **Generated:** ${new Date().toISOString()}`,
    `- **Rows / Columns:** ${stats.rowCount} rows × ${stats.columnCount} columns`,
    `- **Missing Values:** ${stats.missingTotal}`,
    `- **Duplicate Rows:** ${stats.duplicateCount ?? 0}`,
    `- **IQR Outliers:** ${stats.outlierTotal ?? 0}`,
    '',
    '## Descriptive Statistics',
    '',
    '| Column | Type | Non-Null | Missing | Mean | Median | Std Dev | Min | Max | Skewness | Outliers |',
    '|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|',
  ];

  for (const c of stats.descriptives) {
    lines.push(
      `| ${c.name} | ${c.type} | ${c.nonNullCount} | ${c.missingCount} | ${c.mean ?? '—'} | ${c.median ?? '—'} | ${c.stdDev ?? '—'} | ${c.min ?? '—'} | ${c.max ?? '—'} | ${c.skewness ?? '—'} | ${c.outlierCount ?? 0} |`
    );
  }

  if (stats.autoTrends && stats.autoTrends.length > 0) {
    lines.push('', '## Key Patterns & Trends', '');
    for (const t of stats.autoTrends) lines.push(`- ${t}`);
  }

  if (stats.preprocessingSuggestions && stats.preprocessingSuggestions.length > 0) {
    lines.push('', '## Data Quality & Preprocessing Suggestions', '');
    for (const s of stats.preprocessingSuggestions) {
      lines.push(`- **[${s.severity.toUpperCase()}] ${s.column}:** ${s.issue} — ${s.recommendation}`);
    }
  }

  if (stats.topCorrelations.length > 0) {
    lines.push('', '## Top Correlations', '', '| Pair | r | p-value | n | Strength | Direction |', '|---|---:|---:|---:|---|---|');
    for (const pair of stats.topCorrelations) {
      lines.push(`| ${pair.x} × ${pair.y} | ${pair.r} | ${pair.pValue} | ${pair.n} | ${pair.strength} | ${pair.direction} |`);
    }
  }

  if (stats.regression) {
    lines.push(
      '',
      '## OLS Regression',
      '',
      `- **Target:** ${stats.regression.target}`,
      `- **Predictors:** ${stats.regression.predictors.join(', ')}`,
      `- **n:** ${stats.regression.n}`,
      `- **R² / Adjusted R²:** ${stats.regression.rSquared} / ${stats.regression.adjRSquared}`,
      `- **F-stat (p):** ${stats.regression.fStat} (${stats.regression.fPValue})`,
      `- **RMSE:** ${stats.regression.rmse}`,
      '',
      stats.regression.plainExplanation
    );
  }

  if (tests.length > 0) {
    lines.push('', '## Hypothesis Tests', '');
    for (const t of tests) {
      lines.push(
        `### ${t.title}`,
        `- Statistic: ${t.statistic} (df=${t.df})`,
        `- p-value: ${t.pValue} (α=${t.alpha})`,
        `- 95% CI: [${t.ciLower}, ${t.ciUpper}]`,
        `- Conclusion: ${t.plainConclusion}`,
        ''
      );
    }
  }

  if (stats.aiExplanation) {
    lines.push('', '## AI Analytical Interpretation', '', stats.aiExplanation);
  }

  downloadTextFile(safeFilename(`${projectTitle}_analysis_report`, 'md'), lines.join('\n'));
}

export function downloadReproducibilityReportMarkdown(detail: ProjectDetailResponse) {
  const verified = (detail.citations ?? []).filter((c) => c.status === 'verified').length;
  const lines: string[] = [
    `# Research Reproducibility Report — ${detail.project.title}`,
    '',
    `- **Project ID:** ${detail.project.id}`,
    `- **Field:** ${detail.project.field}`,
    `- **Research Question:** ${detail.project.question}`,
    `- **Workflow Mode:** ${detail.project.workflowMode}`,
    `- **Status:** ${detail.project.status} (${detail.project.progress}%)`,
    `- **Created:** ${detail.project.createdAt}`,
    `- **Last Updated:** ${detail.project.updatedAt}`,
    '',
    '## Dataset Provenance',
    '',
  ];

  if (detail.dataset) {
    lines.push(
      `- **File:** ${detail.dataset.originalName} (${detail.dataset.fileType.toUpperCase()})`,
      `- **Rows × Columns:** ${detail.dataset.rowCount} × ${detail.dataset.columnCount}`,
      `- **Missing Total:** ${detail.dataset.missingTotal}`,
      `- **Duplicate Rows:** ${detail.stats?.duplicateCount ?? 0}`,
      `- **Outliers (IQR):** ${detail.stats?.outlierTotal ?? 0}`,
      `- **Latest Checksum:** ${detail.experiments?.[0]?.datasetChecksum ?? 'Recorded on first experiment run'}`
    );
  } else {
    lines.push('- No dataset attached to this project.');
  }

  lines.push(
    '',
    '## Citation Verification Status',
    '',
    `- **Saved Papers:** ${detail.papers.length}`,
    `- **Verified Citations:** ${verified}`,
    `- **Total Citation Checks Logged:** ${(detail.citations ?? []).length}`,
    '',
    '## Methodology Snapshot',
    '',
    detail.methodology
      ? `- **Recommended Method:** ${detail.methodology.recommendedMethod}\n- **Design Type:** ${detail.methodology.experimentalDesign.designType}\n- **Last Saved:** ${detail.methodology.updatedAt}`
      : '- No saved methodology record yet.',
    '',
    '## Logged Experiments',
    ''
  );

  const exps = detail.experiments ?? [];
  if (exps.length === 0) {
    lines.push('- No experiments logged yet.');
  } else {
    for (const exp of exps) {
      lines.push(
        `### ${exp.name} (${exp.experimentType})`,
        `- **Timestamp:** ${exp.createdAt}`,
        `- **Dataset:** ${exp.datasetName ?? '—'} (Checksum: \`${exp.datasetChecksum ?? '—'}\`)`,
        `- **Preprocessing:** ${exp.preprocessingNotes || '—'}`,
        `- **Config:** \`${JSON.stringify(exp.config)}\``,
        `- **Metrics:** \`${JSON.stringify(exp.metrics)}\``,
        `- **Notes:** ${exp.methodologyNote || exp.notes || '—'}`,
        ''
      );
    }
  }

  lines.push('## AI Agent Execution History', '');
  const hist = detail.agentHistory ?? [];
  if (hist.length === 0) {
    lines.push('- No detailed agent history recorded yet.');
  } else {
    lines.push('| Agent | Status | Attempt | Duration (ms) | Provider | Completed At |', '|---|---|---:|---:|---|---|');
    for (const h of hist) {
      lines.push(
        `| ${h.agentId} | ${h.status} | ${h.attempt} | ${h.durationMs ?? '—'} | ${h.providerUsed || '—'} | ${h.completedAt} |`
      );
    }
  }

  downloadTextFile(safeFilename(`${detail.project.title}_reproducibility`, 'md'), lines.join('\n'));
}

