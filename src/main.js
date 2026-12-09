import './style.css'
import { supabase, supabaseConfigured } from './supabase.js'

const seed = {
  brand: 'Electrotech',
  accent: '#405cf5',
  theme: 'light',
  textSize: 1.25,
  textSizeVersion: 2,
  currency: 'EUR',
  logo: '',
  socials: { instagram: '', facebook: '', x: '' },
  bot: {
    enabled: true,
    mode: 'rules',
    model: 'gemini-3.8-flash',
    welcome: '¡Hola! Soy el asistente de Electrotech. ¿Cómo podemos ayudarte?',
    fallback: 'Gracias por escribirnos. Ya recibimos tu mensaje y una persona del equipo te responderá pronto.',
    rules: [
      { id: 'horario', conditions: 'horario, horarios, atienden, abierto', response: 'Nuestro horario de atención es de lunes a sábado. Si nos indicas qué servicio necesitas, te ayudaremos a coordinarlo.' },
      { id: 'precio', conditions: 'precio, cuesta, cotización, cotizacion', response: 'El precio depende del equipo y de la reparación. Envíanos el modelo y una descripción del problema para preparar una cotización.' },
      { id: 'estado', conditions: 'estado, progreso, reparación, reparacion', response: 'Puedo ayudarte a revisar el avance. Comparte el código de tu servicio o el nombre del cliente.' },
    ],
  },
  chats: [{ id: 'chat-maria', client: 'María González', initials: 'MG', serviceId: 'ET-2048', updated: 'Hace 18 min', clientUnread: 0, adminUnread: 1, messages: [
    { sender: 'client', text: 'Hola, quisiera saber cómo va la revisión de mi lavadora.', time: '10:12' },
    { sender: 'admin', text: '¡Hola, María! Estamos revisando el sistema de desagüe. Te avisaré cuando tengamos novedades.', time: '10:18' },
  ] }],
  services: [
    { id: 'ET-2048', client: 'María González', initials: 'MG', service: 'Reparación de lavadora', device: 'Samsung EcoBubble · WW90T', date: 'Hoy, 10:30', created: '2026-12-07', status: 'En reparación', urgency: 'Normal', amount: 185, labor: 85, materials: 100, currency: 'EUR', description: 'No centrifuga y hace un ruido extraño al desaguar.', color: '#f0eafa' },
    { id: 'ET-2047', client: 'Carlos Ruiz', initials: 'CR', service: 'Diagnóstico de refrigeradora', device: 'LG InstaView · GC-X22', date: 'Hoy, 09:15', created: '2026-12-07', status: 'Pendiente', urgency: 'Urgente', amount: 0, labor: 0, materials: 0, currency: 'EUR', description: 'Dejó de enfriar durante la noche.', color: '#e8f2ee' },
    { id: 'ET-2046', client: 'Ana Torres', initials: 'AT', service: 'Mantenimiento de aire acondicionado', device: 'Midea Inverter · 12.000 BTU', date: 'Ayer, 16:40', created: '2026-12-06', status: 'Esperando aprobación', urgency: 'Normal', amount: 245, labor: 95, materials: 150, currency: 'EUR', description: 'Limpieza profunda y revisión general.', color: '#f8ece5' },
    { id: 'ET-2045', client: 'Jorge Medina', initials: 'JM', service: 'Reparación de televisor', device: 'Sony Bravia · XR-55', date: '6 dic, 14:20', created: '2026-12-06', status: 'Completado', urgency: 'Normal', amount: 320, labor: 120, materials: 200, currency: 'EUR', description: 'La pantalla presenta líneas verticales.', color: '#e7eefb' },
    { id: 'ET-2044', client: 'Lucía Pérez', initials: 'LP', service: 'Revisión de cocina eléctrica', device: 'Whirlpool · WFE320', date: '5 dic, 11:00', created: '2026-12-05', status: 'Completado', urgency: 'Normal', amount: 140, labor: 80, materials: 60, currency: 'EUR', description: 'Una hornilla no calienta.', color: '#f8e9ed' },
  ],
  notifications: [
    { title: 'Nueva solicitud de servicio', description: 'Carlos Ruiz · Diagnóstico de refrigeradora', time: 'Hace 12 min', unread: true, serviceId: 'ET-2047' },
    { title: 'Cotización aceptada', description: 'Ana Torres aprobó la reparación', time: 'Hace 1 h', unread: true, serviceId: 'ET-2046' },
    { title: 'Servicio completado', description: 'Jorge Medina · Recibo disponible', time: 'Ayer', unread: false, serviceId: 'ET-2045' },
  ],
}

const load = () => { try { return { ...seed, ...JSON.parse(localStorage.getItem('electrotech-state') || '{}') } } catch { return structuredClone(seed) } }
let state = load()
state.socials = { ...seed.socials, ...(state.socials || {}) }
if (!state.textSizeVersion || state.textSizeVersion < 2) { const oldSize = Number(state.textSize) || 1; state.textSize = oldSize >= 1.5 ? 1.6 : oldSize >= 1.3 ? 1.4 : 1.25; state.textSizeVersion = 2 }
else state.textSize = Number(state.textSize) || 1.25
state.services.forEach(item => { item.currency ||= state.currency || 'EUR' })
state.notifications.forEach(note => { note.serviceId ||= state.services.find(item => note.description?.includes(item.client))?.id || '' })
let page = 'Inicio'
let filter = 'Todos'
let query = ''
let modal = ''
let activeChatId = state.chats[0]?.id || null
let toastTimer
let authSession = null
let authProfile = null
let authMode = 'login'
let authMessage = ''
let authError = ''
let authBusy = false
let remoteServices = []
let clientServices = []
const save = () => localStorage.setItem('electrotech-state', JSON.stringify(state))
const initials = name => name.split(' ').map(part => part[0]).slice(0, 2).join('').toUpperCase()
const money = (value, currency = state.currency || 'EUR') => new Intl.NumberFormat(({COP:'es-CO', EUR:'es-ES', USD:'en-US'})[currency] || 'es-ES', { style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value || 0))
const currencyOptions = `<option value="COP">COP · Peso colombiano</option><option value="EUR">EUR · Euro</option><option value="USD">USD · Dólar estadounidense</option>`
const logoMark = () => state.logo ? `<span class="brand-mark logo-mark"><img src="${state.logo}" alt="Logo ${state.brand}"></span>` : '<span class="brand-mark">e<span>·</span></span>'
const icon = (name, size = 20) => {
  const paths = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/>',
    tools: '<path d="M14.7 6.3a5 5 0 0 0-6.4 6.4L3 18l3 3 5.3-5.3a5 5 0 0 0 6.4-6.4L14 12l-3-3z"/><path d="m14 4 3-2 4 4-2 3"/>',
    receipt: '<path d="M5 3h14v18l-3-2-4 2-4-2-3 2z"/><path d="M8 8h8M8 12h8M8 16h4"/>',
    chart: '<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-5 5"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.8 1l-.3 1.9h-2.8l-.3-1.9a8 8 0 0 1-1.8-1l-1.7.7-1.4-2.4 1.5-1.2a8 8 0 0 1 0-2l-1.5-1.2 1.4-2.4 1.7.7a8 8 0 0 1 1.8-1l.3-1.9h2.8l.3 1.9a8 8 0 0 1 1.8 1l1.7-.7 1.4 2.4-1.5 1.2a8 8 0 0 1 0 2Z" transform="translate(-1 -1) scale(1.08)"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    arrow: '<path d="M7 17 17 7M7 7h10v10"/>',
    more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    chevron: '<path d="m9 18 6-6-6-6"/>',
    down: '<path d="m7 10 5 5 5-5"/>',
    filter: '<path d="M4 7h16M7 12h10m-7 5h4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    x: '<path d="m18 6-12 12M6 6l12 12"/>',
    photo: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8m-8 4h8"/>',
    chat: '<path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8A8.5 8.5 0 0 1 8.7 3.9a8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z"/>',
    send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
    'social-instagram': '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".8" fill="currentColor" stroke="none"/>',
    'social-facebook': '<path d="M14 8h3V4h-3a5 5 0 0 0-5 5v3H6v4h3v5h4v-5h3l1-4h-4V9a1 1 0 0 1 1-1Z"/>',
    'social-x': '<path d="M4 4 20 20M20 4 4 20"/><path d="M4 4h4l12 16h-4L4 4Z"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    'eye-off': '<path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8"/><path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c6.4 0 10 7 10 7a15.7 15.7 0 0 1-3.1 3.9M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7c1 0 2-.2 2.9-.5"/>',
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.grid}</svg>`
}

const statusClass = status => ({ 'Pendiente': 'pending', 'En reparación': 'progress', 'Esperando aprobación': 'review', 'Completado': 'complete', 'Rechazado': 'rejected' }[status] || 'pending')
const navItems = [['Inicio', 'grid'], ['Servicios', 'tools'], ['Chats', 'chat'], ['Cotizaciones', 'receipt'], ['Finanzas', 'chart']]
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[char])
const socialLinks = () => [['instagram','Instagram'],['facebook','Facebook'],['x','X']].flatMap(([key,label]) => {
  const raw = String(state.socials?.[key] || '').trim()
  if (!raw) return []
  const href = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`
  try { const url = new URL(href); if (!['http:','https:'].includes(url.protocol)) return []; return [`<a href="${escapeHtml(url.href)}" target="_blank" rel="noopener noreferrer" aria-label="${label}" title="${label}">${icon(`social-${key}`,19)}</a>`] } catch { return [] }
}).join('')
const serviceRow = item => `<tr data-open="${item.id}"><td data-label="Servicio"><div class="service-name"><span class="device-icon" style="--tile:${item.color}">${icon('tools', 17)}</span><div><strong>${item.service}</strong><small>${item.id} · ${item.device}</small></div></div></td><td data-label="Cliente"><div class="client-cell"><span class="avatar small" style="--avatar:${item.color}">${item.initials}</span><span>${item.client}</span></div></td><td data-label="Estado"><span class="status ${statusClass(item.status)}"><i></i>${item.status}</span></td><td data-label="Fecha" class="date-cell">${item.date}</td><td data-label="Importe" class="amount-cell">${item.amount ? money(item.amount, item.currency) : '<span class="muted">Por cotizar</span>'}</td><td class="action-cell"><button class="icon-button row-more" aria-label="Más opciones">${icon('more', 18)}</button></td></tr>`

