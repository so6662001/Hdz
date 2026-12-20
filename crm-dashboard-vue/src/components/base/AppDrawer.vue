<script setup>
/* 右侧抽屉。v-model 控制开关；插槽：默认（内容）、footer（底部按钮） */
import { onBeforeUnmount, onMounted } from 'vue'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  title: { type: String, default: '' },
  sub: { type: String, default: '' },
})
const emit = defineEmits(['update:modelValue'])
const close = () => emit('update:modelValue', false)

const onKey = (e) => {
  if (e.key === 'Escape' && props.modelValue && !document.querySelector('.modal.on')) close()
}
onMounted(() => document.addEventListener('keydown', onKey))
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
</script>

<template>
  <Teleport to="body">
    <div class="mask" :class="{ on: modelValue }" @click="close" />
    <aside class="drawer" :class="{ on: modelValue }">
      <div class="dh">
        <div>
          <h3>{{ title }}</h3>
          <p>{{ sub }}</p>
        </div>
        <button class="x" aria-label="关闭" @click="close">×</button>
      </div>
      <div class="db"><slot /></div>
      <div v-if="$slots.footer" class="df"><slot name="footer" /></div>
    </aside>
  </Teleport>
</template>
