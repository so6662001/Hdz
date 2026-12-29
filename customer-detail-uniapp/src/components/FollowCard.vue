<template>
  <view class="fl">
    <view class="fl-h">
      <view class="way"
        ><AppIcon :name="wayIcon(f.way)" :size="13" color="tx2" /><text>{{ f.way }}</text></view
      >
      <text class="fl-by">{{ f.by }}</text>
      <text class="m">{{ f.time }}{{ f.dur ? ' · ' + f.dur : '' }}</text>
      <text v-if="f.isNew" class="tag ok">刚刚保存</text>
    </view>
    <view class="fl-who"
      ><AppIcon name="user" :size="12" color="tx3" /><text>{{ f.who }}</text></view
    >
    <view class="fl-t" :class="{ clamp: !open }">{{ f.text }}</view>
    <view v-if="f.text.length > 70" class="fl-more" @tap="open = !open">{{ open ? '收起' : '展开全文' }}</view>
    <view v-if="f.photos.length" class="phs">
      <view v-for="(p, i) in f.photos" :key="i" class="ph" :class="'p' + ((i % 4) + 1)" @tap="preview(i)">
        <image v-if="p.url" class="ph-img" :src="p.url" mode="aspectFill" />
        <block v-else>
          <AppIcon :name="p.name === '聊天截图' ? 'chat' : 'image'" :size="18" color="white" />
          <text>{{ p.name }}</text>
        </block>
      </view>
    </view>
    <view v-if="f.loc" class="fl-loc">
      <view class="fl-loc-ic"><AppIcon name="pin" :size="12" color="tx3" /></view>
      <text>签到：{{ f.loc }}</text>
    </view>
    <view v-if="f.tags.length || f.result" class="fl-tags">
      <text v-if="f.result" class="tag" :class="resultTone(f.result)">结论：{{ f.result }}</text>
      <text v-for="t in f.tags" :key="t" class="tag line">{{ t }}</text>
    </view>
    <view v-if="f.next" class="fl-next">
      <view class="fl-next-ic"><AppIcon name="flag" :size="13" color="brand" /></view>
      <view>
        <text class="fl-next-h">下一步 · {{ fmt.md(f.next.day) }} {{ fmt.week(f.next.day) }}</text>
        <text>{{ f.next.text }}</text>
      </view>
    </view>
    <view v-if="f.task || f.cats.length" class="fl-ref">
      <view v-if="f.task" class="fl-ref-i"
        ><AppIcon name="todo" :size="12" color="tx3" /><text>任务「{{ f.task }}」</text></view
      >
      <view v-if="f.cats.length" class="fl-ref-i"
        ><AppIcon name="box" :size="12" color="tx3" /><text>{{ f.cats.join('、') }}</text></view
      >
    </view>
  </view>
</template>

<script setup>
/* 一条跟进 / 拜访记录。时间轴上只有它是卡片，其余事件都是平铺的行 */
import { ref } from 'vue'
import AppIcon from './AppIcon.vue'
import { fmt, resultTone, wayIcon } from '@/utils/format'

defineOptions({ options: { virtualHost: true } })
const props = defineProps({ f: { type: Object, required: true } })
const open = ref(false)

function preview(i) {
  const urls = props.f.photos.map((p) => p.url).filter(Boolean)
  const cur = props.f.photos[i].url
  if (cur) uni.previewImage({ urls, current: cur })
}
</script>

<style>
.fl {
  background: #fff;
  border-radius: 12px;
  padding: 12px 14px;
}
.fl-h {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.fl-by {
  font-size: 14px;
  font-weight: 600;
}
.fl-who {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--tx3);
  margin-top: 6px;
}
.fl-t {
  font-size: 14px;
  line-height: 1.7;
  margin-top: 6px;
  color: #272b34;
}
.fl-t.clamp {
  display: -webkit-box;
  -webkit-line-clamp: 4;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.fl-more {
  color: var(--brand);
  font-size: 12.5px;
  margin-top: 2px;
}
.fl-loc {
  display: flex;
  gap: 5px;
  align-items: flex-start;
  font-size: 12px;
  color: var(--tx2);
  margin-top: 10px;
  line-height: 1.55;
}
.fl-loc-ic {
  margin-top: 3px;
  flex: none;
}
.fl-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
}
.fl-next {
  display: flex;
  gap: 8px;
  margin-top: 10px;
  padding: 10px 12px;
  border-radius: var(--r2);
  background: var(--fill);
  font-size: 13px;
  color: var(--tx2);
  line-height: 1.6;
}
.fl-next-ic {
  margin-top: 4px;
  flex: none;
}
.fl-next-h {
  display: block;
  color: var(--tx);
  font-size: 12.5px;
  font-weight: 600;
}
.fl-ref {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  margin-top: 10px;
  font-size: 12px;
  color: var(--tx3);
}
.fl-ref-i {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
</style>
