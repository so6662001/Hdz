<script setup>
/* 卡片容器。
 * span：栅格宽度（放在 .grid 里时用，取值 2–12）；flush：内容区不留左右内边距（放表格时用）
 * 插槽：默认、sub（标题旁的说明）、extra（标题栏右侧）、footer */
defineProps({
  title: { type: String, default: '' },
  sub: { type: String, default: '' },
  tip: { type: String, default: '' },
  span: { type: [Number, String], default: null },
  flush: { type: Boolean, default: false },
})
</script>

<template>
  <div class="card" :class="span ? 'c' + span : ''">
    <div class="hd">
      <h3>
        <slot name="title">{{ title }}</slot>
      </h3>
      <TipIcon :text="tip" />
      <span v-if="sub || $slots.sub" class="sub"
        ><slot name="sub">{{ sub }}</slot></span
      >
      <div v-if="$slots.extra" class="ex"><slot name="extra" /></div>
    </div>
    <div class="bd" :class="{ flush }"><slot /></div>
    <div v-if="$slots.footer" class="ft"><slot name="footer" /></div>
  </div>
</template>
