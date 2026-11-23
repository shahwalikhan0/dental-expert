/**
 * A medicine's dose in the notation prescriptions are read in in Pakistan:
 * "1+1+1 / 5 days" is one tablet in the morning, one in the afternoon and one
 * at night, for five days. Pharmacists and patients read this at a glance;
 * "500mg — TDS — 5 days" they have to translate.
 *
 * Worked out from the line's own free text (dosage, frequency, duration and
 * timing), so it is shown beside the English, never instead of it. When the
 * frequency is not one this understands (weekly, a single dose, a taper, a
 * range like "1-2 tablets") there is no notation and the English stands alone:
 * a wrong "1+0+1" on a prescription is worse than none.
 *
 * Nothing here touches the database, so the browser can import it.
 */

export interface DoseLine {
  dosage: string | null | undefined
  frequency: string | null | undefined
  duration: string | null | undefined
  /** "At bedtime", "Morning": where a once-a-day dose goes. */
  timing?: string | null
}

const AMOUNT =
  '(\\d+(?:\\.\\d+)?\\s*[½¼¾]|\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:\\.\\d+)?|[½¼¾]|half|quarter|one|two|three|four)'

/** What a dose is counted in. A strength (500mg, 10ml) is not one of these. */
const COUNT_UNIT =
  '(?:tab(?:let)?s?|cap(?:sule)?s?|pills?|puffs?|drops?|sachets?|lozenges?|sprays?|suppositor(?:y|ies)|applications?|tsp|teaspoons?|tbsp|tablespoons?|spoons?|scoops?|measures?)\\b'

const WORD_NUMBERS: Record<string, number> = {
  half: 0.5,
  quarter: 0.25,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
}

const FRACTION_CHARS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75 }

function amountValue(raw: string): number | null {
  const text = raw.trim()
  if (text in WORD_NUMBERS) return WORD_NUMBERS[text]
  const mixed = /^(\d+)\s+(\d+)\/(\d+)$/.exec(text)
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3])
  const fraction = /^(\d+)\/(\d+)$/.exec(text)
  if (fraction) return Number(fraction[2]) === 0 ? null : Number(fraction[1]) / Number(fraction[2])
  const withChar = /^(\d+(?:\.\d+)?)?\s*([½¼¾])$/.exec(text)
  if (withChar) return Number(withChar[1] ?? 0) + FRACTION_CHARS[withChar[2]]
  const n = Number(text)
  return Number.isFinite(n) ? n : null
}

/** 0.5 → "½", 1.5 → "1½", 2 → "2". */
function formatAmount(n: number): string {
  const whole = Math.floor(n)
  const part = Math.round((n - whole) * 100) / 100
  const char = Object.entries(FRACTION_CHARS).find(([, value]) => value === part)?.[0]
  if (part === 0) return String(whole)
  if (char) return whole === 0 ? char : `${whole}${char}`
  return String(Math.round(n * 100) / 100)
}

function normalise(text: string | null | undefined): string {
  return (text ?? '').toLowerCase().replace(/\./g, '').replace(/\s+/g, ' ').trim()
}

/**
 * How many units one dose is: "2 tablets" → 2, "½ tab" → ½, a strength like
 * "500mg" → 1 (one of whatever the medicine comes as). Null for a range,
 * "1-2 tablets", which no single figure says.
 */
function unitsPerDose(dosage: string): number | null {
  const d = normalise(dosage)
  if (!d) return 1
  const range = new RegExp(
    `(?:^|\\s)${AMOUNT}\\s*(?:-|–|to|or)\\s*${AMOUNT}\\s*(?:${COUNT_UNIT}|$)`
  )
  if (range.test(d)) return null
  const counted = new RegExp(`(?:^|\\s)${AMOUNT}\\s*${COUNT_UNIT}`).exec(d)
  if (counted) return amountValue(counted[1])
  // A bare number is a count of tablets when it is a small one; "10" alone is
  // more likely a strength someone left the unit off.
  const bare = new RegExp(`^${AMOUNT}$`).exec(d)
  if (bare) {
    const n = amountValue(bare[1])
    if (n !== null && n > 0 && n <= 4) return n
  }
  return 1
}

const TIMES_A_DAY: [RegExp, number][] = [
  [/\b(qid|qds|four times|4 times|4 ?x)\b/, 4],
  [/\b(tds|tid|three times|thrice|3 times|3 ?x)\b/, 3],
  [/\b(bd|bid|twice|two times|2 times|2 ?x)\b/, 2],
  [/\b([1-4]) ?(?:times )?(?:a|per|\/|in a) ?day\b/, -1],
  [/\b(od|qd|once|one time|1 time|1 ?x|daily|a day|per day|every day)\b/, 1],
]

