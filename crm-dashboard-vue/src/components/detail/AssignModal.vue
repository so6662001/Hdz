<script setup>
/* 转介绍改派 / 分配弹窗：GET /referrals/:id/assignees → POST /referrals/:id/assign */
import { ref, shallowRef, onMounted } from 'vue'
import { getReferralAssignees, assignReferral } from '@/api/referral'
import { useDetailStore } from '@/stores/detail'
import { useMetaStore } from '@/stores/meta'
import { toast } from '@/composables/useToast'
import { fmt } from '@/utils/format'

const props = defineProps({ id: { type: String, required: true } })
const emit = defineEmits(['close'])
const detail = useDetailStore()
const meta = useMetaStore()

const info = shallowRef(null)
const open = ref(false)
const repId = ref('')
const reason = ref('')
const saving = ref(false)

onMounted(async () => {
  try {
    info.value = await getReferralAssignees(props.id)
    repId.value = info.value.candidates[0] ? info.value.candidates[0].repId : ''
    reason.value = info.value.reasons[0]
    open.value = true
  } catch (e) {
    emit('close')
  }
})

async function submit() {
  if (saving.value) return
  saving.value = true
  try {
    const res = await assignReferral(props.id, { repId: repId.value, reason: reason.value })
    toast(`已改派给 ${res.ownerName}${res.slaRestarted ? '，首联计时重新开始' : '，历史跟进记录随单移交'}`)
    detail.touch()
    meta.refreshBadge()
    emit('close')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <AppModal
    :model-value="open"
    :title="info && info.ownerId ? '改派转介绍' : '分配转介绍'"
    @update:model-value="emit('close')"
  >
    <div v-if="info" class="form">
      <label>客户</label>
      <div>
        <b>{{ info.company }}</b>
        <template v-if="info.ownerName">　当前负责人：{{ info.ownerName }}</template>
      </div>
      <label>改派给（按近 90 天转介绍 24 小时首联达标率排序）</label>
      <select v-model="repId" class="sel">
        <option v-for="x in info.candidates" :key="x.repId" :value="x.repId">
          {{ x.repName }} · {{ x.teamName }} · 达标率 {{ fmt.pct(x.firstContactRate, 0) }} · 在手转介绍
          {{ x.openReferrals }} 条
        </option>
      </select>
      <label>原因</label>
      <select v-model="reason" class="sel">
        <option v-for="x in info.reasons" :key="x">{{ x }}</option>
      </select>
      <div class="note" style="margin-top: 12px">
        改派后：原负责人收到通知，新负责人 24 小时首联计时重新开始，客服转介绍人同步收到变更。
      </div>
    </div>
    <template #footer>
      <button class="btn" @click="emit('close')">取消</button>
      <button class="btn pri" :disabled="saving" @click="submit">确认</button>
    </template>
  </AppModal>
</template>
