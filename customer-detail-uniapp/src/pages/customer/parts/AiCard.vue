<template>
  <view class="card ai">
    <view class="ai-h">
      <view class="ai-ic"><AppIcon name="spark" :size="18" color="vio" /></view>
      <view>
        <text class="ai-t">AI 经营诊断</text>
        <view class="ai-s">读取这个客户的成交、往来账、询报价和跟进记录，给出判断和下一步建议</view>
      </view>
    </view>

    <block v-if="!ai.status">
      <view class="btn block ai-btn" hover-class="hv-dim" @tap="run">
        <AppIcon name="spark" :size="16" color="white" /><text>生成 AI 诊断（计 Token）</text>
      </view>
      <view class="m ai-tip">一次约消耗 2,000–3,000 Token，结果保留到下次重新生成</view>
    </block>

    <view v-else-if="ai.status === 'loading'" class="ai-load">
      <view class="ai-step"
        ><AppIcon name="check" :size="12" color="ok" /><text>读取近 12 个月成交明细 {{ basis.lines }} 行</text></view
      >
      <view class="ai-step">
        <AppIcon name="check" :size="12" color="ok" /><text
          >读取跟进 {{ basis.follows }} 条、询报价 {{ basis.inquiries }} 条</text
        >
      </view>
      <view class="ai-step run"><view class="spin" /><text>正在生成诊断…</text></view>
    </view>

    <view v-else class="ai-out">
      <view class="ai-verdict">
        <text class="tag ai-tag">结论</text>
        <text class="ai-verdict-t">{{ r.verdict }}</text>
      </view>
      <block v-for="s in r.sections" :key="s.title">
        <text class="ai-h4">{{ s.title }}</text>
        <view v-for="(x, i) in s.items" :key="i" class="ai-li">
          <view class="ai-dot" />
          <MarkText :text="x" strong="ai-strong" />
        </view>
      </block>
      <text class="ai-h4">建议动作</text>
      <view v-for="(a, i) in r.actions" :key="i" class="ai-do" :class="{ sep: i }">
        <text class="ai-no num">{{ i + 1 }}</text>
        <view class="ai-do-c">
          <text class="ai-when">{{ a.when }}</text><text>{{ a.text }}</text>
        </view>
        <view class="btn sm ai-do-btn" hover-class="hv-dim" @tap="act(a)">{{ a.btn }}</view>
      </view>
      <view class="ai-f">
        <text>{{ r.basis }}</text>
        <text>{{ r.cost }}</text>
      </view>
      <view class="two-btn in">
        <view class="btn" hover-class="hv-dim" @tap="copy(r.verdict, '诊断结论')">
          <AppIcon name="copy" :size="14" color="tx" /><text>复制结论</text>
        </view>
        <view class="btn" hover-class="hv-dim" @tap="run"
          ><AppIcon name="spark" :size="14" color="tx" /><text>重新生成</text></view
        >
      </view>
    </view>
  </view>
</template>

<script setup>
/* AI 经营诊断：全页只有这一块用紫色。点了才生成（按 Token 计费），结果保留到下次重新生成 */
import { computed } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import MarkText from '@/components/MarkText.vue'
import { createAiDiagnosis } from '@/api/customer'
import { store } from '@/store/detail'
import { useSheets } from '@/composables/useSheets'
import { copy, open, openFollow, toast } from '@/utils/nav'

defineOptions({ options: { virtualHost: true } })
// basis: 诊断会读取的数据量 { lines, follows, inquiries }，生成过程中展示
defineProps({ basis: { type: Object, required: true } })
const sheets = useSheets()
const ai = computed(() => store.ai)
const r = computed(() => store.ai.data)

async function run() {
  const id = store.id
  const prev = store.ai.data
  store.ai = { status: 'loading', data: prev }
  try {
    const data = await createAiDiagnosis(id)
    if (store.id === id) store.ai = { status: 'done', data }
  } catch (e) {
    if (store.id === id) store.ai = { status: prev ? 'done' : '', data: prev }
    toast(e.message)
  }
}
function act(a) {
  if (a.act === 'wecom') sheets.open('contacts', { mode: 'wecom' })
  else if (a.act === 'follow') openFollow({ plan: a.plan })
  else if (a.act === 'receivable') open('receivable')
}
</script>

<style>
.ai {
  box-shadow: inset 0 0 0 1px #e4e0fb;
}
.ai-h {
  display: flex;
  gap: 12px;
  align-items: flex-start;
}
.ai-ic {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: var(--vio-l);
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
}
.ai-t {
  font-size: 16px;
  font-weight: 600;
}
.ai-s {
  font-size: 12px;
  color: var(--tx3);
  line-height: 1.6;
  margin-top: 1px;
}
.ai-btn {
  height: 46px;
  border-radius: 12px;
  font-size: 15px;
  font-weight: 600;
  color: #fff;
  background: var(--vio);
  margin-bottom: 8px;
}
.ai-tip {
  text-align: center;
}
.ai-load {
  margin-top: 14px;
  background: var(--fill);
  border-radius: var(--r2);
  padding: 10px 12px;
}
.ai-step {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--tx2);
  padding: 4px 0;
}
.ai-step.run {
  color: var(--vio);
  font-weight: 500;
}
.ai-out {
  margin-top: 14px;
}
.ai-verdict {
  background: var(--vio-l);
  border-radius: var(--r2);
  padding: 12px;
  display: flex;
  gap: 8px;
  align-items: flex-start;
}
.ai-verdict-t {
  font-size: 15px;
  font-weight: 600;
  line-height: 1.45;
}
.ai-tag {
  margin-top: 1px;
  background: var(--vio);
  color: #fff;
}
.ai-h4 {
  display: block;
  font-size: 13px;
  font-weight: 600;
  margin: 16px 0 6px;
}
.ai-li {
  position: relative;
  padding-left: 13px;
  font-size: 13.5px;
  line-height: 1.7;
  color: #343945;
  margin-bottom: 4px;
}
.ai-dot {
  position: absolute;
  left: 2px;
  top: 10px;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--tx4);
}
.ai-strong {
  font-family: var(--num);
  font-size: 14px;
}
.ai-do {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 0;
  font-size: 13.5px;
  line-height: 1.65;
}
.ai-do.sep {
  border-top: 1px solid var(--line);
}
.ai-no {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: var(--vio-l);
  color: var(--vio);
  font-weight: 600;
  font-size: 11px;
  line-height: 18px;
  text-align: center;
  flex: none;
  margin-top: 2px;
}
.ai-do-c {
  flex: 1;
  min-width: 0;
}
.ai-when {
  font-weight: 600;
  margin-right: 3px;
}
.ai-do-btn {
  height: 24px;
  margin-top: 1px;
}
.ai-f {
  display: flex;
  flex-direction: column;
  font-size: 11.5px;
  color: var(--tx3);
  margin-top: 12px;
  line-height: 1.7;
}
</style>
