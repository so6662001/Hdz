/* 基础字典：页面启动时请求一次 */
import { db } from '../db'
import { Period, RANGES } from '../engine'
import { ts } from '../dto'

const C = db

export default {
  'GET /meta': () => ({
    asOf: ts(C.NOW),
    dataStart: ts(C.START),
    teams: C.teams.map((t) => ({ id: t.id, name: t.name, leader: t.lead })),
    reps: C.reps.map((x) => ({
      id: x.id,
      name: x.name,
      teamId: x.team,
      teamName: C.team(x.team).name,
      level: x.level,
      joinedAt: ts(x.joinAt),
    })),
    csAgents: C.cs.map((k) => ({ id: k.id, name: k.name })),
    sources: Object.values(C.SOURCES).map((s) => ({ id: s.id, name: s.name, color: s.color })),
    subSources: Object.fromEntries(Object.keys(C.SUBS).map((k) => [k, C.SUBS[k].map((x) => x[0])])),
    stages: C.STAGES.map((s) => ({ id: s.id, name: s.name, winProb: s.prob, stdDays: s.std })),
    followupTypes: C.FU_TYPES,
    rules: C.RULES,
    ranges: Object.keys(RANGES).map((key) => {
      const P = Period.of(key)
      return { key, name: RANGES[key], label: P.label, compareLabel: P.cmp, short: P.short }
    }),
  }),
}
