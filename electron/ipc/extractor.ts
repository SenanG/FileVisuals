import fs from 'fs'
import path from 'path'

export interface ExtractionResult {
  text: string | null
  status: 'done' | 'failed' | 'metadata_only'
}

export async function extractText(filePath: string, extension: string): Promise<ExtractionResult> {
  try {
    switch (extension) {
      case '.pdf':
        return await extractPdf(filePath)
      case '.docx':
        return await extractDocx(filePath)
      case '.pptx':
        return await extractPptx(filePath)
      case '.xlsx':
      case '.xlsm':
        return extractXlsx(filePath)
      case '.txt':
      case '.md':
        return extractTextFile(filePath)
      case '.csv':
        return extractCsv(filePath)
      case '.xls':
      case '.doc':
      case '.ppt':
        // Binary legacy formats — extractable metadata only
        return { text: null, status: 'metadata_only' }
      default:
        return { text: null, status: 'metadata_only' }
    }
  } catch {
    return { text: null, status: 'failed' }
  }
}

async function extractPdf(filePath: string): Promise<ExtractionResult> {
  try {
    // Dynamic import to avoid issues if pdf-parse not available
    const pdfParse = require('pdf-parse')
    const buffer = fs.readFileSync(filePath)
    const data = await pdfParse(buffer, { max: 2 })
    return { text: data.text?.slice(0, 3000) ?? null, status: 'done' }
  } catch {
    return { text: null, status: 'failed' }
  }
}

async function extractDocx(filePath: string): Promise<ExtractionResult> {
  try {
    const mammoth = require('mammoth')
    const buffer = fs.readFileSync(filePath)
    const result = await mammoth.extractRawText({ buffer })
    return { text: result.value?.slice(0, 1500) ?? null, status: 'done' }
  } catch {
    return { text: null, status: 'failed' }
  }
}

async function extractPptx(filePath: string): Promise<ExtractionResult> {
  try {
    const AdmZip = require('adm-zip')
    const zip = new AdmZip(filePath)
    const entries = zip.getEntries()

    const slideEntries = entries
      .filter((e: any) => e.entryName.match(/^ppt\/slides\/slide[123]\.xml$/))
      .sort((a: any, b: any) => a.entryName.localeCompare(b.entryName))
      .slice(0, 3)

    const texts: string[] = []
    for (const entry of slideEntries) {
      const xml = entry.getData().toString('utf8')
      // Extract text from XML by stripping tags and getting content
      const matches = xml.match(/<a:t[^>]*>([^<]+)<\/a:t>/g) ?? []
      const slideText = matches
        .map((m: string) => m.replace(/<[^>]+>/g, ''))
        .join(' ')
        .slice(0, 500)
      if (slideText.trim()) texts.push(slideText)
    }

    return { text: texts.join('\n') || null, status: texts.length > 0 ? 'done' : 'metadata_only' }
  } catch {
    return { text: null, status: 'failed' }
  }
}

function extractTextFile(filePath: string): ExtractionResult {
  try {
    const content = fs.readFileSync(filePath, 'utf8')
    return { text: content.slice(0, 1500), status: 'done' }
  } catch {
    return { text: null, status: 'failed' }
  }
}

function extractCodeFile(filePath: string): ExtractionResult {
  try {
    const content = fs.readFileSync(filePath, 'utf8')
    const lines = content.split('\n').slice(0, 60)
    const stem = path.basename(filePath, path.extname(filePath))

    // Extract imports
    const imports = lines
      .filter((l) => /^(import|from|require|use)\s/.test(l.trim()))
      .join('\n')

    // Extract first docstring/block comment
    const commentMatch = content.match(/^("""[\s\S]*?"""|'''[\s\S]*?'''|\/\*[\s\S]*?\*\/)/m)
    const comment = commentMatch ? commentMatch[0].slice(0, 500) : ''

    const text = [stem, comment, imports, lines.slice(0, 20).join('\n')]
      .filter(Boolean)
      .join('\n')
      .slice(0, 1500)

    return { text, status: 'done' }
  } catch {
    return { text: null, status: 'failed' }
  }
}

function extractNotebook(filePath: string): ExtractionResult {
  try {
    const content = fs.readFileSync(filePath, 'utf8')
    const nb = JSON.parse(content)
    const cells = nb.cells ?? []

    const parts: string[] = []

    // First markdown cell
    const mdCell = cells.find((c: any) => c.cell_type === 'markdown')
    if (mdCell) {
      const src = Array.isArray(mdCell.source) ? mdCell.source.join('') : mdCell.source
      parts.push(src.slice(0, 500))
    }

    // First code cell, first 20 lines
    const codeCell = cells.find((c: any) => c.cell_type === 'code')
    if (codeCell) {
      const src = Array.isArray(codeCell.source) ? codeCell.source.join('') : codeCell.source
      parts.push(src.split('\n').slice(0, 20).join('\n').slice(0, 800))
    }

    return { text: parts.join('\n') || null, status: parts.length > 0 ? 'done' : 'metadata_only' }
  } catch {
    return { text: null, status: 'failed' }
  }
}

function extractXlsx(filePath: string): ExtractionResult {
  try {
    const AdmZip = require('adm-zip')
    const zip = new AdmZip(filePath)

    // Shared strings contain all cell text values
    const ssEntry = zip.getEntry('xl/sharedStrings.xml')
    if (!ssEntry) return { text: null, status: 'metadata_only' }

    const xml = ssEntry.getData().toString('utf8')
    const matches = xml.match(/<t[^>]*>([^<]+)<\/t>/g) ?? []
    const text = matches
      .map((m: string) => m.replace(/<[^>]+>/g, '').trim())
      .filter((s: string) => s.length > 1)
      .slice(0, 200)
      .join(' ')
      .slice(0, 1500)

    return { text: text || null, status: text ? 'done' : 'metadata_only' }
  } catch {
    return { text: null, status: 'failed' }
  }
}

function extractCsv(filePath: string): ExtractionResult {
  try {
    const content = fs.readFileSync(filePath, 'utf8')
    const lines = content.split('\n').slice(0, 6)
    return { text: lines.join('\n'), status: 'done' }
  } catch {
    return { text: null, status: 'failed' }
  }
}