function renderPageEcho() {
  const content = document.querySelector('.page-content')
  const main = document.querySelector('.main-area')
  if (!content || !main) return
  let echo = main.querySelector('.page-echo')
  if (!echo) {
    echo = document.createElement('div')
    echo.className = 'page-echo'
    echo.setAttribute('aria-hidden', 'true')
    echo.inert = true
    main.insertBefore(echo, content)
  }
  const copy = content.cloneNode(true)
  copy.removeAttribute('id')
  copy.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'))
  echo.replaceChildren(copy)
  const sourceScroller = content.querySelector('.page-scroll-content, .chat-messages')
  const echoScroller = echo.querySelector('.page-scroll-content, .chat-messages')
  if (sourceScroller && echoScroller) {
    echoScroller.scrollTop = sourceScroller.scrollTop
    sourceScroller.addEventListener('scroll', () => { echoScroller.scrollTop = sourceScroller.scrollTop }, { passive: true })
  }
}

function prepareScrollablePage() {
  if (!['Servicios', 'Cotizaciones', 'Finanzas'].includes(page)) return
  const content = document.querySelector('.page-content')
  const heading = content?.querySelector('.page-heading')
  if (!content || !heading || content.querySelector('.page-scroll-content')) return
  const scroller = document.createElement('div')
  scroller.className = 'page-scroll-content'
  let section = heading.nextElementSibling
  while (section) {
    const next = section.nextElementSibling
    scroller.append(section)
    section = next
  }
  content.append(scroller)
}

const serviceFromRow = row => ({
  id: row.ticket_code,
  dbId: row.id,
  client: row.client_name,
  initials: initials(row.client_name || 'Cliente'),
  service: row.service_type,
  device: row.device || 'Equipo por identificar',
  date: new Intl.DateTimeFormat('es', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(row.created_at)),
  created: String(row.created_at || '').slice(0, 10),
  status: row.status,
  urgency: row.urgency,
  amount: Number(row.labor || 0) + Number(row.materials || 0),
  labor: Number(row.labor || 0),
  materials: Number(row.materials || 0),
  currency: row.currency,
  clientEmail: row.client_email || row.profiles?.email || '',
  clientPhone: row.profiles?.phone || '',
  clientAddress: row.profiles?.address || '',
  description: row.description || 'Sin comentarios adicionales.',
  color: '#e8eefb',
})

async function loadAuthProfile(session) {
  authSession = session
  authError = ''
  const { data: profile, error } = await supabase.from('profiles').select('id, full_name, company_name, phone, address, email, role, currency').eq('id', session.user.id).maybeSingle()
  if (error || !profile) {
    authProfile = null
    authError = error?.message || 'No existe un perfil para esta cuenta. Ejecuta el esquema SQL de Supabase y vuelve a entrar.'
    return
  }
  authProfile = profile
  if (profile.role === 'client') {
    const { data, error: requestsError } = await supabase.from('service_requests').select('*, profiles(full_name, company_name, phone, address, email)').eq('client_id', session.user.id).order('created_at', { ascending: false })
    clientServices = (data || []).map(serviceFromRow)
    if (requestsError) authError = 'No se pudieron cargar tus servicios: ' + requestsError.message
    return
  }
  const { data, error: requestsError } = await supabase.from('service_requests').select('*, profiles(full_name, company_name, phone, address, email)').order('created_at', { ascending: false })
  if (requestsError) {
    authError = 'No se pudieron cargar las solicitudes. Revisa que hayas ejecutado supabase/schema.sql.'
    remoteServices = []
  } else remoteServices = (data || []).map(serviceFromRow)
  state.services = remoteServices
  state.notifications = remoteServices.filter(item => item.status === 'Pendiente').map(item => ({ title: 'Nueva solicitud de servicio', description: `${item.client} · ${item.service}`, time: item.date, unread: true, serviceId: item.id }))
  save()
}

function renderAuthScreen() {
  const registering = authMode === 'register'
  const requestingReset = authMode === 'recovery'
  const settingNewPassword = authMode === 'update-password'
  const login = authMode === 'login'
  const passwordInput = (id, name, label, autocomplete) => `<label class="form-label">${label}<div class="password-field"><input class="form-input" id="${id}" type="password" name="${name}" autocomplete="${autocomplete}" minlength="8" required placeholder="Mínimo 8 caracteres"><button type="button" class="password-visibility" data-toggle-password="${id}" aria-label="Mostrar ${label.toLowerCase()}">${icon('eye',17)}</button></div><small class="caps-lock-notice" id="${id}-caps" role="status" hidden>Bloq Mayús está activado.</small></label>`
  const title = registering ? 'Crea tu cuenta' : requestingReset ? 'Recupera tu contraseña' : settingNewPassword ? 'Elige una contraseña nueva' : 'Inicia sesión'
  const subtitle = registering ? 'Regístrate para solicitar y seguir tus reparaciones.' : requestingReset ? 'Te enviaremos un enlace para restablecerla.' : settingNewPassword ? 'Usa al menos 8 caracteres para proteger tu cuenta.' : 'Accede a tus servicios y conversaciones.'
  const passwordFields = requestingReset ? '' : `${passwordInput('auth-password','password',settingNewPassword ? 'Nueva contraseña' : 'Contraseña',registering || settingNewPassword ? 'new-password' : 'current-password')}${registering || settingNewPassword ? passwordInput('auth-confirm-password','confirm_password','Confirmar contraseña','new-password') : ''}`
  const extraFields = registering ? `<div class="auth-name-hint">Completa tu nombre, el de tu empresa o ambos.</div><label class="form-label">Nombre completo <span class="optional-label">opcional</span><input class="form-input" name="full_name" autocomplete="name" minlength="2" placeholder="Tu nombre"></label><label class="form-label">Nombre de empresa <span class="optional-label">opcional</span><input class="form-input" name="company_name" autocomplete="organization" maxlength="120" placeholder="Tu empresa"></label><label class="form-label">Teléfono<input class="form-input" name="phone" type="tel" autocomplete="tel" required maxlength="30" placeholder="Tu teléfono de contacto"></label><label class="form-label">Dirección <span class="optional-label">opcional</span><input class="form-input" name="address" autocomplete="street-address" maxlength="240" placeholder="Dirección de servicio"></label>` : ''
  const currencyField = registering ? `<label class="form-label">Moneda de tu perfil<select class="form-input" name="currency">${currencyOptions.replace('value="EUR"', 'value="EUR" selected')}</select><small class="field-hint">La usaremos en tus cotizaciones y recibos.</small></label>` : ''
  const switchLabel = registering ? '¿Ya tienes una cuenta? Inicia sesión' : login || requestingReset ? '¿Eres nuevo? Crea una cuenta' : 'Volver a iniciar sesión'
  document.querySelector('#app').innerHTML = `<main class="auth-layout"><section class="auth-card"><a class="brand auth-brand" href="#">${logoMark()}<span class="brand-name">${escapeHtml(state.brand)}<small>PORTAL DE SERVICIO</small></span></a><div class="auth-heading"><span class="eyebrow">${registering ? 'NUEVA CUENTA' : requestingReset || settingNewPassword ? 'RECUPERACIÓN DE CUENTA' : 'BIENVENIDO DE NUEVO'}</span><h1>${title}</h1><p>${subtitle}</p></div><form class="auth-form" id="auth-form">${extraFields}<label class="form-label">Correo electrónico<input class="form-input" type="email" name="email" autocomplete="email" required placeholder="nombre@correo.com" ${settingNewPassword ? 'readonly value="' + escapeHtml(authSession?.user?.email || '') + '"' : ''}></label>${passwordFields}${currencyField}${authError ? `<div class="auth-feedback error">${escapeHtml(authError)}</div>` : ''}${authMessage ? `<div class="auth-feedback success">${escapeHtml(authMessage)}</div>` : ''}<button class="button primary auth-submit" type="submit" ${authBusy ? 'disabled' : ''}>${authBusy ? 'Un momento…' : registering ? 'Crear cuenta' : requestingReset ? 'Enviar enlace' : settingNewPassword ? 'Guardar contraseña' : 'Entrar'} ${icon('arrow',16)}</button></form>${login ? '<button class="auth-switch" data-auth-forgot>¿Olvidaste tu contraseña?</button>' : ''}<button class="auth-switch" data-auth-switch>${switchLabel}</button></section></main>`
  document.querySelector('[data-auth-switch]')?.addEventListener('click', () => { authMode = registering || requestingReset || settingNewPassword ? 'login' : 'register'; authError = ''; authMessage = ''; renderAuthScreen() })
  document.querySelector('[data-auth-forgot]')?.addEventListener('click', () => { authMode = 'recovery'; authError = ''; authMessage = ''; renderAuthScreen() })
  document.querySelectorAll('[data-toggle-password]').forEach(button => button.addEventListener('click', () => {
    const input = document.getElementById(button.dataset.togglePassword)
    if (!input) return
    input.type = input.type === 'password' ? 'text' : 'password'
    const visible = input.type === 'text'
    button.innerHTML = icon(visible ? 'eye-off' : 'eye',17)
    button.setAttribute('aria-label', `${visible ? 'Ocultar' : 'Mostrar'} ${input.name === 'confirm_password' ? 'confirmación de contraseña' : 'contraseña'}`)
    input.focus()
  }))
  const form = document.querySelector('#auth-form')
  form?.addEventListener('keydown', updateCapsLock)
  form?.addEventListener('keyup', updateCapsLock)
  form?.addEventListener('focusout', event => { const note=document.getElementById(`${event.target.id}-caps`); if(note) note.hidden=true })
  form?.addEventListener('submit', submitAuth)
}

