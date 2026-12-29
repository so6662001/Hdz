<template>
  <view>
    <LoadState v-if="!d" :error="error" @retry="load" />
    <block v-else>
      <view class="lic">
        <view class="lic-h">
          <view class="lic-ok"><AppIcon name="shield" :size="14" color="ok" /></view>
          <text>工商信息已核验 · {{ L.checked }}</text>
        </view>
        <view class="lic-paper">
          <view class="lic-t">营业执照</view>
          <view class="lic-code"
            >统一社会信用代码 <text class="lic-code-v num">{{ L.code }}</text></view
          >
          <view class="lic-dl">
            <block v-for="x in fields" :key="x[0]">
              <text class="lic-dt">{{ x[0] }}</text>
              <text class="lic-dd" :class="{ num: x[2] }">{{ x[1] }}</text>
            </block>
          </view>
          <view class="lic-f">
            <text>登记机关：{{ L.office }}</text>
            <view class="seal"><text>登记</text><text>专用章</text></view>
          </view>
        </view>
        <view class="lic-a">
          <view class="btn sm" hover-class="hv-dim" @tap="viewImage">
            <AppIcon name="image" :size="13" color="tx" /><text>查看执照原图</text>
          </view>
          <view class="btn sm" hover-class="hv-dim" @tap="copy(L.code, '统一社会信用代码')">
            <AppIcon name="copy" :size="13" color="tx" /><text>复制信用代码</text>
          </view>
        </view>
      </view>

      <view class="card">
        <view class="ch">
          <view class="ch-main"><text class="ch-t">开票信息</text></view>
          <view class="btn sm" hover-class="hv-dim" @tap="copyInvoice">
            <AppIcon name="copy" :size="13" color="tx" /><text>复制</text>
          </view>
        </view>
        <view class="kv"
          ><text class="kv-k">名称</text><text class="kv-v">{{ L.name }}</text></view
        >
        <view class="kv"
          ><text class="kv-k">税号</text><text class="kv-v num">{{ L.code }}</text></view
        >
        <view class="kv">
          <text class="kv-k">地址、电话</text>
          <view class="kv-v"
            ><text>{{ L.addr }}</text
            ><text class="kv-l num">{{ L.invoice.tel }}</text></view
          >
        </view>
        <view class="kv last">
          <text class="kv-k">开户行及账号</text>
          <view class="kv-v"
            ><text>{{ L.invoice.bank }}</text
            ><text class="kv-l num">{{ L.invoice.acct }}</text></view
          >
        </view>
      </view>

      <view class="card">
        <view class="ch">
          <view class="ch-main">
            <text class="ch-t">关联企业</text><text class="cnt">{{ d.relations.length }}</text>
            <view class="ch-s">按法定代表人、联系电话、收货地址自动识别</view>
          </view>
        </view>
        <view v-for="r in d.relations" :key="r.name" class="rel">
          <view class="rel-c">
            <text class="rel-t">{{ r.name }}</text>
            <view class="rel-tags">
              <text class="tag">{{ r.rel }}</text>
              <text v-if="r.filed" class="tag ok">已建档 · {{ r.owner }}</text>
              <text v-else class="tag">未建档</text>
            </view>
            <view class="m">{{ r.note }}</view>
          </view>
          <view class="btn sm" hover-class="hv-dim" @tap="relGo(r)">{{ r.filed ? '查看' : '去建档' }}</view>
        </view>
        <view class="rel-note">
          <NoteBox>关联企业的采购量会合并进「潜力分」。同一老板的几家公司分开下单时，建议一起看账期和额度。</NoteBox>
        </view>
      </view>
    </block>
    <view class="pg-end" />
  </view>
</template>

