/* 全局明细抽屉与改派弹窗。任何页面都可以 detail.open('referral', id) 打开 */
import { defineStore } from 'pinia'

export const useDetailStore = defineStore('detail', {
  state: () => ({
    type: null, // referral | opp | lead | customer
    id: null,
    assignId: null, // 正在改派的转介绍编号
    version: 0, // 催办 / 改派成功后 +1，页面监听它来刷新数据
  }),
  actions: {
    open(type, id) {
      this.type = type
      this.id = id
    },
    close() {
      this.type = null
      this.id = null
    },
    openAssign(id) {
      this.assignId = id
    },
    closeAssign() {
      this.assignId = null
    },
    touch() {
      this.version++
    },
  },
})
