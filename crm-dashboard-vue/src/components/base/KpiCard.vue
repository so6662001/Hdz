<script setup>
/* 指标卡。
 * tone：acc / pri 顶部色条，bad / warn / ok 数值颜色
 * progress：{ value: 0–1, mark: 时间进度 0–1, color }
 * delta：环比，见 utils/format.js 的 delta()
 * to：点击跳转的路由
 * 插槽：默认（数值）、label、foot */
defineProps({
  label: { type: String, default: '' },
  tip: { type: String, default: '' },
  value: { type: [String, Number], default: '' },
  unit: { type: String, default: '' },
  tone: { type: String, default: '' },
  snap: { type: Boolean, default: false },
  progress: { type: Object, default: null },
  delta: { type: Object, default: null },
  foot: { type: String, default: '' },
  to: { type: [String, Object], default: null },
})

const pct = (v) => Math.min(100, Math.max(0, (v || 0) * 100)) + '%'
</script>

<template>
  <component :is="to ? 'router-link' : 'div'" :to="to || undefined" class="kpi" :class="tone">
    <div class="lb">
      <slot name="label">{{ label }}</slot>
      <span v-if="snap" class="snap">快照</span>
      <TipIcon :text="tip" />
    </div>
    <div class="v">
      <slot>{{ value }}</slot><small v-if="unit">{{ unit }}</small>
    </div>
    <div v-if="progress" class="prog">
      <i :style="{ width: pct(progress.value), background: progress.color || undefined }" />
      <em v-if="progress.mark != null" :style="{ left: pct(progress.mark) }" title="时间进度" />
    </div>
    <div class="ft">
      <DeltaBadge :value="delta" />
      <span v-if="foot || $slots.foot"
        ><slot name="foot">{{ foot }}</slot></span
      >
    </div>
  </component>
</template>
