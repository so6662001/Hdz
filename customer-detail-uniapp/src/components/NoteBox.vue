<template>
  <view class="note" :class="tone">
    <view class="note-ic"
      ><AppIcon :name="icon || (tone === 'bad' ? 'alert' : 'info')" :size="15" :color="iconColor"
    /></view>
    <view class="note-c"><slot /></view>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import AppIcon from './AppIcon.vue'

defineOptions({ options: { virtualHost: true } })
const props = defineProps({ tone: { type: String, default: 'info' }, icon: { type: String, default: '' } })
const iconColor = computed(() => (props.tone === 'warn' ? 'warnA' : props.tone === 'bad' ? 'bad' : 'brand'))
</script>

<style>
.note {
  display: flex;
  gap: 8px;
  padding: 10px 12px;
  border-radius: var(--r2);
  font-size: 12.5px;
  line-height: 1.65;
  margin-bottom: 12px;
  background: var(--fill);
  color: var(--tx2);
}
.note-ic {
  margin-top: 3px;
  flex: none;
}
.note-c {
  flex: 1;
  min-width: 0;
}
.note.warn {
  background: var(--warn-l);
  color: #6b4a14;
}
.note.bad {
  background: var(--bad-l);
  color: #7a2a23;
}
</style>