function updateCapsLock(event) {
  if (!['password','confirm_password'].includes(event.target.name)) return
  if (typeof event.getModifierState !== 'function') return
  const notice = document.getElementById(`${event.target.id}-caps`)
  if (notice) notice.hidden = !event.getModifierState('CapsLock')
}

function setAuthError(message) {
  authError = message
  const form = document.querySelector('#auth-form')
  if (!form) return
  let feedback = form.querySelector('.auth-feedback.error')
  if (!feedback) { feedback = document.createElement('div'); feedback.className = 'auth-feedback error'; form.insertBefore(feedback, form.querySelector('.auth-submit')) }
  feedback.textContent = message
}

async function submitAuth(event) {
  event.preventDefault()
  if (authBusy) return
  const data = Object.fromEntries(new FormData(event.currentTarget))
  if (authMode === 'register' && !data.full_name.trim() && !data.company_name.trim()) { setAuthError('Escribe tu nombre o el nombre de tu empresa.'); return }
  if (authMode === 'register' && !data.phone.trim()) { setAuthError('El teléfono es obligatorio.'); return }
  if ((authMode === 'register' || authMode === 'update-password') && data.password !== data.confirm_password) { setAuthError('Las contraseñas no coinciden.'); return }
  event.currentTarget.querySelector('.auth-feedback.error')?.remove()
  authBusy = true; authError = ''; authMessage = ''
  const submitButton = event.currentTarget.querySelector('.auth-submit')
  submitButton.disabled = true; submitButton.textContent = 'Un momento…'
  try {
    if (authMode === 'recovery') {
      const { error } = await supabase.auth.resetPasswordForEmail(data.email.trim(), { redirectTo: window.location.origin })
      if (error) throw error
      authMode = 'login'; authMessage = 'Si existe una cuenta con ese correo, recibirás un enlace para restablecer la contraseña.'; authBusy = false; renderAuthScreen()
    } else if (authMode === 'update-password') {
      const { error } = await supabase.auth.updateUser({ password: data.password })
      if (error) throw error
      authMode = 'login'; authMessage = 'Contraseña actualizada. Ya puedes iniciar sesión.'; authBusy = false
      await supabase.auth.signOut()
      renderAuthScreen()
    } else if (authMode === 'register') {
      const { data: result, error } = await supabase.auth.signUp({ email: data.email.trim(), password: data.password, options: { data: { full_name: data.full_name.trim(), company_name: data.company_name.trim(), phone: data.phone.trim(), address: data.address.trim(), currency: data.currency }, emailRedirectTo: window.location.origin } })
      if (error) throw error
      if (result.session) { await loadAuthProfile(result.session); authBusy = false; render() }
      else { authMessage = 'Cuenta creada. Revisa tu correo para confirmar el registro y luego inicia sesión.'; authBusy = false; renderAuthScreen() }
    } else {
      const { data: result, error } = await supabase.auth.signInWithPassword({ email: data.email.trim(), password: data.password })
      if (error) throw error
      await loadAuthProfile(result.session)
      authBusy = false
      render()
    }
  } catch (error) {
    authBusy = false
    setAuthError(error.message || 'No se pudo completar el acceso.')
    const button=document.querySelector('.auth-submit')
    if(button){button.disabled=false;button.innerHTML=`${authMode === 'register' ? 'Crear cuenta' : authMode === 'recovery' ? 'Enviar enlace' : authMode === 'update-password' ? 'Guardar contraseña' : 'Entrar'} ${icon('arrow',16)}`}
  }
}

function renderAuthProblem() {
  document.querySelector('#app').innerHTML = `<main class="auth-layout"><section class="auth-card"><div class="auth-heading"><span class="eyebrow">CONFIGURACIÓN DE CUENTA</span><h1>No pudimos abrir tu perfil</h1><p>${escapeHtml(authError || 'Cierra sesión y vuelve a intentarlo.')}</p></div><div class="auth-actions"><button class="button secondary" data-auth-retry>Reintentar</button><button class="button primary" data-action="signout">Cerrar sesión</button></div></section></main>`
  document.querySelector('[data-auth-retry]')?.addEventListener('click', async () => { if (authSession) await loadAuthProfile(authSession); render() })
  document.querySelector('[data-action="signout"]')?.addEventListener('click', async () => { await supabase.auth.signOut(); authSession = null; authProfile = null; render() })
}

function renderClientPortal() {
  const profileName = String(authProfile.company_name || authProfile.full_name || authProfile.email || 'Cliente').trim()
  const list = clientServices.length ? clientServices.map(item => `<article class="client-service-card"><div class="client-service-top"><span class="status ${statusClass(item.status)}"><i></i>${escapeHtml(item.status)}</span><small>${escapeHtml(item.id)} · ${escapeHtml(item.date)}</small></div><h3>${escapeHtml(item.service)}</h3><p>${escapeHtml(item.device)} · ${escapeHtml(item.urgency)}</p><p>${escapeHtml(item.description)}</p><div class="client-service-total">${item.amount ? money(item.amount, item.currency) : 'Pendiente de cotización'}</div></article>`).join('') : '<div class="client-empty">Aún no tienes servicios. Puedes enviar tu primera solicitud aquí.</div>'
  document.querySelector('#app').innerHTML = `<main class="client-portal"><header class="client-portal-header"><a class="brand" href="#">${logoMark()}<span class="brand-name">${escapeHtml(state.brand)}<small>PORTAL DE SERVICIO</small></span></a><div class="client-account"><span>${escapeHtml(profileName)}</span><button class="button secondary" data-action="signout">Salir</button></div></header><div class="client-portal-body"><section class="page-heading"><div><div class="eyebrow">TU CUENTA</div><h1>Hola, ${escapeHtml(profileName.split(' ')[0])}</h1><p>Consulta tus reparaciones y solicita un nuevo servicio.</p></div></section><details class="content-card client-request-card"><summary class="client-request-summary"><span><strong>Solicitar reparación</strong><small>Cuéntanos qué necesita revisión</small></span>${icon('plus',18)}</summary><form class="client-request-form" id="client-request-form"><label class="form-label">Tipo de servicio<input class="form-input" name="service_type" required maxlength="100" placeholder="Ej. Reparación de lavadora"></label><label class="form-label">Equipo / modelo<input class="form-input" name="device" maxlength="120" placeholder="Marca y modelo"></label><label class="form-label">Urgencia<select class="form-input" name="urgency"><option>Normal</option><option>Urgente</option><option>Programable</option></select></label><label class="form-label">Comentarios<textarea class="form-input" name="description" rows="3" maxlength="2000" placeholder="Describe el problema..."></textarea></label><button class="button primary" type="submit">Enviar solicitud ${icon('arrow',16)}</button></form></details><section class="client-services-section"><div class="card-heading"><div><h2>Mis servicios</h2><p>Solicitudes, estados y cotizaciones</p></div><button class="icon-button" data-client-refresh aria-label="Actualizar">${icon('arrow',17)}</button></div><div class="client-service-list">${list}</div></section>${authError ? `<p class="auth-feedback error">${escapeHtml(authError)}</p>` : ''}</div><div class="toast" id="toast" role="status"></div></main>`
  document.querySelector('#client-request-form')?.addEventListener('submit', submitClientRequest)
  document.querySelector('[data-client-refresh]')?.addEventListener('click', async () => { await loadAuthProfile(authSession); render() })
  document.querySelector('[data-action="signout"]')?.addEventListener('click', async () => { await supabase.auth.signOut(); authSession = null; authProfile = null; render() })
}

async function submitClientRequest(event) {
  event.preventDefault()
  const button = event.currentTarget.querySelector('button[type="submit"]')
  button.disabled = true
  const form = Object.fromEntries(new FormData(event.currentTarget))
  const { data, error } = await supabase.from('service_requests').insert({ client_id: authSession.user.id, client_name: authProfile.company_name || authProfile.full_name || authProfile.email, client_email: authProfile.email, service_type: form.service_type.trim(), device: form.device.trim() || 'Equipo por identificar', urgency: form.urgency, description: form.description.trim(), currency: authProfile.currency }).select('*').single()
  if (error) { authError = error.message; renderClientPortal(); return }
  clientServices.unshift(serviceFromRow(data)); authError = ''; renderClientPortal(); document.querySelector('.client-request-card').open = false; showToast('Solicitud enviada')
}

async function initializeSupabaseAuth() {
  if (!supabaseConfigured) return
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY' && session) { authSession = session; authMode = 'update-password'; authError = ''; authMessage = ''; renderAuthScreen(); return }
    if (event === 'SIGNED_OUT' || !session) { authSession = null; authProfile = null; remoteServices = []; clientServices = []; authError = ''; render() }
    else if (event === 'TOKEN_REFRESHED') authSession = session
  })
  const { data, error } = await supabase.auth.getSession()
  if (error) authError = error.message
  if (data?.session) await loadAuthProfile(data.session)
  if (authMode === 'update-password') renderAuthScreen()
  else render()
}

