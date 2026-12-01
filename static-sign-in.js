const settings = name => document.querySelector('meta[name="finance-' + name + '"]').content
const origin = settings('api-origin')
const login = document.querySelector('#login')
const form = login.querySelector('form')
const message = login.querySelector('[role="alert"]')
const button = form.querySelector('button')

function request(path, options) {
  return fetch(origin + '/admin/api/' + path, {...options, credentials: 'include'})
}

function showLogin(error = '') {
  login.hidden = false
  message.textContent = error
  message.hidden = !error
}

async function showFinance() {
  const style = document.createElement('link')
  style.rel = 'stylesheet'
  style.href = settings('style')
  const chart = document.createElement('script')
  chart.src = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.7/dist/chart.umd.min.js'
  chart.async = true
  const chartReady = new Promise(resolve => {
    chart.onload = chart.onerror = resolve
    setTimeout(resolve, 4000)
  })
  document.head.append(style, chart)
  await chartReady

  const root = document.createElement('div')
  root.id = 'root'
  document.body.append(root)
  try {
    await import(settings('entry'))
    login.remove()
    document.querySelector('#login-style').remove()
    document.title = 'Theatives Finance'
  } catch (error) {
    root.remove()
    style.remove()
    throw error
  }
}

form.addEventListener('submit', async event => {
  event.preventDefault()
  button.disabled = true
  message.hidden = true
  try {
    const response = await request('login', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(Object.fromEntries(new FormData(form))),
    })
    if (!response.ok) return showLogin((await response.json()).error || 'Sign-in failed.')
    form.reset()
    const session = await request('session')
    if (!session.ok) return showLogin('Sign-in succeeded, but the browser could not establish a session. Check that the site and API use the same domain.')
    await showFinance()
  } catch {
    showLogin('Sign-in is unavailable. Try again.')
  } finally {
    button.disabled = false
  }
})

try {
  const session = await request('session')
  if (session.ok) await showFinance()
  else if (session.status === 401) showLogin()
  else showLogin('Finance API unavailable. Try again.')
} catch {
  showLogin('Finance API unavailable. Try again.')
}