/**
 * Morning, afternoon, night. A once-a-day dose goes where the frequency or
 * the timing puts it ("at night", "at bedtime"), in the morning otherwise.
 */
function slotsFor(timesADay: number, cues: string): number[] {
  if (timesADay === 4) return [1, 1, 1, 1]
  if (timesADay === 3) return [1, 1, 1]
  if (timesADay === 2) return [1, 0, 1]
  if (/\b(hs|nocte|night|bedtime|bed time|evening|dinner|supper)\b/.test(cues)) return [0, 0, 1]
  if (/\b(afternoon|lunch|noon)\b/.test(cues)) return [0, 1, 0]
  return [1, 0, 0]
}

type Schedule = { slots: number[]; counted: boolean } | 'sos' | null

function schedule(frequency: string, timing: string): Schedule {
  const f = normalise(frequency)
  if (!f) return null
  const cues = `${f} ${normalise(timing)}`

  // Already written in this notation: "1+0+1", "1-1-1".
  const written = new RegExp(`^${AMOUNT}(?:\\s*[+-]\\s*${AMOUNT}){2,3}$`).exec(f)
  if (written) {
    const slots = f.split(/\s*[+-]\s*/).map(amountValue)
    if (slots.every((n): n is number => n !== null)) return { slots, counted: true }
  }

  // Not a daily dose: no morning-afternoon-night says it.
  if (
    /\b(week|weekly|month|monthly|fortnight|alternate|other day|every \d+ days|stat|single dose|once only|one dose)\b/.test(
      f
    )
  ) {
    return null
  }

  if (
    /\b(sos|prn|as needed|when needed|if needed|as required|when required|if required|on demand|if pain|in pain|for pain)\b/.test(
      f
    )
  ) {
    return 'sos'
  }

  const hourly = /\b(?:every|q) ?(\d+) ?(?:h|hr|hrs|hours?|hourly)\b|\b(\d+) ?hourly\b/.exec(f)
  if (hourly) {
    const perDay = 24 / Number(hourly[1] ?? hourly[2])
    return [1, 2, 3, 4].includes(perDay) ? { slots: slotsFor(perDay, cues), counted: false } : null
  }

  for (const [pattern, times] of TIMES_A_DAY) {
    const match = pattern.exec(f)
    if (match) {
      return { slots: slotsFor(times === -1 ? Number(match[1]) : times, cues), counted: false }
    }
  }

  // Only when: "at night", "every morning", "morning and night".
  const morning = /\b(morning|mane|breakfast)\b/.test(f)
  const night = /\b(hs|nocte|night|bedtime|bed time|evening)\b/.test(f)
  if (morning && night) return { slots: [1, 0, 1], counted: false }
  if (night) return { slots: [0, 0, 1], counted: false }
  if (morning) return { slots: [1, 0, 0], counted: false }
  return null
}

/** "5 days", "1 week". Null when the duration gives no number of days. */
function durationText(duration: string): string | null {
  const d = normalise(duration)
  if (!d) return null
  if (/^\d+$/.test(d)) return Number(d) === 1 ? '1 day' : `${d} days`
  const match =
    /\b(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten) ?(d|days?|w|wks?|weeks?|m|months?)\b/.exec(
      d
    )
  if (!match) return null
  const n = amountValue(match[1])
  if (n === null || n <= 0) return null
  const unit = match[2].startsWith('d') ? 'day' : match[2].startsWith('w') ? 'week' : 'month'
  return `${formatAmount(n)} ${unit}${n === 1 ? '' : 's'}`
}

/**
 * The line in Pakistani notation, e.g. "1+1+1 / 5 days", "½+0+½ / 3 days",
 * "0+0+1", "SOS / 3 days"; or null when its frequency cannot be read, so the
 * English is shown alone.
 */
export function dosageNotation(line: DoseLine): string | null {
  const plan = schedule(line.frequency ?? '', line.timing ?? '')
  if (!plan) return null
  const units = unitsPerDose(line.dosage ?? '')
  if (units === null) return null
  const days = durationText(line.duration ?? '')
  const dose =
    plan === 'sos'
      ? units === 1
        ? 'SOS'
        : `${formatAmount(units)} SOS`
      : plan.slots.map((n) => formatAmount(plan.counted ? n : n * units)).join('+')
  return days ? `${dose} / ${days}` : dose
}
