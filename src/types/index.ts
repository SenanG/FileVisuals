export interface FileRecord {
  id: number
  session_id: number
  full_path: string
  extension: string
  size_bytes: number
  modified_at: string
  included: number
  extraction_status: 'pending' | 'extracting' | 'done' | 'failed' | 'metadata_only'
  extracted_text: string | null
  description: string | null
  category: string | null
  category_scores: string | null
  // Derived fields (not stored)
  filename?: string
  parent_dir?: string
}

export interface CategoryRecord {
  id: number
  session_id: number
  name: string
  file_count: number
  type_breakdown: string // JSON
}

export interface ScanSession {
  id: number
  created_at: string
  label: string | null
}

export type ProcessingStatus =
  | 'idle'
  | 'scanning'
  | 'extracting'
  | 'categorizing'
  | 'done'
  | 'error'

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

export interface TypeBreakdown {
  [ext: string]: { count: number; pct: number }
}

export interface BubbleData {
  name: CategoryName | string
  fileCount: number
  typeBreakdown: TypeBreakdown
}

export interface ProgressEvent {
  step: string
  progress: number // 0-100
  detail?: string
}

export interface CorpusAPI {
  selectFolders: () => Promise<string[]>
  scanFolders: (paths: string[]) => Promise<{ sessionId: number; files: FileRecord[] }>
  processCorpus: (sessionId: number, fileIds: number[]) => Promise<void>
  getCategories: (sessionId: number) => Promise<CategoryRecord[]>
  getCategoryFiles: (sessionId: number, category: string, publicSafe: boolean) => Promise<FileRecord[]>
  onProgress: (callback: (event: ProgressEvent) => void) => () => void
}

declare global {
  interface Window {
    corpusAPI: CorpusAPI
  }
}
