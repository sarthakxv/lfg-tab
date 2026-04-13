// newtab.js — state machine and all UI logic for LFG new tab

let timerInterval = null

// ─── Init ────────────────────────────────────────────────────────────────────

async function init() {
  const data = await getAll()
  const state = determineState(data)
  showState(state, data)
}

function determineState(data) {
  const today = getToday()
  if (!data.dailyCard || data.dailyCard.date !== today) return 'GATE'
  const sessions = data.sessions || []
  const active = sessions.find(s => s.date === today && s.endedAt === null)
  if (active) return 'ACTIVE'
  return 'READY'
}

function showState(state, data) {
  document.querySelectorAll('.state').forEach(el => el.classList.add('hidden'))
  document.getElementById('weekly-modal').classList.add('hidden')

  if (state === 'GATE') renderGate(data)
  else if (state === 'READY') renderReady(data)
  else if (state === 'ACTIVE') renderActive(data)
}

// ─── GATE ────────────────────────────────────────────────────────────────────

function renderGate(data) {
  const section = document.getElementById('gate')
  section.classList.remove('hidden')

  const primaryInput = document.getElementById('gate-primary')
  const backupInput = document.getElementById('gate-backup')
  const submitBtn = document.getElementById('gate-submit')

  const today = getToday()
  const hasCardToday = data.dailyCard && data.dailyCard.date === today

  if (hasCardToday) {
    primaryInput.value = data.dailyCard.primary
    backupInput.value = data.dailyCard.backup || ''
  } else {
    primaryInput.value = ''
    backupInput.value = ''
  }

  // Enable/disable submit based on primary value
  submitBtn.disabled = primaryInput.value.trim() === ''

  primaryInput.oninput = () => {
    submitBtn.disabled = primaryInput.value.trim() === ''
  }

  const handleEnter = (e) => {
    if (e.key === 'Enter' && primaryInput.value.trim() !== '') {
      submitGate(primaryInput.value.trim(), backupInput.value.trim())
    }
  }

  primaryInput.onkeydown = handleEnter
  backupInput.onkeydown = handleEnter

  submitBtn.onclick = () => {
    if (primaryInput.value.trim() !== '') {
      submitGate(primaryInput.value.trim(), backupInput.value.trim())
    }
  }

  primaryInput.focus()
}

async function submitGate(primary, backup) {
  await setDailyCard(primary, backup)
  const data = await getAll()
  showState('READY', data)
}

// ─── READY ───────────────────────────────────────────────────────────────────

function renderReady(data) {
  const section = document.getElementById('ready')
  section.classList.remove('hidden')

  document.getElementById('ready-primary').textContent = data.dailyCard.primary
  document.getElementById('ready-backup').textContent = data.dailyCard.backup || ''

  document.getElementById('ready-start').onclick = async () => {
    await startSession()
    const freshData = await getAll()
    showState('ACTIVE', freshData)
  }

  document.getElementById('edit-card').onclick = async () => {
    const freshData = await getAll()
    showState('GATE', freshData)
  }

  const historyPanel = document.getElementById('history-panel')
  document.getElementById('view-history').onclick = () => {
    historyPanel.classList.toggle('hidden')
    if (!historyPanel.classList.contains('hidden')) {
      renderHistory(data.sessions || [], historyPanel)
    }
  }

  renderWeeklyBetsDisplay(data)
}

function renderHistory(sessions, panel) {
  // Clear previous content
  while (panel.firstChild) {
    panel.removeChild(panel.firstChild)
  }

  const today = getToday()
  const todaySessions = sessions.filter(s => s.date === today)

  if (todaySessions.length === 0) {
    const msg = document.createElement('div')
    msg.textContent = 'no sessions today'
    panel.appendChild(msg)
    return
  }

  todaySessions.forEach(s => {
    const row = document.createElement('div')
    row.className = 'history-entry'

    const startEl = document.createElement('span')
    startEl.className = 'history-start'
    startEl.textContent = formatTime(s.startedAt)

    const sep = document.createElement('span')
    sep.textContent = ' — '

    const endEl = document.createElement('span')
    endEl.className = 'history-end'
    endEl.textContent = s.endedAt ? formatTime(s.endedAt) : 'active'

    const durEl = document.createElement('span')
    durEl.className = 'history-duration'
    const durationMs = s.endedAt ? (s.endedAt - s.startedAt) : (Date.now() - s.startedAt)
    durEl.textContent = ' (' + formatElapsed(durationMs) + ')'

    row.appendChild(startEl)
    row.appendChild(sep)
    row.appendChild(endEl)
    row.appendChild(durEl)
    panel.appendChild(row)
  })
}

function formatTime(ts) {
  const d = new Date(ts)
  return String(d.getHours()).padStart(2, '0') + ':' +
    String(d.getMinutes()).padStart(2, '0')
}