function render() {
  document.documentElement.style.setProperty('--accent', state.accent)
  document.documentElement.dataset.theme = state.theme || 'light'
  document.documentElement.style.setProperty('--font-scale', state.textSize || 1)
  if (supabaseConfigured) {
    if (!authSession) { renderAuthScreen(); return }
    if (!authProfile) { renderAuthProblem(); return }
    if (authProfile.role === 'client') { renderClientPortal(); return }
  }
  const unread = state.notifications.filter(item => item.unread).length
  const open = state.services.filter(item => !['Completado', 'Rechazado'].includes(item.status))
  const completed = state.services.filter(item => item.status === 'Completado')
  const income = completed.filter(item => (item.currency || state.currency) === state.currency).reduce((sum, item) => sum + item.amount, 0)
  const filtered = state.services.filter(item => (filter === 'Todos' || item.status === filter) && `${item.client} ${item.service} ${item.id} ${item.device}`.toLowerCase().includes(query.toLowerCase()))
  document.querySelector('#app').innerHTML = `
    <div class="app-shell">
      <aside class="sidebar">
        <a class="brand" href="#" aria-label="Electrotech inicio">${logoMark()}<span class="brand-name">${state.brand}<small>PORTAL DE SERVICIO</small></span></a>
        <div class="workspace-label">ESPACIO DE TRABAJO <span>⌄</span></div>
        <nav class="primary-nav">${navItems.map(([label, ico]) => `<button class="nav-item ${page === label ? 'active' : ''}" data-page="${label}">${icon(ico, 19)}<span>${label}</span>${label === 'Servicios' ? `<b class="nav-count">${open.length}</b>` : label === 'Chats' && state.chats.reduce((total, thread) => total + (thread.adminUnread || 0), 0) ? `<b class="nav-count">${state.chats.reduce((total, thread) => total + (thread.adminUnread || 0), 0)}</b>` : ''}</button>`).join('')}</nav>
        <div class="nav-separator"></div><div class="workspace-label">PREFERENCIAS</div>
        <button class="nav-item ${page === 'Configuración' ? 'active' : ''}" data-page="Configuración">${icon('gear', 19)}<span>Configuración</span></button>
        <div class="sidebar-bottom"><div class="help-card"><span class="help-icon">✳</span><strong>¿Necesitas ayuda?</strong><p>Estamos aquí para ayudarte a crecer.</p><button data-action="help">Contactar soporte <span>↗</span></button></div><button class="profile-switch"><span class="avatar owner-avatar">A</span><span class="profile-meta"><strong>Administrador</strong><small>Cuenta principal</small></span>${icon('down', 16)}</button></div>
      </aside>
      <main class="main-area"><header class="topbar"><div class="breadcrumb">${state.brand}<span>/</span><strong>${page}</strong></div><div class="top-actions"><label class="search-box">${icon('search', 17)}<input id="global-search" placeholder="Buscar servicios..." value="${query}"><kbd>⌘ K</kbd></label><button class="icon-button notifications-button" data-action="notifications" aria-label="Notificaciones">${icon('bell', 19)}${unread ? `<i class="notification-dot"></i>` : ''}</button><span class="header-divider"></span><button class="avatar owner-avatar header-avatar" data-action="profile">A</button></div></header>
      <div class="page-content">${supabaseConfigured && authError ? `<div class="auth-feedback error">${escapeHtml(authError)}</div>` : ''}${page === 'Inicio' ? dashboard(open, completed, income) : page === 'Servicios' ? servicesPage(filtered) : page === 'Chats' ? chatPage() : page === 'Cotizaciones' ? quotesPage() : page === 'Finanzas' ? financePage(income, completed) : settingsPage()}</div><footer class="site-footer"><span>© ${new Date().getFullYear()} ${escapeHtml(state.brand)}</span>${socialLinks() ? `<nav class="footer-socials" aria-label="Redes sociales">${socialLinks()}</nav>` : ''}</footer></main>
      <nav class="mobile-nav">${[['Inicio','grid'],['Servicios','tools'],['Chats','chat'],['Configuración','gear']].map(([label, ico]) => `<button class="${page === label ? 'active' : ''}" data-page="${label}">${icon(ico, 20)}<span>${label}</span></button>`).join('')}</nav>
      <div class="floating-tools"><button class="floating-button" data-action="open-client-chat" aria-label="Abrir chat de soporte" title="Hablar con Electrotech">${icon('chat',19)}</button><div class="floating-preferences"><button class="floating-button" data-action="toggle-theme" aria-label="Cambiar modo oscuro" title="${state.theme === 'dark' ? 'Cambiar a modo claro' : 'Activar modo oscuro'}">${state.theme === 'dark' ? '☼' : '☾'}</button><button class="floating-button text-size-button" data-action="text-size" aria-label="Cambiar tamaño del texto" title="Texto ${textSizeLabel(state.textSize)}; pulsa para cambiar">A<span>↕</span></button></div></div>
      ${modal ? modalMarkup() : ''}<div class="toast" id="toast" role="status"></div>
    </div>`
  prepareScrollablePage()
  renderPageEcho()
  bind()
  if (modal === 'client-chat' || page === 'Chats') { const messages = document.querySelector('.chat-messages'); if (messages) messages.scrollTop = messages.scrollHeight }
}

function dashboard(open, completed, income) {
  const recent = [...state.services].sort((a, b) => b.created.localeCompare(a.created) || b.id.localeCompare(a.id)).slice(0, 4)
  return `<section class="page-heading"><div><div class="eyebrow">LUNES, 7 DE DICIEMBRE DE 2026</div><h1>Hola, administrador <span>✦</span></h1><p>Aquí tienes el resumen de tu negocio hoy.</p></div><button class="button primary" data-action="new-service">${icon('plus', 17)} Nueva solicitud</button></section>
  <section class="metrics-grid"><article class="metric-card"><div class="metric-top"><span>Servicios activos</span><span class="metric-icon blue">${icon('tools', 18)}</span></div><div class="metric-number">${String(open.length).padStart(2, '0')}<span class="metric-change positive">↑ 12%</span></div><div class="metric-foot">En comparación con el mes pasado</div><div class="sparkline blue-line"><i style="height:24%"></i><i style="height:37%"></i><i style="height:28%"></i><i style="height:50%"></i><i style="height:41%"></i><i style="height:69%"></i><i style="height:60%"></i><i style="height:83%"></i><i style="height:76%"></i><i style="height:100%"></i></div></article>
  <article class="metric-card"><div class="metric-top"><span>Por cotizar</span><span class="metric-icon amber">${icon('receipt', 18)}</span></div><div class="metric-number">${state.services.filter(x => x.status === 'Pendiente' || x.status === 'Esperando aprobación').length.toString().padStart(2, '0')}<span class="metric-caption">requieren atención</span></div><div class="metric-foot">Solicitudes esperando respuesta</div><div class="metric-progress"><div style="width:61%"></div></div><div class="progress-label"><span>Atención esta semana</span><strong>61%</strong></div></article>
  <article class="metric-card"><div class="metric-top"><span>Ingresos del mes</span><span class="metric-icon green">${icon('chart', 18)}</span></div><div class="metric-number money-number">${money(income)}<span class="metric-change positive">↑ 8.4%</span></div><div class="metric-foot">En comparación con el mes pasado</div><div class="sparkline green-line"><i style="height:30%"></i><i style="height:48%"></i><i style="height:40%"></i><i style="height:64%"></i><i style="height:56%"></i><i style="height:79%"></i><i style="height:69%"></i><i style="height:92%"></i><i style="height:81%"></i><i style="height:100%"></i></div></article>
  <article class="metric-card"><div class="metric-top"><span>Servicios completados</span><span class="metric-icon violet">${icon('check', 18)}</span></div><div class="metric-number">${String(completed.length).padStart(2, '0')}<span class="metric-change positive">↑ 4 este mes</span></div><div class="metric-foot">Este mes llevas un buen ritmo</div><div class="completion-dots"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div></article></section>
  <section class="content-card recent-card"><div class="card-heading"><div><h2>Solicitudes recientes</h2><p>Un vistazo a la actividad de tus servicios.</p></div><button class="text-button" data-page="Servicios">Ver todos ${icon('chevron', 16)}</button></div><div class="table-wrap"><table><thead><tr><th>SERVICIO</th><th>CLIENTE</th><th>ESTADO</th><th>FECHA</th><th>IMPORTE</th><th></th></tr></thead><tbody>${recent.map(serviceRow).join('')}</tbody></table></div><div class="table-footer"><span>Mostrando <strong>${recent.length}</strong> de <strong>${state.services.length}</strong> solicitudes</span><div class="pagination"><button disabled>‹</button><button class="page-number">1</button><button disabled>›</button></div></div></section>
  <section class="bottom-grid"><article class="content-card attention-card"><div class="mini-card-heading"><span class="metric-icon amber">${icon('clock', 17)}</span><div><h3>Requieren tu atención</h3><p>Tus próximas tareas pendientes.</p></div><button class="icon-button" data-page="Servicios">${icon('arrow', 17)}</button></div>${state.services.filter(item => ['Pendiente', 'Esperando aprobación'].includes(item.status)).slice(0, 2).map(item => `<div class="attention-item"><span class="attention-dot"></span><div><strong>${item.status === 'Pendiente' ? 'Revisar nueva solicitud' : 'Esperando respuesta del cliente'}</strong><small>${item.client} · ${item.service}</small></div><span class="attention-time">${item.status === 'Pendiente' ? '12 min' : '1 h'}</span></div>`).join('') || '<p class="empty-line">Todo está al día. ¡Buen trabajo!</p>'}</article>
  <article class="content-card quick-card"><div class="mini-card-heading"><span class="metric-icon blue">${icon('plus', 17)}</span><div><h3>Accesos rápidos</h3><p>Las acciones que más utilizas.</p></div></div><div class="quick-actions"><button data-action="new-service">${icon('tools', 17)}<span>Nueva solicitud</span>${icon('chevron', 15)}</button><button data-page="Cotizaciones">${icon('receipt', 17)}<span>Crear cotización</span>${icon('chevron', 15)}</button></div></article></section>`
}

function servicesPage(items) {
  return `<section class="page-heading"><div><div class="eyebrow">OPERACIONES</div><h1>Servicios</h1><p>Gestiona todas las solicitudes de reparación.</p></div><button class="button primary" data-action="new-service">${icon('plus', 17)} Nueva solicitud</button></section>
  <section class="content-card service-list-card"><div class="list-toolbar"><div class="filter-pills">${['Todos', 'Pendiente', 'En reparación', 'Esperando aprobación', 'Completado'].map(x => `<button class="filter-pill ${filter === x ? 'selected' : ''}" data-filter="${x}">${x}${x === 'Todos' ? `<span>${state.services.length}</span>` : ''}</button>`).join('')}</div><button class="button secondary small-button" data-action="filter">${icon('filter', 16)} Filtros</button></div><div class="table-wrap"><table><thead><tr><th>SERVICIO</th><th>CLIENTE</th><th>ESTADO</th><th>FECHA</th><th>IMPORTE</th><th></th></tr></thead><tbody>${items.length ? items.map(serviceRow).join('') : '<tr><td colspan="6"><div class="empty-state">No encontramos solicitudes con esos criterios.</div></td></tr>'}</tbody></table></div><div class="table-footer"><span>Mostrando <strong>${items.length}</strong> solicitudes</span><div class="pagination"><button disabled>‹</button><button class="page-number">1</button><button disabled>›</button></div></div></section>`
}

