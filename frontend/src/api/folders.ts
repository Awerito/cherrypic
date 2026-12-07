import type { Folder, FolderDetail } from '@/types/folder'
import { get, post } from './client'

export const listFolders = () => get<Folder[]>('/folders')

export const createFolder = (name: string) => post<Folder>('/folders', { name })

export const getFolder = (id: string) => get<FolderDetail>(`/folders/${id}`)
