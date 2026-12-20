<script setup>
/* 复盘报告的一节：标题前带序号的卡片。flush：内容区不留左右内边距（放表格时用） */
defineProps({
  no: { type: Number, required: true },
  title: { type: String, required: true },
  sub: { type: String, default: '' },
  flush: { type: Boolean, default: false },
})
</script>

<template>
  <PanelCard :sub="sub" :flush="flush">
    <template #title
      ><span class="no">{{ no }}</span
      >{{ title }}</template
    >
    <slot />
  </PanelCard>
</template>