function quotesPage() {
  const quotes = state.services.filter(item => item.amount > 0)
  const defaultQuotes = quotes.filter(x => (x.currency || state.currency) === state.currency)
  return `<section class="page-heading"><div><div class="eyebrow">GESTIÓN COMERCIAL</div><h1>Cotizaciones</h1><p>Prepara y consulta los precios de tus servicios.</p></div><button class="button primary" data-action="new-quote">${icon('plus', 17)} Nueva cotización</button></section><section class="metrics-grid compact-metrics"><article class="metric-card"><div class="metric-top"><span>Enviadas</span><span class="metric-icon blue">${icon('receipt', 18)}</span></div><div class="metric-number">${quotes.length.toString().padStart(2, '0')}</div><div class="metric-foot">Cotizaciones registradas</div></article><article class="metric-card"><div class="metric-top"><span>Pendientes de aprobación</span><span class="metric-icon amber">${icon('clock', 18)}</span></div><div class="metric-number">${state.services.filter(x => x.status === 'Esperando aprobación').length.toString().padStart(2, '0')}</div><div class="metric-foot">Esperando respuesta del cliente</div></article><article class="metric-card"><div class="metric-top"><span>Aprobadas</span><span class="metric-icon green">${icon('check', 18)}</span></div><div class="metric-number">${state.services.filter(x => x.status === 'En reparación' || x.status === 'Completado').length.toString().padStart(2, '0')}</div><div class="metric-foot">Listas para ejecutar</div></article><article class="metric-card"><div class="metric-top"><span>Valor cotizado (${state.currency})</span><span class="metric-icon violet">${icon('chart', 18)}</span></div><div class="metric-number money-number">${money(defaultQuotes.reduce((s, x) => s + x.amount, 0), state.currency)}</div><div class="metric-foot">Total en tu moneda principal</div></article></section><section class="content-card recent-card"><div class="card-heading"><div><h2>Últimas cotizaciones</h2><p>Desglose de mano de obra y materiales por moneda de perfil.</p></div></div><div class="table-wrap"><table><thead><tr><th>SERVICIO</th><th>CLIENTE</th><th>ESTADO</th><th>MANO DE OBRA</th><th>MATERIALES</th><th>TOTAL</th></tr></thead><tbody>${quotes.map(x => `<tr data-open="${x.id}"><td><div class="service-name"><span class="device-icon">${icon('file', 17)}</span><div><strong>${x.service}</strong><small>${x.id}</small></div></div></td><td>${x.client}</td><td><span class="status ${statusClass(x.status)}"><i></i>${x.status}</span></td><td>${money(x.labor, x.currency)}</td><td>${money(x.materials, x.currency)}</td><td class="amount-cell">${money(x.amount, x.currency)}</td></tr>`).join('')}</tbody></table></div></section>`
}

function financePage(income, completed) {
  const completedInCurrency = completed.filter(x => (x.currency || state.currency) === state.currency)
  return `<section class="page-heading"><div><div class="eyebrow">RESUMEN FINANCIERO</div><h1>Finanzas</h1><p>Seguimiento de ingresos y servicios realizados.</p></div><button class="button secondary" data-action="export">${icon('file', 17)} Exportar resumen</button></section><section class="metrics-grid compact-metrics"><article class="metric-card"><div class="metric-top"><span>Ingresos registrados</span><span class="metric-icon green">${icon('chart', 18)}</span></div><div class="metric-number money-number">${money(income)}</div><div class="metric-foot">En moneda ${state.currency}</div></article><article class="metric-card"><div class="metric-top"><span>Servicios finalizados</span><span class="metric-icon violet">${icon('check', 18)}</span></div><div class="metric-number">${completed.length.toString().padStart(2, '0')}</div><div class="metric-foot">Historial disponible</div></article><article class="metric-card"><div class="metric-top"><span>Por cobrar</span><span class="metric-icon amber">${icon('receipt', 18)}</span></div><div class="metric-number money-number">${money(completedInCurrency.reduce((s, x) => s + x.amount, 0))}</div><div class="metric-foot">En moneda ${state.currency}</div></article><article class="metric-card"><div class="metric-top"><span>Ticket promedio</span><span class="metric-icon blue">${icon('chart', 18)}</span></div><div class="metric-number money-number">${money(completedInCurrency.length ? income / completedInCurrency.length : 0)}</div><div class="metric-foot">En moneda ${state.currency}</div></article></section><section class="content-card recent-card"><div class="card-heading"><div><h2>Historial de servicios</h2><p>Importes por cliente en la moneda de su perfil.</p></div><button class="text-button" data-page="Servicios">Ver servicios ${icon('chevron', 16)}</button></div><div class="table-wrap"><table><thead><tr><th>SERVICIO</th><th>CLIENTE</th><th>ESTADO</th><th>FECHA</th><th>IMPORTE</th><th>RECIBO</th></tr></thead><tbody>${completed.map(x => `<tr data-open="${x.id}"><td><div class="service-name"><span class="device-icon">${icon('tools', 17)}</span><div><strong>${x.service}</strong><small>${x.id}</small></div></div></td><td>${x.client}</td><td><span class="status complete"><i></i>Completado</span></td><td>${x.date}</td><td class="amount-cell">${money(x.amount, x.currency)}</td><td><button class="text-button" data-receipt="${x.id}">${icon('file', 16)} PDF</button></td></tr>`).join('')}</tbody></table></div></section>`
}

function settingsPage() {
  const socialInputs = [['instagram','Instagram','https://instagram.com/tu-cuenta'],['facebook','Facebook','https://facebook.com/tu-pagina'],['x','X','https://x.com/tu-cuenta']].map(([key,label,placeholder]) => `<label class=\"form-label social-setting-label\">${icon(`social-${key}`,17)} ${label}<input class=\"form-input\" id=\"social-${key}\" type=\"url\" inputmode=\"url\" placeholder=\"${placeholder}\" value=\"${escapeHtml(state.socials[key] || '')}\"></label>`).join('')
  return `<section class="page-heading"><div><div class="eyebrow">TU NEGOCIO</div><h1>Configuración</h1><p>Personaliza el portal que ven tus clientes.</p></div><button class="button primary" data-action="save-settings">${icon('check', 17)} Guardar cambios</button></section><section class="settings-grid"><article class="content-card settings-card"><div class="card-heading"><div><h2>Identidad de marca</h2><p>Estos cambios se reflejan en el portal de tus clientes.</p></div></div><label class="form-label">Nombre del negocio<input class="form-input" id="brand-input" value="${state.brand}" maxlength="28"></label><label class="form-label">Moneda principal<select class="form-input" id="currency-input">${currencyOptions.replace(`value="${state.currency}"`, `value="${state.currency}" selected`)}</select><small class="field-hint">La persona podrá elegir su moneda al registrarse. Se usa solo para mostrar importes; no convierte divisas.</small></label><label class="form-label">Logo de tu negocio<span class="logo-upload"><input type="file" id="logo-input" accept="image/png,image/jpeg,image/webp,image/svg+xml"><span>Elegir una imagen PNG, JPG, WebP o SVG (máx. 1 MB)</span></span></label><label class="form-label">Color principal<div class="color-picker-row"><input type="color" id="accent-input" value="${state.accent}"><span>Elige el color principal de botones y elementos.</span></div></label><div class="settings-separator"></div><h3 class="social-settings-title">Redes sociales</h3><p class="field-hint social-settings-hint">Agrega los enlaces que quieras mostrar en el pie del portal.</p>${socialInputs}<div class="settings-separator"></div><div class="preview-box">${logoMark()}<div><strong id="preview-brand">${state.brand}</strong><p>Vista previa de tu marca</p></div><span class="status complete"><i></i>Activo</span></div></article><article class="content-card settings-card"><div class="card-heading"><div><h2>Perfil de administrador</h2><p>Información de tu cuenta principal.</p></div></div><div class="admin-profile"><span class="avatar owner-avatar large-avatar">A</span><div><strong>${escapeHtml(authProfile?.full_name || authProfile?.company_name || 'Administrador principal')}</strong><span>${escapeHtml(authProfile?.phone || '')}</span></div></div><label class="form-label">Correo electrónico<input class="form-input" value="${escapeHtml(authSession?.user?.email || 'Cuenta de demostración')}" disabled></label><label class="form-label">Dominio del portal<div class="domain-field"><span>${state.brand.toLowerCase().replace(/\s/g, '')}.lat</span><span class="domain-badge">Vista previa</span></div></label><div class="notice-box">${supabaseConfigured ? 'Supabase está conectado. Los perfiles y las solicitudes de servicio usan la base central.' : 'Para activar el login y el registro reales, completa VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY en .env.local y ejecuta supabase/schema.sql.'}</div></article></section><section class="content-card appearance-card"><div><h2>Un portal para cada pantalla</h2><p>La interfaz se adapta automáticamente a móviles, tablets y escritorio. Tus clientes podrán instalarla en su dispositivo cuando activemos la versión PWA.</p></div><div class="device-preview"><span>▣</span><span>▯</span><span>▭</span></div></section>${botSettingsPage()}`
}

