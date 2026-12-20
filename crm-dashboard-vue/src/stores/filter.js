/* 全局筛选：时间范围 / 团队 / 销售 / 来源。切换页面时保持，并记在浏览器里 */
import { defineStore } from 'pinia'

const KEY = 'crm:filter'
const saved = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}')
  } catch (e) {
    return {}
  }
}

export const useFilterStore = defineStore('filter', {
  state: () => ({ range: 'm', teamId: '', repId: '', source: '', ...saved() }),
  actions: {
    set(patch) {
      Object.assign(this, patch)
      localStorage.setItem(KEY, JSON.stringify(this.$state))
    },
    setTeam(teamId) {
      this.set({ teamId, repId: '' })
    },
  },
})
