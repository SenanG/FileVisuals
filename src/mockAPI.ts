/**
 * Mock implementation of window.corpusAPI for browser preview.
 * Only active when running outside Electron (plain Vite dev server).
 */

import type { ProgressEvent } from './types'

let idSeq = 1
function mk(category: string, ext: string, relPath: string, desc: string) {
  const id = idSeq++
  const filename = relPath.split('/').pop()!
  const parentDir = '/home/user/' + relPath.split('/').slice(0, -1).join('/')
  return {
    id, session_id: 1,
    full_path: '/home/user/' + relPath,
    extension: ext,
    size_bytes: 30000 + id * 7500,
    modified_at: '2024-10-15T12:00:00Z',
    included: 1,
    extraction_status: 'done' as const,
    extracted_text: null,
    description: desc,
    category,
    category_scores: null,
    filename,
    parent_dir: parentDir,
    is_sensitive: false,
  }
}

const MOCK_FILES = [
  // ── School (20) ───────────────────────────────────────────────────────────
  mk('School', '.pdf',  'school/signals/lecture_4_filters.pdf',     'Lecture notes — analog filter design'),
  mk('School', '.pdf',  'school/signals/midterm_review.pdf',        'Midterm review — Fourier transforms'),
  mk('School', '.pdf',  'school/signals/homework_3.pdf',            'Homework — convolution & impulse response'),
  mk('School', '.pdf',  'school/algorithms/assignment_2.pdf',       'Assignment — merge sort & quicksort'),
  mk('School', '.pdf',  'school/algorithms/final_exam_guide.pdf',   'Final exam guide — trees & graphs'),
  mk('School', '.docx', 'school/materials/lab_report_tensile.docx', 'Lab report — tensile strength testing'),
  mk('School', '.docx', 'school/materials/homework_2.docx',         'Homework — crystal structures'),
  mk('School', '.pdf',  'school/calculus/pset_5_integration.pdf',   'Problem set — integration techniques'),
  mk('School', '.pdf',  'school/calculus/quiz_3.pdf',               'Quiz — Taylor series & convergence'),
  mk('School', '.pdf',  'school/physics/lecture_em_fields.pdf',     'Lecture — electromagnetic field theory'),
  mk('School', '.pdf',  'school/physics/lab_capacitance.pdf',       'Lab — RC circuit capacitance'),
  mk('School', '.md',   'school/signals/notes_week8.md',            'Notes — z-transform stability'),
  mk('School', '.md',   'school/algorithms/notes_dp.md',            'Notes — dynamic programming patterns'),
  mk('School', '.pdf',  'school/signals/project_proposal.pdf',      'Project proposal — audio equalizer'),
  mk('School', '.docx', 'school/physics/report_interference.docx',  'Lab report — double-slit interference'),
  mk('School', '.pdf',  'school/algorithms/lecture_graphs.pdf',     'Lecture — BFS & DFS graph traversal'),
  mk('School', '.pdf',  'school/materials/midterm_solutions.pdf',   'Midterm solutions — phase diagrams'),
  mk('School', '.pdf',  'school/calculus/cheatsheet_final.pdf',     'Cheat sheet — calculus final'),
  mk('School', '.pdf',  'school/signals/assignment_5_dsp.pdf',      'Assignment — DSP filter banks'),
  mk('School', '.pdf',  'school/physics/homework_4_magnetism.pdf',  'Homework — Lorentz law & magnetism'),

  // ── Work (18) ─────────────────────────────────────────────────────────────
  mk('Work', '.docx', 'work/q4_project_proposal.docx',             'Proposal — Q4 internal tooling'),
  mk('Work', '.pdf',  'work/meeting_notes_oct14.pdf',              'Meeting notes — Oct 14 sync'),
  mk('Work', '.docx', 'work/onboarding_guide_v2.docx',             'Onboarding guide — engineering team'),
  mk('Work', '.pdf',  'work/q3_retrospective.pdf',                 'Q3 retrospective — blockers & wins'),
  mk('Work', '.docx', 'work/architecture_decision_record.docx',    'ADR — REST to GraphQL migration'),
  mk('Work', '.md',   'work/sprint_12_notes.md',                   'Sprint 12 — standup notes'),
  mk('Work', '.pdf',  'work/vendor_comparison_cloud.pdf',          'Vendor comparison — AWS vs GCP vs Azure'),
  mk('Work', '.docx', 'work/client_requirements_v3.docx',         'Client requirements — dashboard redesign'),
  mk('Work', '.pdf',  'work/budget_forecast_fy25.pdf',             'Budget forecast — FY25'),
  mk('Work', '.md',   'work/api_design_notes.md',                  'API design — endpoint naming & auth'),
  mk('Work', '.docx', 'work/post_mortem_outage.docx',              'Post-mortem — Nov 2 outage'),
  mk('Work', '.pdf',  'work/quarterly_review_q3.pdf',              'Quarterly review — Q3 KPIs & OKRs'),
  mk('Work', '.docx', 'work/hiring_rubric_swe.docx',               'Interview rubric — senior SWE'),
  mk('Work', '.md',   'work/deployment_checklist.md',              'Deployment checklist — pre-release'),
  mk('Work', '.pdf',  'work/security_audit_report.pdf',            'Security audit — findings & mitigations'),
  mk('Work', '.docx', 'work/roadmap_2025.docx',                   'Product roadmap — 2025 milestones'),
  mk('Work', '.pdf',  'work/data_governance_policy.pdf',           'Data governance — retention & access'),
  mk('Work', '.xlsx', 'work/team_budget_tracker.xlsx',             'Budget tracker — monthly actuals'),

  // ── Stella (12) ───────────────────────────────────────────────────────────
  mk('Stella', '.pptx', 'stella/booth/demo_deck_final.pptx',       'Demo deck — symposium booth'),
  mk('Stella', '.pptx', 'stella/booth/poster_v3.pptx',             'Research poster — local semantic search'),
  mk('Stella', '.md',   'stella/README.md',                        'README — quickstart & config'),
  mk('Stella', '.pdf',  'stella/docs/architecture_overview.pdf',   'Architecture — indexing & retrieval'),
  mk('Stella', '.pptx', 'stella/pitch/investor_pitch.pptx',        'Investor pitch — market & traction'),
  mk('Stella', '.md',   'stella/docs/api_reference.md',            'API reference — IPC channels'),
  mk('Stella', '.pdf',  'stella/research/evaluation_results.pdf',  'Eval results — precision@5 vs BM25'),
  mk('Stella', '.docx', 'stella/docs/user_guide.docx',             'User guide — demo operators'),
  mk('Stella', '.md',   'stella/CHANGELOG.md',                     'Changelog — release history'),
  mk('Stella', '.pdf',  'stella/research/related_work.pdf',        'Literature review — local search tools'),
  mk('Stella', '.pptx', 'stella/booth/walkthrough_slides.pptx',    'Booth walkthrough — demo presenter'),
  mk('Stella', '.md',   'stella/docs/categorizer_design.md',       'Design doc — file categorization scoring'),

  // ── Presentations (9) ─────────────────────────────────────────────────────
  mk('Presentations', '.pptx', 'slides/symposium_poster_2024.pptx',    '2024 symposium — ML document retrieval'),
  mk('Presentations', '.pptx', 'slides/cs_final_project.pptx',         'Final project — graph algorithm viz'),
  mk('Presentations', '.pptx', 'slides/materials_phase_diagrams.pptx', 'Lecture — binary phase diagrams'),
  mk('Presentations', '.pptx', 'slides/tech_talk_transformers.pptx',   'Tech talk — transformer attention'),
  mk('Presentations', '.pptx', 'slides/signals_project_demo.pptx',     'Demo — audio equalizer project'),
  mk('Presentations', '.pdf',  'slides/conference_abstract.pdf',        'Conference abstract — NLP workshop'),
  mk('Presentations', '.pptx', 'slides/internship_final_pres.pptx',    'Internship final — outcomes & learnings'),
  mk('Presentations', '.pptx', 'slides/physics_lab_presentation.pptx', 'Lab presentation — capacitor discharge'),
  mk('Presentations', '.pptx', 'slides/research_group_update.pptx',    'Research update — embedding fine-tuning'),

  // ── Career (6) ────────────────────────────────────────────────────────────
  mk('Career', '.docx', 'career/resume_swe_2024.docx',             'Resume — ML projects & internships'),
  mk('Career', '.pdf',  'career/cover_letter_anthropic.pdf',        'Cover letter — Anthropic AI research role'),
  mk('Career', '.pdf',  'career/cover_letter_google.pdf',           'Cover letter — Google SWE role'),
  mk('Career', '.docx', 'career/linkedin_summary_draft.docx',      'LinkedIn draft — NLP & open source'),
  mk('Career', '.pdf',  'career/reference_list.pdf',                'References — contacts & context'),
  mk('Career', '.docx', 'career/interview_prep_notes.docx',        'Interview prep — system design & behavioral'),

  // ── Personal (7) ──────────────────────────────────────────────────────────
  mk('Personal', '.md',  'personal/goals_2024.md',              'Goals — fitness, reading, projects'),
  mk('Personal', '.md',  'personal/journal_nov_week1.md',       'Journal — Stella demo sprint'),
  mk('Personal', '.md',  'personal/reading_list.md',            'Reading list — NLP & systems papers'),
  mk('Personal', '.txt', 'personal/todo_this_week.txt',         'Todo — study, errands, deadlines'),
  mk('Personal', '.md',  'personal/travel_notes_sf.md',         'Travel notes — San Francisco'),
  mk('Personal', '.md',  'personal/budget_nov.md',              'Budget — November breakdown'),
  mk('Personal', '.txt', 'personal/recipe_ideas.txt',           'Recipes — quick weeknight meals'),
]

