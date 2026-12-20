<script setup>
/* 进度条 + 数值。value：0–1；tone：ok / warn / bad / acc；text：右侧文字，默认显示百分比
 * ach：按达成率自动取色（≥100% 绿，≥70% 蓝，≥50% 黄，其余红），value 为空时显示「—」 */
import { computed } from 'vue'
import { fmt, achTone } from '@/utils/format'

const props = defineProps({
  value: { type: Number, default: null },
  tone: { type: String, default: '' },
  text: { type: String, default: null },
  ach: { type: Boolean, default: false },
})
const cls = computed(() => (props.ach ? achTone(props.value) : props.tone))
const width = computed(() => Math.max(0, Math.min(100, (props.value || 0) * 100)) + '%')
</script>

<template>
  <template v-if="ach && value == null">—</template>
  <template v-else>
    <span class="pbar" :class="cls"><i :style="{ width }" /></span
    ><span class="num">{{ text == null ? fmt.pct(value, 0) : text }}</span>
  </template>
</template>
