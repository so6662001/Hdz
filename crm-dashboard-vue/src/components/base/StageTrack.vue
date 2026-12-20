<script setup>
/* 商机阶段轨迹。track 来自接口：[{ stageName, stdDays, enteredAt, stayDays, state: done | cur | todo, level: ok | over | stall }] */
import { fmt } from '@/utils/format'

defineProps({ track: { type: Array, default: () => [] } })

const cls = (n) =>
  n.state === 'todo'
    ? ''
    : n.state === 'done'
      ? 'done'
      : ['cur', n.level === 'stall' ? 'stall' : n.level === 'over' ? 'over' : '']
</script>

<template>
  <div class="track">
    <div v-for="n in track" :key="n.stageId" :class="cls(n)">
      <b>{{ n.stageName }}</b>
      <template v-if="n.enteredAt">{{ fmt.date(n.enteredAt) }} 进入 · {{ n.stayDays }} 天</template>
      <template v-else>标准 {{ n.stdDays }} 天</template>
    </div>
  </div>
</template>