const ALL_FILES = MOCK_FILES

// Build categories from actual file list
const CATEGORY_NAMES = ['School', 'Work', 'Stella', 'Presentations', 'Career', 'Personal']

const MOCK_CATEGORIES = CATEGORY_NAMES.map((name, i) => {
  const files = ALL_FILES.filter(f => f.category === name)
  const extCounts: Record<string, number> = {}
  files.forEach(f => { extCounts[f.extension] = (extCounts[f.extension] ?? 0) + 1 })
  const total = files.length || 1
  const breakdown: Record<string, { count: number; pct: number }> = {}
  Object.entries(extCounts)
    .sort(([, a], [, b]) => b - a)
    .forEach(([ext, count]) => {
      breakdown[ext] = { count, pct: Math.round((count / total) * 100) }
    })
  return { id: i + 1, session_id: 1, name, file_count: files.length, type_breakdown: JSON.stringify(breakdown) }
})

function sleep(ms: number): Promise<void> {
  return new Promise(r => setTimeout(r, ms))
}

export function installMockAPI(): void {
  if (typeof window === 'undefined') return
  if ((window as any).corpusAPI) return

  ;(window as any).corpusAPI = {
    selectFolders: async (): Promise<string[]> =>
      ['/home/user/school', '/home/user/work', '/home/user/stella'],

    estimateCount: async (_paths: string[]): Promise<number> => {
      await sleep(200)
      return ALL_FILES.length
    },

    scanFolders: async (_paths: string[]): Promise<{ sessionId: number; files: any[]; truncated: boolean }> => {
      await sleep(600)
      return { sessionId: 1, files: ALL_FILES, truncated: false }
    },

    processCorpus: async (_sessionId: number, _fileIds: number[]): Promise<void> => {
      await sleep(2200)
    },

    getCategories: async (_sessionId: number): Promise<any[]> => {
      await sleep(80)
      return MOCK_CATEGORIES
    },

    getCategoryFiles: async (_sessionId: number, category: string, _publicSafe: boolean): Promise<any[]> => {
      await sleep(60)
      return ALL_FILES.filter(f => f.category === category)
    },

    onProgress: (callback: (event: any) => void): (() => void) => {
      let cancelled = false
      const steps = [
        { step: 'Extracting text',                     progress: 15 },
        { step: 'Extracting text',                     progress: 30 },
        { step: 'Generating descriptions with Ollama', progress: 45 },
        { step: 'Generating descriptions with Ollama', progress: 60 },
        { step: 'Categorizing files',                  progress: 75 },
        { step: 'Categorizing files',                  progress: 88 },
        { step: 'Aggregating results',                 progress: 96 },
        { step: 'Done',                                progress: 100 },
      ]
      ;(async () => {
        for (const s of steps) {
          if (cancelled) return
          await sleep(280)
          callback(s)
        }
      })()
      return () => { cancelled = true }
    },
  }
}
