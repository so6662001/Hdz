<script setup>
/* 订阅 / 修改订阅弹窗：POST /reports/:id/subscription
 * report：当前报表（用到 id、name、subscription、subscriptionDefaults）；options：订阅可选项（来自报表目录） */
import { reactive, ref } from 'vue'
import { subscribeReport } from '@/api/report'
import { toast } from '@/composables/useToast'

const props = defineProps({
  report: { type: Object, required: true },
  options: { type: Object, required: true },
})
const emit = defineEmits(['close', 'saved'])

const init = props.report.subscription || props.report.subscriptionDefaults
const form = reactive({
  frequency: init.frequency,
  time: init.time,
  channel: init.channel,
  recipients: init.recipients,
})
const saving = ref(false)

async function submit() {
  if (saving.value) return
  saving.value = true
  try {
    await subscribeReport(props.report.id, { ...form })
    toast('订阅已保存')
    emit('saved')
    emit('close')
  } catch (e) {
    // 校验不通过时请求层已提示原因，弹窗保持打开
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <AppModal :model-value="true" :title="`订阅「${report.name}」`" @update:model-value="emit('close')">
    <div class="form">
      <label>推送频率</label>
      <select v-model="form.frequency" class="sel">
        <option v-for="x in options.frequencies" :key="x">{{ x }}</option>
      </select>
      <label>推送时间</label>
      <select v-model="form.time" class="sel">
        <option v-for="x in options.times" :key="x">{{ x }}</option>
      </select>
      <label>推送渠道</label>
      <select v-model="form.channel" class="sel">
        <option v-for="x in options.channels" :key="x">{{ x }}</option>
      </select>
      <label>接收人</label>
      <input v-model="form.recipients" class="inp" />
      <div class="note" style="margin-top: 12px">
        推送内容为报表摘要（行数、关键合计）加在线查看链接；数据范围跟随接收人在 CRM 里的数据权限。
      </div>
    </div>
    <template #footer>
      <button class="btn" @click="emit('close')">取消</button>
      <button class="btn pri" :disabled="saving" @click="submit">保存订阅</button>
    </template>
  </AppModal>
</template>
