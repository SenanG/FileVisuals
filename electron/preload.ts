import { contextBridge, ipcRenderer } from 'electron'
import type { ProgressEvent } from '../src/types'

contextBridge.exposeInMainWorld('corpusAPI', {
  selectFolders: (): Promise<string[]> =>
    ipcRenderer.invoke('corpus:selectFolders'),

  scanFolders: (paths: string[]): Promise<{ sessionId: number; files: any[] }> =>
    ipcRenderer.invoke('corpus:scanFolders', paths),

  estimateCount: (paths: string[]): Promise<number> =>
    ipcRenderer.invoke('corpus:estimateCount', paths),

  processCorpus: (sessionId: number, fileIds: number[]): Promise<void> =>
    ipcRenderer.invoke('corpus:processCorpus', sessionId, fileIds),

  getCategories: (sessionId: number): Promise<any[]> =>
    ipcRenderer.invoke('corpus:getCategories', sessionId),

  getCategoryFiles: (sessionId: number, category: string, publicSafe: boolean): Promise<any[]> =>
    ipcRenderer.invoke('corpus:getCategoryFiles', sessionId, category, publicSafe),

  onProgress: (callback: (event: ProgressEvent) => void): (() => void) => {
    const listener = (_: any, event: ProgressEvent) => callback(event)
    ipcRenderer.on('corpus:progress', listener)
    return () => ipcRenderer.removeListener('corpus:progress', listener)
  },
})
