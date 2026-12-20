/* 基础字典 + 侧边栏角标 */
import { defineStore } from 'pinia'
import { getMeta } from '@/api/meta'
import { getReferralBadge } from '@/api/referral'
import { setServerNow } from '@/utils/format'

export const useMetaStore = defineStore('meta', {
  state: () => ({
    loaded: false,
    asOf: null,
    teams: [],
    reps: [],
    csAgents: [],
    sources: [],
    subSources: {},
    stages: [],
    followupTypes: [],
    rules: {},
    ranges: [],
    referralHighRisk: 0,
  }),
  getters: {
    rep: (s) => (id) => s.reps.find((x) => x.id === id),
    team: (s) => (id) => s.teams.find((x) => x.id === id),
    source: (s) => (id) => s.sources.find((x) => x.id === id),
    stage: (s) => (id) => s.stages.find((x) => x.id === id),
    range: (s) => (key) => s.ranges.find((x) => x.key === key),
  },
  actions: {
    async load() {
      const data = await getMeta()
      Object.assign(this, data, { loaded: true })
      setServerNow(data.asOf)
      this.refreshBadge()
    },
    async refreshBadge() {
      try {
        this.referralHighRisk = (await getReferralBadge()).highRisk
      } catch (e) {}
    },
  },
})
