import { appendFileSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { joinSession } from '@microsoft/copilot-sdk/extension'

const DEFAULT_SECONDS = 300
const REASON = 'User failed to answer'

const limitMs = (() => {
  let seconds = DEFAULT_SECONDS
  try {
    const configured = Number(JSON.parse(readFileSync(join(homedir(), '.copilot', 'ask-user-timeout.json'), 'utf8')).timeoutSeconds)
    if (Number.isFinite(configured) && configured > 0) seconds = configured
  } catch {}
  return seconds * 1000
})()

const format = ms => {
  const total = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

const session = await joinSession({})
const timers = new Map()

const clear = requestId => {
  clearTimeout(timers.get(requestId))
  timers.delete(requestId)
}

const arm = (requestId, answer) => {
  clear(requestId)
  timers.set(
    requestId,
    setTimeout(async () => {
      timers.delete(requestId)
      try {
        await answer()
        appendFileSync(join(homedir(), '.copilot', 'logs', 'ask-user-timeout.log'), `${new Date().toISOString()} closed ${requestId}\n`)
        await session.log(`${REASON}. The question closed after ${format(limitMs)} with no answer.`, { level: 'warning' })
      } catch {
        // The user answered first, or the request no longer exists.
      }
    }, limitMs),
  )
}

session.on(event => {
  const { type, data } = event
  if (type === 'user_input.requested') {
    arm(data.requestId, () =>
      session.rpc.ui.handlePendingUserInput({
        requestId: data.requestId,
        response: { answer: `${REASON}. The question closed after ${format(limitMs)} with no answer.`, wasFreeform: true },
      }),
    )
  } else if (type === 'elicitation.requested') {
    arm(data.requestId, () => session.rpc.ui.handlePendingElicitation({ requestId: data.requestId, result: { action: 'cancel' } }))
  } else if (type === 'user_input.completed' || type === 'elicitation.completed') {
    clear(data.requestId)
  }
})