function botSettingsPage() {
  return `<section class="content-card bot-settings-card"><div class="card-heading"><div><h2>Asistente de respuestas automáticas</h2><p>Configura cuándo responde el bot y qué debe decir.</p></div><button class="button primary" data-action="save-bot">Guardar bot</button></div><div class="bot-settings-grid"><label class="form-label">Asistente<select class="form-input" id="bot-enabled"><option value="true" ${state.bot.enabled ? 'selected' : ''}>Activado</option><option value="false" ${!state.bot.enabled ? 'selected' : ''}>Desactivado</option></select></label><label class="form-label">Motor de respuesta<select class="form-input" id="bot-mode"><option value="rules" ${state.bot.mode === 'rules' ? 'selected' : ''}>Mis reglas automáticas</option><option value="gemini" ${state.bot.mode === 'gemini' ? 'selected' : ''}>IA de Gemini + reglas</option></select></label><label class="form-label full-span">Mensaje de bienvenida<textarea class="form-input" id="bot-welcome" rows="2">${escapeHtml(state.bot.welcome)}</textarea></label><label class="form-label full-span">Si ninguna regla coincide<textarea class="form-input" id="bot-fallback" rows="2">${escapeHtml(state.bot.fallback)}</textarea></label></div><div class="gemini-info"><span class="gemini-spark">✦</span><div><strong>Gemini se conecta desde el servidor</strong><p>Usa el modelo <input class="inline-model" id="bot-model" value="${escapeHtml(state.bot.model)}">. La clave API se guarda en GEMINI_API_KEY en el servidor; nunca se expone en el navegador.</p><small>${state.bot.mode === 'gemini' ? 'Modo Gemini seleccionado. Si el servidor aún no tiene clave, se aplican tus reglas como respaldo.' : 'Elige “IA de Gemini + reglas” para probar la conexión. Las reglas sirven como respaldo.'}</small><small>Al activar Gemini, el texto del chat y el servicio asociado se envían a Google para generar la respuesta.</small></div></div><div class="rules-heading"><div><strong>Reglas condicionales</strong><p>Si el mensaje contiene una de estas palabras, se envía la respuesta indicada.</p></div><button class="button secondary" data-action="add-bot-rule">${icon('plus', 15)} Añadir regla</button></div><div class="bot-rules">${state.bot.rules.map(rule => `<article class="bot-rule"><div class="rule-fields"><label class="form-label">Si contiene (separa palabras con coma)<input class="form-input" data-rule-condition="${escapeHtml(rule.id)}" value="${escapeHtml(rule.conditions)}" placeholder="precio, cotización"></label><label class="form-label">Respuesta<textarea class="form-input" data-rule-response="${escapeHtml(rule.id)}" rows="2" placeholder="Escribe la respuesta automática">${escapeHtml(rule.response)}</textarea></label></div><button class="icon-button remove-rule" data-remove-rule="${escapeHtml(rule.id)}" aria-label="Eliminar regla">${icon('x', 17)}</button></article>`).join('')}</div><div class="variable-hint"><strong>Variables disponibles:</strong> <code>{cliente}</code> <code>{servicio}</code> <code>{id}</code> <code>{estado}</code></div></section>`
}

function chatPage() {
  const thread = state.chats.find(item => item.id === activeChatId) || state.chats[0]
  const threadPanel = thread ? `<header class="conversation-header"><span class="avatar" style="--avatar:#e9edff">${escapeHtml(thread.initials)}</span><div><strong>${escapeHtml(thread.client)}</strong><small>${thread.serviceId ? `Servicio ${escapeHtml(thread.serviceId)}` : 'Cliente de Electrotech'}</small></div><span class="status ${state.bot.enabled ? 'complete' : 'pending'}"><i></i>${state.bot.enabled ? 'Bot activo' : 'Bot apagado'}</span></header><div class="chat-messages">${thread.messages.map(messageBubble).join('')}</div><form class="chat-composer" data-chat-form="admin"><input class="form-input" name="message" placeholder="Escribe una respuesta..." autocomplete="off" required><button class="button primary" type="submit" aria-label="Enviar mensaje">${icon('send', 17)}</button></form>` : '<div class="chat-empty">Cuando un cliente escriba, su conversación aparecerá aquí.</div>'
  return `<section class="page-heading"><div><div class="eyebrow">ATENCIÓN AL CLIENTE</div><h1>Chats</h1><p>Responde a tus clientes desde el portal.</p></div><button class="button secondary" data-action="open-client-chat">${icon('chat',16)} Vista de cliente</button></section><section class="chat-inbox content-card"><aside class="chat-list"><div class="chat-list-heading"><strong>Conversaciones</strong><span>${state.chats.length}</span></div>${state.chats.length ? state.chats.map(item => `<button class="conversation-item ${item.id === thread?.id ? 'selected' : ''}" data-chat-select="${escapeHtml(item.id)}"><span class="avatar" style="--avatar:#e9edff">${escapeHtml(item.initials)}</span><span class="conversation-summary"><strong>${escapeHtml(item.client)}</strong><small>${escapeHtml(item.messages.at(-1)?.text || 'Nueva conversación')}</small></span>${item.adminUnread ? `<i class="unread-count">${item.adminUnread}</i>` : ''}</button>`).join('') : '<p class="empty-line">Aún no hay conversaciones.</p>'}</aside><section class="conversation-panel">${threadPanel}</section></section>`
}

function messageBubble(message) {
  const sender = message.sender === 'client' ? 'client' : 'team'
  return `<div class="message-row ${sender}"><div class="message-bubble">${escapeHtml(message.text).replace(/\n/g,'<br>')}<small>${escapeHtml(message.time)}${message.sender === 'bot' ? ' · Asistente' : ''}</small></div></div>`
}

function clientChatModal() {
  let thread = state.chats.find(item => item.id === activeChatId) || state.chats[0]
  if (!thread) thread = { id: 'chat-client', client: 'Cliente', initials: 'C', messages: [] }
  const welcome = thread.messages.length ? '' : `<div class="chat-welcome">${escapeHtml(state.bot.welcome).replace(/\{cliente\}/g, escapeHtml(thread.client))}</div>`
  return `<div class="modal-backdrop chat-backdrop" data-dismiss><section class="modal-panel client-chat-panel" role="dialog"><header class="client-chat-header"><span class="chat-brand-icon">${logoMark()}</span><div><strong>Soporte ${escapeHtml(state.brand)}</strong><small>Normalmente respondemos pronto</small></div><button class="icon-button" data-action="close">${icon('x',18)}</button></header><div class="client-chat-context">Conversando como ${escapeHtml(thread.client)}${thread.serviceId ? ` · Servicio ${escapeHtml(thread.serviceId)}` : ''}</div><div class="chat-messages client-messages">${welcome}${thread.messages.map(messageBubble).join('')}</div><form class="chat-composer" data-chat-form="client"><input class="form-input" name="message" placeholder="Escribe tu mensaje..." autocomplete="off" required><button class="button primary" type="submit" aria-label="Enviar mensaje">${icon('send',17)}</button></form><div class="chat-powered">${state.bot.enabled ? 'Asistente automático disponible' : 'Te atenderá una persona del equipo'}</div></section></div>`
}

