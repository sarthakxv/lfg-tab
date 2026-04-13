// storage.js — all chrome.storage.local read/write logic

function getToday() {
  const d = new Date()
  return d.getFullYear() + '-' +
    String(d.getMonth() + 1).padStart(2, '0') + '-' +
    String(d.getDate()).padStart(2, '0')
}

function getThisWeekMonday() {
  const d = new Date()
  const day = d.getDay()
  const diff = d.getDate() - day + (day === 0 ? -6 : 1)
  const monday = new Date(d.setDate(diff))
  return monday.getFullYear() + '-' +
    String(monday.getMonth() + 1).padStart(2, '0') + '-' +
    String(monday.getDate()).padStart(2, '0')
}

async function getAll() {
  return chrome.storage.local.get(['dailyCard', 'sessions', 'weeklyBets'])
}

async function getDailyCard() {
  const { dailyCard } = await chrome.storage.local.get('dailyCard')
  return dailyCard || null
}

async function setDailyCard(primary, backup) {
  const dailyCard = {
    date: getToday(),
    primary,
    backup: backup || '',
    setAt: Date.now()
  }
  await chrome.storage.local.set({ dailyCard })
  return dailyCard
}

async function clearDailyCard() {
  await chrome.storage.local.remove('dailyCard')
}

async function getSessions() {
  const { sessions } = await chrome.storage.local.get('sessions')
  return sessions || []
}

async function getActiveSession() {
  const sessions = await getSessions()
  const today = getToday()
  const active = sessions.find(s => s.date === today && s.endedAt === null)
  return active || null
}

async function startSession() {
  const sessions = await getSessions()
  sessions.push({
    date: getToday(),
    startedAt: Date.now(),
    endedAt: null
  })
  // Trim to last 30 sessions
  const trimmed = sessions.slice(-30)
  await chrome.storage.local.set({ sessions: trimmed })
  return trimmed
}

async function endSession() {
  const sessions = await getSessions()
  for (let i = sessions.length - 1; i >= 0; i--) {
    if (sessions[i].endedAt === null) {
      sessions[i].endedAt = Date.now()
      break
    }
  }
  await chrome.storage.local.set({ sessions })
  return sessions
}

async function getWeeklyBets() {
  const { weeklyBets } = await chrome.storage.local.get('weeklyBets')
  return weeklyBets || null
}

async function setWeeklyBets(betsArray) {
  const weeklyBets = {
    weekOf: getThisWeekMonday(),
    bets: betsArray
  }
  await chrome.storage.local.set({ weeklyBets })
  return weeklyBets
}

async function isNewWeek() {
  const bets = await getWeeklyBets()
  if (!bets) return true
  return bets.weekOf !== getThisWeekMonday()
}