<script setup>
/* 关联与营业执照：执照信息（按执照版式排）、开票信息、系统识别出的关联企业 */
import { computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import AppIcon from '@/components/AppIcon.vue'
import LoadState from '@/components/LoadState.vue'
import NoteBox from '@/components/NoteBox.vue'
import { getLicense } from '@/api/customer'
import { store } from '@/store/detail'
import { useLoad } from '@/composables/useLoad'
import { copy, toast, usePageCustomer } from '@/utils/nav'

const { data: d, error, load } = useLoad(() => getLicense(store.id), { immediate: false })
const L = computed(() => d.value.license)
// [名称, 值, 是否数字字体]
const fields = computed(() => [
  ['名称', L.value.name],
  ['类型', L.value.kind],
  ['法定代表人', L.value.legal],
  ['注册资本', L.value.capital],
  ['成立日期', L.value.founded, true],
  ['营业期限', L.value.term, true],
  ['住所', L.value.addr],
  ['经营范围', L.value.scope],
])

function viewImage() {
  // 接口返回 license.image（执照照片地址）时直接预览
  if (L.value.image) uni.previewImage({ urls: [L.value.image] })
  else toast('还没有上传执照原图')
}
const copyInvoice = () =>
  copy(
    [
      L.value.name,
      L.value.code,
      L.value.addr + ' ' + L.value.invoice.tel,
      L.value.invoice.bank + ' ' + L.value.invoice.acct,
    ].join('\n'),
    '开票信息',
  )
const relGo = (r) => toast(r.filed ? '打开关联客户的详情（待接入客户列表）' : '进入新建客户档案（待接入）')

onLoad((query) => {
  usePageCustomer(query)
  load()
})
</script>

<style>
.lic {
  margin: 10px 12px 0;
}
.lic-h {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  color: var(--ok);
  font-weight: 500;
  margin-bottom: 8px;
  padding-left: 4px;
}
.lic-ok {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--ok-l);
  display: flex;
  align-items: center;
  justify-content: center;
}
.lic-paper {
  position: relative;
  background: #fffdf7;
  border-radius: var(--r);
  padding: 18px 18px 14px;
  box-shadow:
    inset 0 0 0 1px #eadfbd,
    inset 0 0 0 5px #fffdf7,
    inset 0 0 0 6px #f1e7c8;
}
.lic-t {
  text-align: center;
  font-size: 22px;
  font-weight: 700;
  letter-spacing: 0.5em;
  text-indent: 0.5em;
  color: #2c2412;
  font-family: 'Songti SC', 'STSong', 'SimSun', 'Noto Serif CJK SC', serif;
}
.lic-code {
  text-align: center;
  font-size: 11.5px;
  color: #8a7742;
  margin: 2px 0 14px;
}
.lic-code-v {
  color: #5c4d22;
  font-size: 13px;
  font-weight: 600;
}
.lic-dl {
  display: grid;
  grid-template-columns: 74px 1fr;
  gap: 7px 10px;
  font-size: 13px;
}
.lic-dt {
  color: #8a7742;
  text-align: justify;
  text-align-last: justify;
}
.lic-dd {
  color: #2c2412;
  line-height: 1.6;
  min-width: 0;
}
.lic-f {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 12px;
  font-size: 11.5px;
  color: #8a7742;
}
.seal {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  border: 2px solid #c8463c;
  color: #c8463c;
  font-size: 10px;
  line-height: 1.2;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  transform: rotate(-12deg);
  opacity: 0.8;
  font-weight: 600;
}
.lic-a {
  display: flex;
  gap: 8px;
  margin-top: 10px;
}
.kv-l {
  display: block;
  white-space: nowrap;
}
.rel {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 12px 0;
  border-bottom: 1px solid var(--line);
}
.rel-c {
  flex: 1;
  min-width: 0;
}
.rel-t {
  font-size: 14px;
  font-weight: 600;
  display: block;
}
.rel-tags {
  display: flex;
  gap: 6px;
  margin: 5px 0 4px;
  flex-wrap: wrap;
}
.rel-note {
  margin: 14px 0 -12px;
}
</style>
