import { create } from 'zustand'
import type { FileRecord, CategoryRecord, ProcessingStatus } from '../types'

interface CorpusStore {
  // Setup
  selectedFolders: string[]
  discoveredFiles: FileRecord[]
  includedFileIds: Set<number>
  currentSessionId: number | null

  // Processing
  processingStatus: ProcessingStatus
  processingProgress: number
  processingStep: string

  // Visualization
  categories: CategoryRecord[]
  selectedCategory: string | null
  categoryFiles: FileRecord[]

  // Mode
  publicSafeMode: boolean

  // Actions
  addFolder: (path: string) => void
  removeFolder: (path: string) => void
  setDiscoveredFiles: (files: FileRecord[]) => void
  toggleFileInclusion: (id: number) => void
  setAllFolderInclusion: (fileIds: number[], included: boolean) => void
  setCurrentSessionId: (id: number) => void
  setProcessingStatus: (status: ProcessingStatus, progress: number, step: string) => void
  setCategories: (cats: CategoryRecord[]) => void
  selectCategory: (name: string | null) => void
  setCategoryFiles: (files: FileRecord[]) => void
  togglePublicSafeMode: () => void
  reset: () => void
}

export const useCorpusStore = create<CorpusStore>((set, get) => ({
  selectedFolders: [],
  discoveredFiles: [],
  includedFileIds: new Set(),
  currentSessionId: null,

  processingStatus: 'idle',
  processingProgress: 0,
  processingStep: '',

  categories: [],
  selectedCategory: null,
  categoryFiles: [],

  publicSafeMode: true,

  addFolder: (path) =>
    set((s) => ({
      selectedFolders: s.selectedFolders.includes(path)
        ? s.selectedFolders
        : [...s.selectedFolders, path],
    })),

  removeFolder: (path) =>
    set((s) => ({
      selectedFolders: s.selectedFolders.filter((f) => f !== path),
    })),

  setDiscoveredFiles: (files) =>
    set({
      discoveredFiles: files,
      includedFileIds: new Set(files.filter((f) => f.included).map((f) => f.id)),
    }),

  toggleFileInclusion: (id) =>
    set((s) => {
      const next = new Set(s.includedFileIds)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return { includedFileIds: next }
    }),

  setAllFolderInclusion: (fileIds, included) =>
    set((s) => {
      const next = new Set(s.includedFileIds)
      fileIds.forEach((id) => (included ? next.add(id) : next.delete(id)))
      return { includedFileIds: next }
    }),

  setCurrentSessionId: (id) => set({ currentSessionId: id }),

  setProcessingStatus: (status, progress, step) =>
    set({ processingStatus: status, processingProgress: progress, processingStep: step }),

  setCategories: (cats) => set({ categories: cats }),

  selectCategory: (name) => set({ selectedCategory: name, categoryFiles: [] }),

  setCategoryFiles: (files) => set({ categoryFiles: files }),

  togglePublicSafeMode: () => set((s) => ({ publicSafeMode: !s.publicSafeMode })),

  reset: () =>
    set({
      discoveredFiles: [],
      includedFileIds: new Set(),
      currentSessionId: null,
      processingStatus: 'idle',
      processingProgress: 0,
      processingStep: '',
      categories: [],
      selectedCategory: null,
      categoryFiles: [],
    }),
}))
