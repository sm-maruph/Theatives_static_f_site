const apiOrigin = document.querySelector('meta[name=finance-api-origin]')?.content || ''
const sessionKey = 'theatives.finance.session:' + apiOrigin

export function setSession(token) {
  sessionStorage.setItem(sessionKey, token)
}

export function clearSession() {
  if (apiOrigin) sessionStorage.removeItem(sessionKey)
}

export async function request(path, options = {}) {
  const headers = new Headers(options.headers)
  const token = apiOrigin && sessionStorage.getItem(sessionKey)
  if (token) headers.set('Authorization', 'Bearer ' + token)
  const response = await fetch(apiOrigin + '/admin/api/' + path, {
    ...options, headers, credentials: apiOrigin ? 'omit' : 'same-origin',
  })
  if (response.status === 401) clearSession()
  return response
}
