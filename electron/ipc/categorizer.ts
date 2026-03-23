import path from 'path'

export type CategoryName =
  | 'School'
  | 'Tax & Finance'
  | 'Career'
  | 'Stella'
  | 'Presentations'
  | 'Code'
  | 'Personal'
  | 'Work'
  | 'Other'

export const CATEGORIES: CategoryName[] = [
  'School', 'Tax & Finance', 'Career', 'Stella',
  'Presentations', 'Code', 'Personal', 'Work', 'Other'
]

const extensionPriors: Record<string, Partial<Record<CategoryName, number>>> = {
  '.py':    { Code: 1.0 },
  '.js':    { Code: 1.0 },
  '.ts':    { Code: 1.0 },
  '.tsx':   { Code: 1.0 },
  '.ipynb': { Code: 0.8, School: 0.2 },
  '.pptx':  { Presentations: 0.6, Work: 0.2, School: 0.2 },
  '.pdf':   { School: 0.3, 'Tax & Finance': 0.2, Work: 0.2, Personal: 0.15 },
  '.docx':  { Work: 0.3, School: 0.3, Career: 0.2 },
  '.csv':   { Work: 0.4, Code: 0.3, School: 0.2 },
  '.txt':   { Personal: 0.4, Work: 0.3 },
  '.md':    { Code: 0.4, Work: 0.3, School: 0.2 },
}

const folderKeywords: Record<CategoryName, string[]> = {
  School:          ['school','university','uni','course','class','lecture','assignment','homework','studying','notes','ece','mse','cs','eng','engineering','education','academic','semester','term'],
  'Tax & Finance': ['tax','finance','financial','receipts','invoices','accounting','expenses','banking','budget','income','reimbursement','tuition'],
  Career:          ['resume','cv','job','career','interview','application','internship','work_history','linkedin','portfolio','recruiting'],
  Stella:          ['stella','demo','booth','project','product','startup','research'],
  Presentations:   ['presentations','slides','decks','pitch','poster','talk','conference','symposium'],
  Code:            ['code','src','source','dev','development','projects','github','repos','scripts','programming','software'],
  Personal:        ['personal','private','journal','diary','photos','family','health','home','travel','life'],
  Work:            ['work','job','office','company','client','meeting','professional','business','consulting'],
  Other:           [],
}

const categoryTermDocs: Record<CategoryName, string> = {
  School:          'assignment lecture midterm exam course lab report professor notes class quiz homework problem set study readings algorithm complexity analysis ece mse engineering',
  'Tax & Finance': 'tax receipt refund invoice tuition reimbursement bank expense payment finance deduction return statement income credit revenue',
  Career:          'resume interview cover letter internship application recruiter job linkedin portfolio references experience skills work history',
  Stella:          'stella demo booth poster project product startup symposium visualization search semantic local corpus',
  Presentations:   'presentation slide deck pitch keynote poster conference talk abstract proposal outline agenda',
  Code:            'function class import require module export const let var async await component interface type return python javascript typescript react',
  Personal:        'personal journal note diary schedule plan todo list family health appointment travel budget private',
  Work:            'meeting report client proposal contract deliverable project timeline milestone team review quarterly business office',
  Other:           '',
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s_]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 2)
}

function computeExtensionScore(ext: string): Record<CategoryName, number> {
  const scores: Record<CategoryName, number> = {} as any
  CATEGORIES.forEach((c) => (scores[c] = 0))
  const priors = extensionPriors[ext] ?? {}
  Object.entries(priors).forEach(([cat, score]) => {
    scores[cat as CategoryName] = score ?? 0
  })
  return scores
}

function computeFolderScore(fullPath: string): Record<CategoryName, number> {
  const scores: Record<CategoryName, number> = {} as any
  CATEGORIES.forEach((c) => (scores[c] = 0))

  const parts = fullPath.split(path.sep).map((p) => p.toLowerCase())

  for (const [cat, keywords] of Object.entries(folderKeywords) as [CategoryName, string[]][]) {
    let raw = 0
    for (const part of parts) {
      for (const kw of keywords) {
        if (part.includes(kw)) raw += 0.15
      }
    }
    scores[cat] = Math.min(raw, 1.0)
  }

  return scores
}

function computeFilenameScore(filename: string): Record<CategoryName, number> {
  const scores: Record<CategoryName, number> = {} as any
  CATEGORIES.forEach((c) => (scores[c] = 0))

  const stem = path.basename(filename, path.extname(filename)).toLowerCase()
  const tokens = tokenize(stem)

  for (const [cat, keywords] of Object.entries(folderKeywords) as [CategoryName, string[]][]) {
    let raw = 0
    for (const token of tokens) {
      for (const kw of keywords) {
        if (token.includes(kw) || kw.includes(token)) raw += 0.2
      }
    }
    scores[cat] = Math.min(raw, 1.0)
  }

  return scores
}

// Simple BM25-inspired scoring without external lib dependency issues
function computeBM25Score(queryText: string): Record<CategoryName, number> {
  const scores: Record<CategoryName, number> = {} as any
  CATEGORIES.forEach((c) => (scores[c] = 0))

  const queryTokens = new Set(tokenize(queryText))
  if (queryTokens.size === 0) return scores

  const rawScores: Record<CategoryName, number> = {} as any
  let maxScore = 0

  for (const [cat, doc] of Object.entries(categoryTermDocs) as [CategoryName, string][]) {
    const docTokens = tokenize(doc)
    let matches = 0
    for (const qt of queryTokens) {
      if (docTokens.includes(qt)) matches++
    }
    const score = matches / Math.sqrt(queryTokens.size)
    rawScores[cat] = score
    if (score > maxScore) maxScore = score
  }

  // Normalize to 0-1
  if (maxScore > 0) {
    for (const cat of CATEGORIES) {
      scores[cat] = rawScores[cat] / maxScore
    }
  }

  return scores
}

export interface CategoryScores {
  [cat: string]: number
}

export function categorizeFile(
  fullPath: string,
  extension: string,
  extractedText: string | null
): { category: CategoryName; scores: CategoryScores } {
  const filename = path.basename(fullPath)

  const extScores = computeExtensionScore(extension)
  const folderScores = computeFolderScore(fullPath)
  const filenameScores = computeFilenameScore(filename)

  // BM25 on extracted text + path tokens
  const queryParts = [
    extractedText ?? '',
    path.basename(fullPath, extension),
    fullPath.split(path.sep).slice(-4).join(' '),
  ]
  const bm25Scores = computeBM25Score(queryParts.join(' '))

  const finalScores: CategoryScores = {}
  for (const cat of CATEGORIES) {
    finalScores[cat] =
      0.20 * extScores[cat] +
      0.40 * folderScores[cat] +
      0.30 * bm25Scores[cat] +
      0.10 * filenameScores[cat]
  }

  let bestCat: CategoryName = 'Other'
  let bestScore = 0

  for (const cat of CATEGORIES) {
    if (cat === 'Other') continue
    if (finalScores[cat] > bestScore) {
      bestScore = finalScores[cat]
      bestCat = cat
    }
  }

  if (bestScore < 0.15) bestCat = 'Other'

  return { category: bestCat, scores: finalScores }
}
