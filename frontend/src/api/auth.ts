import { ApiError, get, post } from './client'

/** Starts the admin session. Rejects with a 401 ApiError on a wrong password. */
export const login = (password: string) => post('/login', { password })

export const logout = () => post('/logout')

/** Tells whether the browser currently holds a valid admin session. */
export async function hasSession(): Promise<boolean> {
  try {
    await get('/me')
    return true
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return false
    throw error
  }
}
