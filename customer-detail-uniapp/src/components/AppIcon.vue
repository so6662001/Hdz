<template>
  <image
    class="app-icon"
    :class="{ flip }"
    :src="src"
    :style="{ width: size + 'px', height: size + 'px' }"
    mode="aspectFit"
  />
</template>

<script setup>
/* 线性图标。color 用设计变量的名字（tx / tx2 / tx3 / tx4 / brand / ok / warn / bad / vio / white），也可以直接给色值 */
import { computed } from 'vue'
import { iconUri } from '@/utils/icons'

defineOptions({ options: { virtualHost: true } })
const props = defineProps({
  name: { type: String, required: true },
  size: { type: [Number, String], default: 18 },
  color: { type: String, default: 'tx2' },
  flip: Boolean,
})
const src = computed(() => iconUri(props.name, props.color))
</script>

<style>
.app-icon {
  flex: none;
  display: block;
}
.app-icon.flip {
  transform: rotate(180deg);
}
</style>
