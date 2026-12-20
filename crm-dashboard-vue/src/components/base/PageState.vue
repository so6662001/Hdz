<script setup>
/* 页面的加载 / 出错状态。首次加载显示「加载中」，之后切换筛选时保留旧内容并降低透明度 */
defineProps({
  loading: { type: Boolean, default: false },
  error: { type: Object, default: null },
  ready: { type: Boolean, default: false },
})
defineEmits(['retry'])
</script>

<template>
  <div v-if="error && !ready" class="card">
    <div class="empty">
      数据加载失败：{{ error.message }}
      <div style="margin-top: 10px"><button class="btn" @click="$emit('retry')">重试</button></div>
    </div>
  </div>
  <div v-else-if="!ready" class="empty">加载中…</div>
  <div v-else class="page-state" :class="{ loading }"><slot /></div>
</template>

<style scoped>
.page-state.loading {
  opacity: 0.6;
  transition: opacity 0.15s 0.2s;
}
</style>