async function renderWeeklyBetsDisplay(data) {
  const display = document.getElementById('weekly-bets-display')
  const toggle = document.getElementById('weekly-bets-toggle')

  // Clear previous content
  while (display.firstChild) {
    display.removeChild(display.firstChild)
  }

  // Set the ontoggle handler
  toggle.ontoggle = async () => {
    if (toggle.open && await isNewWeek()) {
      toggle.open = false
      openWeeklyModal(data)
    }
  }

  const weeklyBets = data.weeklyBets
  const thisMonday = getThisWeekMonday()
  const hasCurrentBets = weeklyBets && weeklyBets.weekOf === thisMonday &&
    weeklyBets.bets && weeklyBets.bets.length > 0

  if (hasCurrentBets) {
    weeklyBets.bets.forEach(bet => {
      if (!bet) return
      const row = document.createElement('div')
      row.className = 'bet-row'

      const areaEl = document.createElement('span')
      areaEl.className = 'bet-area'
      areaEl.textContent = bet.area || ''

      const textEl = document.createElement('span')
      textEl.className = 'bet-text'
      textEl.textContent = bet.bet || ''

      row.appendChild(areaEl)
      row.appendChild(textEl)
      display.appendChild(row)
    })
  } else {
    const msg = document.createElement('div')
    msg.textContent = 'not set'
    display.appendChild(msg)
  }
}

// ─── ACTIVE ──────────────────────────────────────────────────────────────────

function renderActive(data) {
  const section = document.getElementById('active')
  section.classList.remove('hidden')

  document.getElementById('active-primary').textContent = data.dailyCard.primary
  document.getElementById('active-backup').textContent = data.dailyCard.backup || ''

  const today = getToday()
  const sessions = data.sessions || []
  const active = sessions.find(s => s.date === today && s.endedAt === null)

  if (active) {
    startTimer(active.startedAt)
  }

  document.getElementById('active-end').onclick = async () => {
    stopTimer()
    await endSession()
    const freshData = await getAll()
    showState('READY', freshData)
  }
}

// ─── Timer ───────────────────────────────────────────────────────────────────

function startTimer(startedAt) {
  stopTimer()
  const timerEl = document.getElementById('timer')
  const update = () => {
    timerEl.textContent = formatElapsed(Date.now() - startedAt)
  }
  update()
  timerInterval = setInterval(update, 1000)
}

function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval)
    timerInterval = null
  }
}

function formatElapsed(ms) {
  const s = Math.floor(ms / 1000)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  return [h, m, sec].map(n => String(n).padStart(2, '0')).join(':')
}

// ─── WEEKLY MODAL ────────────────────────────────────────────────────────────

function openWeeklyModal(data) {
  const modal = document.getElementById('weekly-modal')
  modal.classList.remove('hidden')

  const form = document.getElementById('bets-form')

  // Clear previous content
  while (form.firstChild) {
    form.removeChild(form.firstChild)
  }

  const thisMonday = getThisWeekMonday()
  const existingBets = (data.weeklyBets && data.weeklyBets.weekOf === thisMonday)
    ? data.weeklyBets.bets
    : []

  // Build 3 bet input rows
  for (let i = 0; i < 3; i++) {
    const row = document.createElement('div')
    row.className = 'bet-input-row'

    const areaInput = document.createElement('input')
    areaInput.id = 'bet-area-' + i
    areaInput.type = 'text'
    areaInput.placeholder = 'area'

    const betInput = document.createElement('input')
    betInput.id = 'bet-bet-' + i
    betInput.type = 'text'
    betInput.placeholder = "what's the bet?"

    if (existingBets && existingBets[i]) {
      areaInput.value = existingBets[i].area || ''
      betInput.value = existingBets[i].bet || ''
    }

    row.appendChild(areaInput)
    row.appendChild(betInput)
    form.appendChild(row)
  }

  // Escape key handler (named for cleanup)
  const handleEscape = (e) => {
    if (e.key === 'Escape') {
      modal.classList.add('hidden')
      document.removeEventListener('keydown', handleEscape)
    }
  }
  document.addEventListener('keydown', handleEscape)

  document.getElementById('weekly-save').onclick = async () => {
    const bets = []
    for (let i = 0; i < 3; i++) {
      const area = document.getElementById('bet-area-' + i).value.trim()
      const bet = document.getElementById('bet-bet-' + i).value.trim()
      bets.push({ area, bet })
    }
    await setWeeklyBets(bets)
    modal.classList.add('hidden')
    document.removeEventListener('keydown', handleEscape)
    const freshData = await getAll()
    showState('READY', freshData)
  }

  document.getElementById('weekly-dismiss').onclick = () => {
    modal.classList.add('hidden')
    document.removeEventListener('keydown', handleEscape)
  }
}

// ─── Bootstrap ───────────────────────────────────────────────────────────────

init()
