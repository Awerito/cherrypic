import type { Folder, FolderDetail } from '@/types/folder'
import { del, get, post, put } from './client'

export const listFolders = () => get<Folder[]>('/folders')

export const createFolder = (name: string) => post<Folder>('/folders', { name })

export const getFolder = (id: string) => get<FolderDetail>(`/folders/${id}`)

export const renameFolder = (id: string, name: string) =>
  put<Folder>(`/folders/${id}/name`, { name })

/** Deletes the folder together with its photos and its share links. */
export const deleteFolder = (id: string) => del(`/folders/${id}`)

/**
 * Shows the folder on the public home page, or stops showing it.
 * Only one folder is on home at a time: showing one hides the previous.
 */
export const setFolderHome = (id: string, onHome: boolean) =>
  put<Folder>(`/folders/${id}/home`, { on_home: onHome })