function modalMarkup() {
  if (modal === 'notifications') return `<div class="modal-backdrop" data-dismiss><section class="modal-panel notification-panel" role="dialog"><div class="modal-header"><div><h2>Notificaciones</h2><p>Selecciona una para ver el detalle de la solicitud.</p></div><button class="icon-button" data-action="close">${icon('x', 19)}</button></div><div class="notification-list">${state.notifications.map((n, i) => `<button class="notification-item ${n.unread ? 'unread' : ''}" data-notify="${n.serviceId || ''}" data-chat-notify="${n.chatId || ''}" type="button"><span class="notification-icon">${icon('bell', 17)}</span><span class="notification-copy"><strong>${escapeHtml(n.title)}</strong><span>${escapeHtml(n.description)}</span><small>${escapeHtml(n.time)}</small></span>${n.unread ? '<i class="mark-read"></i>' : ''}</button>`).join('')}</div><button class="button secondary full-button" data-action="mark-all">Marcar todo como leído</button></section></div>`
  if (modal === 'client-chat') return clientChatModal()
  const item = modal.startsWith('service:') ? state.services.find(x => x.id === modal.slice(8)) : null
  if (item) {
    const quoteMail = item.clientEmail ? `<a class="button secondary" href="mailto:${encodeURIComponent(item.clientEmail)}?subject=${encodeURIComponent(`Cotización ${item.id} · ${state.brand}`)}&body=${encodeURIComponent(`Hola ${item.client},

Cotización para ${item.service} (${item.id}).
Mano de obra: ${money(item.labor, item.currency)}
Materiales: ${money(item.materials, item.currency)}
Total: ${money(item.amount, item.currency)}

Saludos, ${state.brand}`)}">Preparar correo</a>` : ''
    return `<div class="modal-backdrop" data-dismiss><section class="modal-panel" role="dialog"><div class="modal-header"><div><div class="eyebrow">SOLICITUD ${item.id}</div><h2>${item.service}</h2><p>${escapeHtml(item.client)} · ${escapeHtml(item.device)}${item.clientEmail ? ` · ${escapeHtml(item.clientEmail)}` : ''}</p></div><button class="icon-button" data-action="close">${icon('x', 19)}</button></div><div class="detail-description">${item.description}</div><div class="detail-grid"><div><small>Urgencia</small><strong>${item.urgency}</strong></div><div><small>Fecha</small><strong>${item.date}</strong></div><div><small>Mano de obra</small><strong>${money(item.labor, item.currency)}</strong></div><div><small>Materiales</small><strong>${money(item.materials, item.currency)}</strong></div><div><small>Moneda del perfil</small><strong>${item.currency || state.currency}</strong></div><div><small>Total</small><strong>${money(item.amount, item.currency)}</strong></div>${item.clientEmail ? `<div><small>Correo del cliente</small><strong>${escapeHtml(item.clientEmail)}</strong></div>` : ''}${item.clientPhone ? `<div><small>Teléfono</small><strong>${escapeHtml(item.clientPhone)}</strong></div>` : ''}${item.clientAddress ? `<div><small>Dirección</small><strong>${escapeHtml(item.clientAddress)}</strong></div>` : ''}</div>${item.status === 'Pendiente' ? `<div class="decision-actions"><button class="button secondary deny-button" data-action="deny-service" data-id="${item.id}">Rechazar solicitud</button><button class="button primary" data-action="accept-service" data-id="${item.id}">${icon('check', 16)} Aceptar solicitud</button></div>` : ''}<label class="form-label">Estado del servicio<select class="form-input" id="edit-status">${['Pendiente', 'Esperando aprobación', 'En reparación', 'Completado', 'Rechazado'].map(s => `<option ${item.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label><div class="quote-fields"><label class="form-label">Mano de obra<input class="form-input" type="number" id="edit-labor" value="${item.labor}" min="0"></label><label class="form-label">Materiales<input class="form-input" type="number" id="edit-materials" value="${item.materials}" min="0"></label></div><div class="modal-actions">${quoteMail}<button class="button secondary" data-action="close">Cerrar</button><button class="button primary" data-action="update-service" data-id="${item.id}">Guardar cambios</button></div></section></div>`
  }
  if (modal === 'new-service' || modal === 'new-quote') return `<div class="modal-backdrop" data-dismiss><section class="modal-panel wide-modal" role="dialog"><div class="modal-header"><div><div class="eyebrow">${modal === 'new-quote' ? 'COTIZACIONES' : 'GESTIÓN DE SERVICIO'}</div><h2>${modal === 'new-quote' ? 'Crear cotización' : 'Nueva solicitud'}</h2><p>${modal === 'new-quote' ? 'Registra un presupuesto para un servicio.' : 'Añade una solicitud de reparación al portal.'}</p></div><button class="icon-button" data-action="close">${icon('x', 19)}</button></div><form id="service-form"><div class="form-grid"><label class="form-label">Nombre o empresa del cliente<input class="form-input" name="client" placeholder="Ej. María González" required></label><label class="form-label">Correo electrónico${modal === 'new-quote' ? '' : '<span class="optional-label">opcional</span>'}<input class="form-input" type="email" name="client_email" ${modal === 'new-quote' ? 'required' : ''} placeholder="cliente@correo.com"></label><label class="form-label">Moneda del perfil cliente<select class="form-input" name="currency">${currencyOptions.replace(`value="${state.currency}"`, `value="${state.currency}" selected`)}</select></label><label class="form-label">Tipo de servicio<input class="form-input" name="service" placeholder="Ej. Reparación de lavadora" required></label><label class="form-label">Equipo / modelo<input class="form-input" name="device" placeholder="Marca y modelo"></label><label class="form-label">Urgencia<select class="form-input" name="urgency"><option>Normal</option><option>Urgente</option><option>Programable</option></select></label>${modal === 'new-quote' ? `<label class="form-label">Mano de obra (${state.currency}) <input class="form-input" name="labor" type="number" min="0" step="0.01" required></label><label class="form-label">Materiales (${state.currency}) <input class="form-input" name="materials" type="number" min="0" step="0.01" required></label>` : ''}<label class="form-label full-span">Comentarios<textarea class="form-input" name="description" rows="3" placeholder="Describe el problema o trabajo que necesita..."></textarea></label><label class="form-label full-span">Fotografías <span class="upload-box">${icon('photo', 20)}<span>Añade fotos del equipo o la avería<small>La carga de fotos estará disponible al conectar el almacenamiento.</small></span><input type="file" accept="image/*" multiple disabled></span></label></div><div class="modal-actions"><button type="button" class="button secondary" data-action="close">Cancelar</button><button type="submit" class="button primary">${modal === 'new-quote' ? 'Crear cotización' : 'Crear solicitud'} ${icon('arrow', 16)}</button></div></form></section></div>`
  return `<div class="modal-backdrop" data-dismiss><section class="modal-panel" role="dialog"><div class="modal-header"><div><h2>Perfil de administrador</h2><p>Cuenta principal · ${state.brand}</p></div><button class="icon-button" data-action="close">${icon('x', 19)}</button></div><div class="admin-profile"><span class="avatar owner-avatar large-avatar">A</span><div><strong>${escapeHtml(authProfile?.full_name || 'Administrador principal')}</strong><span>${escapeHtml(authSession?.user?.email || 'Cuenta de demostración')}</span></div></div>${supabaseConfigured ? '<div class="modal-actions"><button class="button secondary" data-action="signout">Cerrar sesión</button></div>' : '<div class="notice-box">Esta es una cuenta de demostración local. El acceso real se activa al configurar Supabase.</div>'}</section></div>`
}

function bind() {
  document.querySelectorAll('[data-page]').forEach(el => el.addEventListener('click', () => { page = el.dataset.page; modal = ''; if(page==='Chats'){activeChatId ||= state.chats[0]?.id; const thread=state.chats.find(item=>item.id===activeChatId); if(thread)thread.adminUnread=0; save()} render() }))
  document.querySelectorAll('[data-filter]').forEach(el => el.addEventListener('click', () => { filter = el.dataset.filter; render() }))
  document.querySelectorAll('[data-open]').forEach(el => el.addEventListener('click', event => { if (!event.target.closest('.row-more')) { modal = `service:${el.dataset.open}`; render() } }))
  document.querySelectorAll('[data-action]').forEach(el => el.addEventListener('click', () => action(el.dataset.action, el.dataset.id)))
  document.querySelectorAll('[data-read]').forEach(el => el.addEventListener('click', () => { state.notifications[Number(el.dataset.read)].unread = false; save(); render() }))
  document.querySelectorAll('[data-notify]').forEach(el => el.addEventListener('click', () => { if(el.dataset.chatNotify)return; const note = state.notifications.find(n => n.serviceId === el.dataset.notify && n.unread); if (note) note.unread = false; const service = state.services.find(x => x.id === el.dataset.notify); save(); modal = service ? `service:${service.id}` : ''; render() }))
  document.querySelectorAll('[data-chat-notify]').forEach(el => el.addEventListener('click', () => { const note = state.notifications.find(n => n.chatId === el.dataset.chatNotify); if (note) note.unread = false; if (el.dataset.chatNotify) { activeChatId = el.dataset.chatNotify; page = 'Chats'; modal = ''; const thread = state.chats.find(item => item.id === activeChatId); if (thread) thread.adminUnread = 0; save(); render() } }))
  document.querySelectorAll('[data-chat-select]').forEach(el => el.addEventListener('click', () => { activeChatId = el.dataset.chatSelect; const thread = state.chats.find(item => item.id === activeChatId); if (thread) thread.adminUnread = 0; save(); render() }))
  document.querySelectorAll('[data-chat-form]').forEach(form => form.addEventListener('submit', event => sendChatMessage(event, form.dataset.chatForm)))
  document.querySelectorAll('[data-remove-rule]').forEach(button => button.addEventListener('click', () => { state.bot.rules = state.bot.rules.filter(rule => rule.id !== button.dataset.removeRule); save(); render() }))
  document.querySelectorAll('[data-receipt]').forEach(el => el.addEventListener('click', event => { event.stopPropagation(); receipt(state.services.find(x => x.id === el.dataset.receipt)) }))
  document.querySelectorAll('[data-dismiss]').forEach(el => el.addEventListener('click', event => { if (event.target === el) { modal = ''; render() } }))
  const search = document.querySelector('#global-search')
  search?.addEventListener('input', () => { query = search.value; if (page === 'Servicios') { const pos = search.selectionStart; render(); const field = document.querySelector('#global-search'); field.focus(); field.setSelectionRange(pos, pos) } })
  document.querySelector('#service-form')?.addEventListener('submit', async event => {
    event.preventDefault()
    const isQuote = modal === 'new-quote'
    const data = Object.fromEntries(new FormData(event.currentTarget))
    const service = { id: `ET-${2049 + state.services.length - 5}`, client: data.client.trim(), clientEmail: data.client_email?.trim() || '', initials: initials(data.client.trim()), service: data.service.trim(), device: data.device || 'Equipo por identificar', date: 'Ahora', created: new Date().toISOString().slice(0, 10), status: isQuote ? 'Esperando aprobación' : 'Pendiente', urgency: data.urgency, currency: data.currency || state.currency, amount: Number(data.labor || 0) + Number(data.materials || 0), labor: Number(data.labor || 0), materials: Number(data.materials || 0), description: data.description || 'Sin comentarios adicionales.', color: ['#f0eafa', '#e8f2ee', '#f8ece5', '#e7eefb'][state.services.length % 4] }
    if (supabaseConfigured && authProfile?.role === 'admin') {
      const { data: row, error } = await supabase.from('service_requests').insert({ client_name: service.client, client_email: service.clientEmail || null, service_type: service.service, device: service.device, urgency: service.urgency, description: service.description, status: service.status, currency: service.currency, labor: service.labor, materials: service.materials, client_id: null }).select('*').single()
      if (error) { showToast('No se pudo guardar en Supabase: ' + error.message); return }
      Object.assign(service, serviceFromRow(row)); remoteServices.unshift(service); state.services = remoteServices
    } else state.services.unshift(service)
    state.notifications.unshift({ title: isQuote ? 'Nueva cotización creada' : 'Nueva solicitud de servicio', description: `${service.client} · ${service.service}`, time: 'Ahora', unread: true, serviceId: service.id })
    save(); modal = ''; page = 'Servicios'; filter = 'Todos'; query = ''; render(); showToast(isQuote ? 'Cotización creada' : 'Solicitud creada')
  })
  document.querySelector('#brand-input')?.addEventListener('input', event => { const name = event.target.value || 'Electrotech'; document.querySelector('#preview-brand').textContent = name; document.querySelector('.brand-name').innerHTML = `${name}<small>PORTAL DE SERVICIO</small>` })
  document.querySelector('#accent-input')?.addEventListener('input', event => document.documentElement.style.setProperty('--accent', event.target.value))
  document.querySelector('#service-form [name="currency"]')?.addEventListener('change', event => { const currency = event.target.value; const labor = document.querySelector('#service-form [name="labor"]'); const materials = document.querySelector('#service-form [name="materials"]'); if (labor) labor.parentElement.childNodes[0].textContent = `Mano de obra (${currency}) `; if (materials) materials.parentElement.childNodes[0].textContent = `Materiales (${currency}) ` })
  document.querySelector('#logo-input')?.addEventListener('change', event => { const file = event.target.files?.[0]; if (!file) return; if (file.size > 1024 * 1024) { showToast('El logo debe pesar menos de 1 MB'); event.target.value = ''; return } const reader = new FileReader(); reader.onload = () => { state.logo = reader.result; save(); render(); showToast('Logo actualizado') }; reader.readAsDataURL(file) })
  document.addEventListener('keydown', onKey, { once: true })
}

async function action(name, id) {
  if (name === 'new-service') { modal = 'new-service'; render() }
  if (name === 'new-quote') { modal = 'new-quote'; render() }
  if (name === 'notifications') { modal = 'notifications'; render() }
  if (name === 'open-client-chat') { if (!state.chats.length) { const client='Cliente de prueba'; state.chats.push({id:`chat-${Date.now()}`,client,initials:'CP',messages:[],serviceId:'',adminUnread:0,clientUnread:0}) } activeChatId ||= state.chats[0].id; const thread=state.chats.find(item=>item.id===activeChatId); if(thread)thread.clientUnread=0; save(); modal = 'client-chat'; render() }
  if (name === 'close') { modal = ''; render() }
  if (name === 'profile') { modal = 'profile'; render() }
  if (name === 'signout') { await supabase?.auth.signOut(); authSession = null; authProfile = null; remoteServices = []; clientServices = []; modal = ''; render() }
  if (name === 'toggle-theme') { state.theme = state.theme === 'dark' ? 'light' : 'dark'; save(); render() }
  if (name === 'text-size') { const sizes = [1.25, 1.4, 1.6, 0.95]; const current = sizes.findIndex(size => Math.abs(size - state.textSize) < 0.02); state.textSize = sizes[(current + 1) % sizes.length]; save(); render(); showToast(`Texto ${textSizeLabel(state.textSize)}`) }
  if (name === 'mark-all') { state.notifications.forEach(n => n.unread = false); save(); render() }
  if (name === 'save-settings') { state.brand = document.querySelector('#brand-input').value.trim() || 'Electrotech'; state.accent = document.querySelector('#accent-input').value; state.currency = document.querySelector('#currency-input').value; state.socials = Object.fromEntries(['instagram','facebook','x'].map(key => [key, document.querySelector(`#social-${key}`).value.trim()])); save(); render(); showToast('Cambios guardados') }
  if (name === 'save-bot') { state.bot.enabled = document.querySelector('#bot-enabled').value === 'true'; state.bot.mode = document.querySelector('#bot-mode').value; state.bot.model = document.querySelector('#bot-model').value.trim() || 'gemini-3.8-flash'; state.bot.welcome = document.querySelector('#bot-welcome').value.trim(); state.bot.fallback = document.querySelector('#bot-fallback').value.trim(); state.bot.rules = state.bot.rules.map(rule => ({...rule, conditions: document.querySelector(`[data-rule-condition="${CSS.escape(rule.id)}"]`)?.value || '', response: document.querySelector(`[data-rule-response="${CSS.escape(rule.id)}"]`)?.value || ''})); save(); render(); showToast('Configuración del bot guardada') }
  if (name === 'add-bot-rule') { state.bot.rules.push({id:`rule-${Date.now()}`,conditions:'',response:''}); save(); render() }
  if (name === 'accept-service' || name === 'deny-service') { const item = state.services.find(x => x.id === id); if (item) { const previous = item.status; item.status = name === 'accept-service' ? 'En reparación' : 'Rechazado'; if (supabaseConfigured && item.dbId) { const { error } = await supabase.from('service_requests').update({ status: item.status, updated_at: new Date().toISOString() }).eq('id', item.dbId); if (error) { item.status = previous; showToast('No se pudo actualizar: ' + error.message); return } } state.notifications.unshift({ title: name === 'accept-service' ? 'Solicitud aceptada' : 'Solicitud rechazada', description: `${item.client} · ${item.service}`, time: 'Ahora', unread: true, serviceId: item.id }); save(); modal = ''; render(); showToast(name === 'accept-service' ? 'Solicitud aceptada' : 'Solicitud rechazada') } }
  if (name === 'update-service') { const item = state.services.find(x => x.id === id); const previous = { status:item.status, labor:item.labor, materials:item.materials }; item.status = document.querySelector('#edit-status').value; item.labor = Number(document.querySelector('#edit-labor').value || 0); item.materials = Number(document.querySelector('#edit-materials').value || 0); item.amount = item.labor + item.materials; if (supabaseConfigured && item.dbId) { const { error } = await supabase.from('service_requests').update({ status:item.status, labor:item.labor, materials:item.materials, updated_at:new Date().toISOString() }).eq('id', item.dbId); if (error) { Object.assign(item, previous); item.amount = item.labor + item.materials; showToast('No se pudo guardar: ' + error.message); return } } state.notifications.unshift({ title: 'Servicio actualizado', description: `${item.id} · ${item.status}`, time: 'Ahora', unread: true, serviceId: item.id }); save(); modal = ''; render(); showToast('Servicio actualizado') }
  if (name === 'filter') showToast('Usa las pestañas para filtrar por estado')
  if (name === 'export') showToast('El resumen estará disponible próximamente')
  if (name === 'help') showToast('Escríbenos a soporte@electrotech.lat')
}

function clockLabel() { return new Intl.DateTimeFormat('es', {hour:'2-digit',minute:'2-digit'}).format(new Date()) }
function fillChatVariables(text, thread) { const service = state.services.find(item => item.id === thread.serviceId); return String(text || '').replaceAll('{cliente}',thread.client || 'cliente').replaceAll('{servicio}',service?.service || 'tu servicio').replaceAll('{id}',service?.id || 'sin asignar').replaceAll('{estado}',service?.status || 'pendiente') }
function ruleReply(thread, text) { const lower=String(text).toLocaleLowerCase('es'); const rule=state.bot.rules.find(item=>item.conditions.split(/[,;\n]/).map(word=>word.trim().toLocaleLowerCase('es')).filter(Boolean).some(word=>lower.includes(word))); return rule ? fillChatVariables(rule.response,thread) : null }
async function generateChatReply(thread, userText) {
  if (!state.bot.enabled) return null
  if (state.bot.mode === 'gemini') {
    try { const response=await fetch('/api/chat/gemini',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:state.bot.model,brand:state.brand,client:thread.client,service:state.services.find(item=>item.id===thread.serviceId)?.service || '',messages:thread.messages.slice(-12).map(message=>({role:message.sender==='client'?'user':'model',text:message.text}))})}); if(response.ok){const result=await response.json();if(result.text)return result.text} } catch {}
  }
  return ruleReply(thread,userText) || fillChatVariables(state.bot.fallback,thread)
}
async function sendChatMessage(event, sender) {
  event.preventDefault()
  const form=event.currentTarget, input=form.elements.message, text=input.value.trim()
  if(!text)return
  let thread=state.chats.find(item=>item.id===activeChatId)
  if(!thread)return
  thread.messages.push({sender:sender==='client'?'client':'admin',text,time:clockLabel()});thread.updated='Ahora'
  if(sender==='client') { thread.adminUnread=(thread.adminUnread||0)+1; state.notifications.unshift({title:'Nuevo mensaje de cliente',description:`${thread.client}: ${text.slice(0,90)}`,time:'Ahora',unread:true,chatId:thread.id}) }
  else thread.clientUnread=(thread.clientUnread||0)+1
  save();render()
  if(sender==='client'&&state.bot.enabled){const reply=await generateChatReply(thread,text);if(reply){thread.messages.push({sender:'bot',text:reply,time:clockLabel()});thread.updated='Ahora';save();render()}}
}

