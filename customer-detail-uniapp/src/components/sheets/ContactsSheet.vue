<template>
  <BottomSheet :open="open" :title="TITLE[p.mode]" :sub="sub">
    <LoadState v-if="!d" :error="error" @retry="load" />
    <block v-else>
      <NoteBox v-if="p.mode === 'wecom' && d.unread" tone="warn" icon="chat">
        <text class="b c-tx">有 1 条消息还没回复</text>
        <view>{{ d.unread.text }}</view>
        <text class="m">{{ fmt.md(d.unread.day) }} {{ d.unread.time }}</text>
      </NoteBox>
      <view v-for="(c, i) in list" :key="c.name" class="ct" :class="{ last: i === list.length - 1 }">
        <view class="ct-ava">{{ c.name.slice(0, 1) }}</view>
        <view class="ct-c">
          <view class="ct-h">
            <text class="ct-n">{{ c.name }}</text>
            <text v-if="c.main" class="tag brand">主联系人</text>
            <text v-if="c.wecom" class="tag">已加企微</text>
          </view>
          <text class="m"
            >{{ c.role }} · <text class="num">{{ c.phone }}</text></text
          >
        </view>
        <view v-if="p.mode !== 'wecom'" class="rbtn" hover-class="rbtn-hv" @tap="dial(c)">
          <AppIcon name="phone" :size="17" color="tx" />
        </view>
        <view v-if="c.wecom && p.mode !== 'call'" class="rbtn" hover-class="rbtn-hv" @tap="wecom(c)">
          <AppIcon name="chat" :size="17" color="tx" />
        </view>
      </view>
    </block>
  </BottomSheet>
</template>

<script setup>
/* 联系人。p.mode: all 全部联系人 / call 只出电话 / wecom 只出已加企微的人 */
import { computed } from 'vue'
import BottomSheet from '../BottomSheet.vue'
import LoadState from '../LoadState.vue'
import AppIcon from '../AppIcon.vue'
import NoteBox from '../NoteBox.vue'
import { getContacts } from '@/api/customer'
import { useLoad } from '@/composables/useLoad'
import { useSheets } from '@/composables/useSheets'
import { store } from '@/store/detail'
import { fmt } from '@/utils/format'
import { toast } from '@/utils/nav'

const TITLE = { all: '联系人', call: '拨打电话', wecom: '打开企微' }
const props = defineProps({ open: Boolean, p: { type: Object, required: true } })
const sheets = useSheets()
const { data: d, error, load } = useLoad(() => getContacts(store.id))
const list = computed(() => d.value.list.filter((c) => props.p.mode !== 'wecom' || c.wecom))
const sub = computed(() =>
  props.p.mode === 'call'
    ? '通话结束后会提醒你补一条跟进记录'
    : props.p.mode === 'wecom'
      ? '选择要联系的人，跳转到企业微信会话'
      : d.value
        ? `共 ${d.value.list.length} 位`
        : '',
)

function dial(c) {
  sheets.close()
  uni.makePhoneCall({
    phoneNumber: c.phone.replace(/\s/g, ''),
    // 拨号界面关掉、回到应用以后，提醒补一条跟进记录
    complete: () => setTimeout(() => !sheets.has() && sheets.open('callNote', { name: c.name }), 1500),
  })
}
function wecom(c) {
  sheets.close()
  // 待接入：用企业微信 JS-SDK 的 openEnterpriseChat 或 scheme 打开与该联系人的会话
  toast('企业微信会话跳转待接入（' + c.name + '）')
}
</script>

<style>
.ct {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid var(--line);
}
.ct.last {
  border-bottom: 0;
}
.ct-c {
  flex: 1;
  min-width: 0;
}
.ct-h {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.ct-n {
  font-size: 15px;
  font-weight: 600;
}
.rbtn {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: var(--fill2);
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
}
.rbtn-hv {
  background: var(--line2);
}
</style>
