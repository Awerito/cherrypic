import type { Folder, FolderDetail } from '@/types/folder'
import { del, get, post, put } from './client'

export const listFolders = () => get<Folder[]>('/folders')

export const createFolder = (name: string) => post<Folder>('/folders', { name })

export const getFolder = (id: string) => get<FolderDetail>(`/folders/${id}`)

export const renameFolder = (id: string, name: string) =>
  put<Folder>(`/folders/${id}/name`, { name })

/** Deletes the folder together with its photos and its share links. */
export const deleteFolder = (id: string) => del(`/folders/${id}`)
