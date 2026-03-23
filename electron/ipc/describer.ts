import path from 'path'
import { Ollama } from 'ollama'
import type { CategoryName } from './categorizer'

// ─── Ollama client ────────────────────────────────────────────────────────────

const ollama = new Ollama({ host: 'http://localhost:11434' })

// Ordered preference: fastest/smallest first
const PREFERRED_MODELS = ['llama3.2', 'llama3.2:1b', 'llama3.1', 'llama3', 'mistral', 'phi3', 'gemma2']

let selectedModel: string | null | false = null // null = not checked, false = none available

export async function initOllama(): Promise<void> {
  try {
    const { models } = await ollama.list()
    const available = models.map((m) => m.name.split(':')[0])
    for (const preferred of PREFERRED_MODELS) {
      if (available.some((m) => m === preferred || m.startsWith(preferred))) {
        selectedModel = models.find((m) => m.name.split(':')[0] === preferred || m.name.startsWith(preferred))!.name
        console.log(`[Ollama] Using model: ${selectedModel}`)
        return
      }
    }
    // Use whatever is available
    if (models.length > 0) {
      selectedModel = models[0].name
      console.log(`[Ollama] Fallback model: ${selectedModel}`)
    } else {
      selectedModel = false
      console.log('[Ollama] No models available, using rule-based descriptions')
    }
  } catch {
    selectedModel = false
    console.log('[Ollama] Not reachable, using rule-based descriptions')
  }
}

async function ollamaDescribe(
  category: string,
  extension: string,
  extractedText: string | null,
  stemHint: string,
  folderHint: string
): Promise<string | null> {
  if (selectedModel === false) return null
  if (selectedModel === null) await initOllama()
  if (!selectedModel) return null

  const snippet = extractedText?.slice(0, 800) ?? ''

  const prompt = `You are a file description assistant. Write ONE short phrase (5-8 words max) identifying what this file is.
Be specific: name the exact topic, tool, or concept. No filler words like "a document about" or "related to". No period at the end.

Category: ${category}
Type: ${extension.replace('.', '').toUpperCase()}${stemHint ? `\nKey clues: ${stemHint}` : ''}${folderHint ? `\nFolder: ${folderHint}` : ''}${snippet ? `\nContent:\n${snippet}` : ''}

Short label:`

  try {
    const timeout = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('timeout')), 10000)
    )
    const response = await Promise.race([
      ollama.generate({
        model: selectedModel,
        prompt,
        stream: false,
        options: { temperature: 0.2, num_predict: 50, stop: ['\n', '.'] },
      }),
      timeout,
    ])
    const text = response.response?.trim()
    if (!text || text.length < 5) return null
    // Ensure it ends cleanly
    const cleaned = text.replace(/^["""']|["""']$/g, '').replace(/\.$/, '').trim()
    return cleaned
  } catch {
    return null
  }
}

// ─── Stopwords ────────────────────────────────────────────────────────────────

const STOPWORDS = new Set([
  'the','and','for','are','was','were','but','not','with','this','that','from',
  'have','has','had','will','would','could','should','may','might','shall',
  'been','being','does','did','can','its','your','our','their','them','they',
  'his','her','him','she','who','what','when','where','how','why','which',
  'into','onto','upon','over','under','about','after','before','during',
  'file','document','documents','files','text','data','page','pages',
  'also','such','each','than','more','most','very','just','like','only',
  'both','some','many','much','any','all','other','these','those','there',
])

// ─── Filename / path parsing ──────────────────────────────────────────────────

interface FileParsed {
  courseCode: string | null
  docType: string | null
  year: string | null
  meaningfulWords: string[]
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase()
}

