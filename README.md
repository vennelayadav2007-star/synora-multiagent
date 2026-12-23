# SYNORA — Research Smarter. Discover Better.

**SYNORA** is an AI-powered scientific research automation and multi-agent collaboration platform designed to feel welcoming, clear, and genuinely powerful for students, researchers, and scientists.

## What You Can Do

1. **Create a Research Project** — Describe your question in plain English (for example: *"Does sunlight affect plant growth?"*), upload a CSV/Excel dataset, or choose a literature-based workflow.
2. **Collaborate with Seven Specialized AI Agents** — Watch them work together on an interactive React Flow graph:
   - **Research Lead Agent** — Plans the workflow and coordinates tasks.
   - **Literature Agent** — Retrieves **real** scientific papers from **OpenAlex** and **CrossRef** (never invented citations or DOIs) and summarizes findings separately from published abstracts.
   - **Data Agent** — Parses uploaded CSV/Excel spreadsheets, checks missing values, and computes descriptive statistics.
   - **Hypothesis Agent** — Proposes testable null and alternative hypotheses grounded in literature and data.
   - **Experiment Agent** — Computes Pearson correlations, exact two-tailed p-values, and simple/multiple **OLS regression** with 95% confidence intervals and residual plots.
   - **Critic Agent** — Reviews methodology, sample size, limitations, and literature alignment, and can automatically trigger a sensitivity revision pass back to the Experiment Agent.
   - **Report Agent** — Compiles a complete 14-section academic report you can preview, edit, save, and download as **PDF** or **DOCX**.
3. **Monitor Progress Live (SSE)** — Real server-sent events stream updates as each agent starts, works, reviews, and finishes.
4. **Revisit History (SQLite)** — Every project, dataset, paper, statistical run, agent output, and report is stored locally in `./data/synora.db`.

## Running Locally

```bash
npm install
npm run dev
```

Make sure `GEMINI_API_KEY` is configured in the environment (in AI Studio, attach it via **Settings > Secrets**). The server runs at `http://localhost:3000`.

## Building for Production

```bash
npm run build
npm run start
```
