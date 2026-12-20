<script setup>
/* 跟进记录时间线。list 来自接口：[{ at, type, ownerName, note, hasNext, nextAt }] */
import { fmt } from '@/utils/format'

defineProps({ list: { type: Array, default: () => [] } })
</script>

<template>
  <div v-if="!list.length" class="empty" style="padding: 14px 0">暂无跟进记录</div>
  <ul v-else class="tl">
    <li v-for="f in list" :key="f.id">
      <div class="tm">{{ fmt.dt(f.at) }} · {{ f.type }} · {{ f.ownerName }}</div>
      <div>{{ f.note }}</div>
      <div class="m" :style="{ color: f.hasNext ? '#8a94a2' : '#b96f00', fontSize: '12px' }">
        {{ f.hasNext ? '下次计划 ' + fmt.date(f.nextAt) : '未约定下次跟进' }}
      </div>
    </li>
  </ul>
</template>