function parseFileStem(stem: string): FileParsed {
  const s = stem.replace(/[-_\.]/g, ' ')

  const courseMatch = s.match(/\b([A-Z]{2,5})\s*(\d{1,4}[A-Z]?)\b/)
  const courseCode = courseMatch ? `${courseMatch[1]} ${courseMatch[2]}` : null

  const yearMatch = s.match(/\b(20\d{2}|19\d{2})\b/)
  const semesterMatch = s.match(/\b(fall|spring|summer|winter|q[1-4]|s[12])\b/i)
  const year = yearMatch
    ? (semesterMatch ? `${capitalize(semesterMatch[1])} ${yearMatch[1]}` : yearMatch[1])
    : null

  const docTypeMap: [RegExp, string][] = [
    [/\b(midterm|mid.?term)\b/i, 'midterm'],
    [/\b(final|finals)\b/i, 'final exam'],
    [/\b(quiz)\b/i, 'quiz'],
    [/\b(homework|hw|pset|problem.?set)\b/i, 'homework'],
    [/\b(lab|laboratory)\b/i, 'lab report'],
    [/\b(lecture|lec)\b/i, 'lecture notes'],
    [/\b(notes?)\b/i, 'notes'],
    [/\b(assignment|assign)\b/i, 'assignment'],
    [/\b(exam|test)\b/i, 'exam'],
    [/\b(report|write.?up)\b/i, 'report'],
    [/\b(slides?|deck)\b/i, 'slides'],
    [/\b(resume|cv)\b/i, 'resume'],
    [/\b(cover.?letter)\b/i, 'cover letter'],
    [/\b(invoice|receipt)\b/i, 'invoice'],
    [/\b(budget|expense)\b/i, 'budget'],
    [/\b(poster)\b/i, 'poster'],
    [/\b(proposal)\b/i, 'proposal'],
    [/\b(draft)\b/i, 'draft'],
    [/\b(cheatsheet|cheat.?sheet)\b/i, 'cheat sheet'],
    [/\b(summary|overview)\b/i, 'summary'],
    [/\b(syllabus)\b/i, 'syllabus'],
    [/\b(tutorial|guide)\b/i, 'guide'],
    [/\b(thesis|dissertation)\b/i, 'thesis'],
  ]

  let docType: string | null = null
  for (const [pat, label] of docTypeMap) {
    if (pat.test(s)) { docType = label; break }
  }

  const structuralWords = new Set([
    'final','midterm','hw','pset','lab','lec','lecture','notes','note','assignment',
    'exam','test','report','slides','resume','cv','draft','v1','v2','v3','v4','v5',
    'rev','copy','new','old','backup','temp','tmp','fall','spring','summer','winter',
    'q1','q2','q3','q4','s1','s2','the','and','for',
  ])

  const meaningfulWords = s
    .split(/\s+/)
    .filter((w) => {
      const lower = w.toLowerCase()
      return w.length > 2 && !STOPWORDS.has(lower) && !structuralWords.has(lower) &&
        !/^\d+$/.test(w) && !/^(20|19)\d{2}$/.test(w) &&
        !(courseMatch && (w === courseMatch[1] || w === courseMatch[2]))
    })
    .map((w) => w.toLowerCase())
    .slice(0, 4)

  return { courseCode, docType, year, meaningfulWords }
}

function parseFolderTokens(dirPath: string): string[] {
  return dirPath
    .replace(/\\/g, '/')
    .split('/')
    .filter((s) => s && !['home','users','documents','downloads','desktop','library','volumes'].includes(s.toLowerCase()))
    .slice(-3)
    .map((s) => s.replace(/[-_]/g, ' ').trim())
}

// ─── TF-IDF topics from extracted text ───────────────────────────────────────

function extractTopics(text: string | null): string[] {
  if (!text || text.trim().length < 20) return []
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 3 && !STOPWORDS.has(t))
  if (tokens.length === 0) return []
  const tf: Record<string, number> = {}
  for (const t of tokens) tf[t] = (tf[t] ?? 0) + 1
  const total = tokens.length
  return Object.entries(tf)
    .map(([term, count]) => ({ term, score: count * (1 / (1 + (count / total) * 10)) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((r) => r.term)
}

// ─── Rule-based fallback ──────────────────────────────────────────────────────

function ruleBasedDescription(
  cat: CategoryName,
  extension: string,
  extractedText: string | null,
  fullPath: string
): string {
  const ext = extension.replace('.', '')
  const stem = path.basename(fullPath, extension)
  const dir = path.dirname(fullPath)
  const { courseCode, docType, year, meaningfulWords } = parseFileStem(stem)
  const folderTokens = parseFolderTokens(dir)
  const topics = extractTopics(extractedText)

  const topicWords = topics.length > 0 ? topics : meaningfulWords
  const topic = topicWords[0] ?? null

  // Build a short 4–7 word label
  const parts: string[] = []

  if (docType) parts.push(docType)
  else if (cat === 'Career') parts.push('career document')
  else if (cat === 'School') parts.push('academic document')
  else if (cat === 'Work') parts.push('work document')
  else if (cat === 'Stella') parts.push('Stella file')
  else if (cat === 'Presentations') parts.push('slide deck')
  else if (cat === 'Personal') parts.push('personal document')
  else if (cat === 'Tax & Finance') parts.push('financial document')
  else parts.push(`${ext.toUpperCase()} file`)

  if (courseCode) parts.push(`— ${courseCode}`)
  else if (topic) parts.push(`— ${topic}`)

  if (year) parts.push(`(${year})`)

  return parts.join(' ')
}

// ─── Public API ───────────────────────────────────────────────────────────────

export async function generateDescription(
  category: string,
  extension: string,
  extractedText: string | null,
  fullPath?: string
): Promise<string> {
  const cat = category as CategoryName
  const fp = fullPath ?? ''
  const stem = path.basename(fp, extension)
  const dir = path.dirname(fp)

  // Build sanitized hint strings (structural context only — no raw paths shown to user)
  const { courseCode, docType, year, meaningfulWords } = parseFileStem(stem)
  const stemHint = [courseCode, docType, year, ...meaningfulWords].filter(Boolean).join(', ')
  const folderHint = parseFolderTokens(dir).join(' › ')

  // Try Ollama first
  const llmDesc = await ollamaDescribe(category, extension, extractedText, stemHint, folderHint)
  if (llmDesc) return llmDesc

  // Rule-based fallback
  return ruleBasedDescription(cat, extension, extractedText, fp)
}