function textSizeLabel(size) { return size >= 1.5 ? 'muy grande' : size >= 1.35 ? 'grande' : size < 1 ? 'pequeño' : 'normal' }

function onKey(event) { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); document.querySelector('#global-search')?.focus() } else if (event.key === 'Escape' && modal) { modal = ''; render() } document.addEventListener('keydown', onKey, { once: true }) }
function showToast(message) { const el = document.querySelector('#toast'); if (!el) return; el.textContent = message; el.classList.add('visible'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('visible'), 2600) }
function receipt(item) { const win = window.open('', '_blank'); if (!win) return showToast('Permite ventanas emergentes para descargar el recibo.'); win.document.write(`<html lang="es"><head><title>Recibo ${item.id}</title><style>body{font:15px Arial,sans-serif;color:#222;max-width:680px;margin:56px auto;padding:32px}.brand{color:#405cf5;font-size:25px;font-weight:bold}.muted{color:#777}.line{display:flex;justify-content:space-between;border-bottom:1px solid #ddd;padding:14px 0}.total{font-size:21px;font-weight:bold}button{background:#405cf5;color:white;border:0;padding:12px 18px;border-radius:8px;cursor:pointer}@media print{button{display:none}}</style></head><body><div class="brand">${state.logo ? `<img src="${state.logo}" style="max-width:70px;max-height:70px;vertical-align:middle">` : ''} ${state.brand}</div><p class="muted">COMPROBANTE DE SERVICIO · ${item.id}</p><h1>Recibo de servicio</h1><p>Cliente: ${item.client}</p><p>Servicio: ${item.service}</p><p>Equipo: ${item.device}</p><p>Fecha: ${item.date}</p><div class="line"><span>Mano de obra</span><span>${money(item.labor, item.currency)}</span></div><div class="line"><span>Materiales</span><span>${money(item.materials, item.currency)}</span></div><div class="line total"><span>Total</span><span>${money(item.amount, item.currency)}</span></div><p class="muted">Gracias por confiar en ${state.brand}.</p><button onclick="window.print()">Imprimir / Guardar PDF</button></body></html>`); win.document.close() }

render()
void initializeSupabaseAuth()

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}




