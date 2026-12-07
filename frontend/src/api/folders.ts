import type { Folder, FolderDetail } from '@/types/folder'
import { get, post, put } from './client'

export const listFolders = () => get<Folder[]>('/folders')

export const createFolder = (name: string) => post<Folder>('/folders', { name })

export const getFolder = (id: string) => get<FolderDetail>(`/folders/${id}`)

/**
 * Shows the folder on the public home page, or stops showing it.
 * Only one folder is on home at a time: showing one hides the previous.
 */
export const setFolderHome = (id: string, onHome: boolean) =>
  put<Folder>(`/folders/${id}/home`, { on_home: onHome })
