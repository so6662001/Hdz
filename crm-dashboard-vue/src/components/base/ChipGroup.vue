<script setup>
/* 快捷筛选。options：[{ key, name, count }]，count 可省略 */
defineProps({
  modelValue: { type: String, default: '' },
  options: { type: Array, required: true },
})
defineEmits(['update:modelValue'])
</script>

<template>
  <div class="chips">
    <span
      v-for="o in options"
      :key="o.key"
      class="chip"
      :class="{ on: o.key === modelValue }"
      @click="$emit('update:modelValue', o.key)"
    >
      {{ o.name }}<b v-if="o.count != null">{{ o.count }}</b>
    </span>
  </div>
</template>
