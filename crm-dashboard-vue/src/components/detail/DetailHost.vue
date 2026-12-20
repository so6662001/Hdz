<script setup>
/* 全局明细抽屉 + 改派弹窗。页面通过 useDetailStore().open(type, id) 打开 */
import { computed } from 'vue'
import { useDetailStore } from '@/stores/detail'
import ReferralDetail from './ReferralDetail.vue'
import OppDetail from './OppDetail.vue'
import LeadDetail from './LeadDetail.vue'
import CustomerDetail from './CustomerDetail.vue'
import AssignModal from './AssignModal.vue'

const detail = useDetailStore()
const MAP = { referral: ReferralDetail, opp: OppDetail, lead: LeadDetail, customer: CustomerDetail }
const comp = computed(() => MAP[detail.type] || null)
</script>

<template>
  <component :is="comp" v-if="comp" :id="detail.id" :key="detail.type + detail.id" @close="detail.close()" />
  <AssignModal v-if="detail.assignId" :id="detail.assignId" :key="detail.assignId" @close="detail.closeAssign()" />
</template>
