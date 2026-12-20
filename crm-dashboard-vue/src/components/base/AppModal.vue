<script setup>
/* 居中弹窗。v-model 控制开关；插槽：默认（内容）、footer（底部按钮） */
import { onBeforeUnmount, onMounted } from 'vue'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  title: { type: String, default: '' },
})
const emit = defineEmits(['update:modelValue'])
const close = () => emit('update:modelValue', false)

const onKey = (e) => {
  if (e.key === 'Escape' && props.modelValue) close()
}
onMounted(() => document.addEventListener('keydown', onKey))
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
</script>

<template>
  <Teleport to="body">
    <div class="mask" :class="{ on: modelValue }" style="z-index: 105" @click="close" />
    <div class="modal" :class="{ on: modelValue }">
      <div class="dh">{{ title }}</div>
      <div class="db"><slot /></div>
      <div v-if="$slots.footer" class="df"><slot name="footer" /></div>
    </div>
  </Teleport>
</template>
