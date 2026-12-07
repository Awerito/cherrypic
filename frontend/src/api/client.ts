/** Thrown for every API response outside the 2xx range. */
export class ApiError extends Error {
  status: number

  constructor(status: number) {
    super(`API responded ${status}`)
    this.status = status
  }
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    headers:
      body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!response.ok) throw new ApiError(response.status)
  // 204 No Content carries no body to parse
  if (response.status === 204) return undefined as T
  return response.json()
}

export const get = <T>(path: string) => request<T>('GET', path)
export const post = <T = void>(path: string, body?: unknown) =>
  request<T>('POST', path, body)
export const put = <T>(path: string, body: unknown) =>
  request<T>('PUT', path, body)
export const del = (path: string) => request<void>('DELETE', path)
