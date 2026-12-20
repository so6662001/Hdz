<script setup>
import { onMounted } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import DetailHost from '@/components/detail/DetailHost.vue'
import ToastHost from '@/components/base/ToastHost.vue'
import { useMetaStore } from '@/stores/meta'

const meta = useMetaStore()
onMounted(() => meta.load())
</script>

<template>
  <AppLayout v-if="meta.loaded" />
  <div v-else class="empty">加载中…</div>
  <DetailHost v-if="meta.loaded" />
  <ToastHost />
</template>
