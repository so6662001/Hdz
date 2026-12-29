<template>
  <view>
    <LoadState v-if="!o" :error="error" @retry="load" />
    <block v-else>
      <view class="card">
        <SegTabs :items="KINDS" :value="f.kind" @change="setKind" />
        <view v-if="f.kind === '拜访'" class="checkin">
          <view class="checkin-ic"><AppIcon name="pin" :size="18" color="brand" /></view>
          <view class="checkin-c">
            <block v-if="ck.status === 'ok'">
              <text class="checkin-t">已定位到客户地址 {{ ck.data.distance }} 米内</text>
              <text class="checkin-s">{{ ck.data.address }}</text>
              <text class="m">签到 {{ ck.data.time }} · 保存时记为离开时间</text>
            </block>
            <block v-else-if="ck.status === 'fail'">
              <text class="checkin-t c-bad">没有签到成功</text>
              <text class="checkin-s">{{ ck.msg }}</text>
            </block>
            <text v-else class="checkin-t">正在定位…</text>
          </view>
          <view class="btn sm" hover-class="hv-dim" @tap="doCheckin(true)">重新定位</view>
        </view>
        <view v-else class="fld">
          <text class="fld-k">沟通方式</text>
          <view class="opts">
            <view v-for="v in o.ways" :key="v" class="opt" :class="{ on: f.way === v }" @tap="f.way = v">{{ v }}</view>
          </view>
        </view>
        <view class="fld">
          <text class="fld-k">沟通对象</text>
          <view class="opts">
            <view
              v-for="v in o.contacts"
              :key="v"
              class="opt"
              :class="{ on: f.who.includes(v) }"
              @tap="toggle('who', v)"
            >
              {{ v }}
            </view>
          </view>
        </view>
      </view>

      <view class="card">
        <view class="fld first">
          <view class="fld-k">沟通内容<text class="fld-req">必填</text></view>
          <textarea
            v-model="f.text"
            class="txa tall"
            :maxlength="2000"
            placeholder-class="ph-c"
            placeholder="谈了什么、客户怎么说、现场看到了什么。写事实，接手的同事能看懂就行。"
          />
        </view>
        <view class="quick">
          <view v-for="p in o.phrases" :key="p" class="quick-i" hover-class="hv-dim" @tap="addPhrase(p)">{{ p }}</view>
          <view class="quick-i voice" hover-class="hv-dim" @tap="toast('语音转文字还没有接入')">
            <AppIcon name="mic" :size="13" color="brand" /><text>语音转文字</text>
          </view>
        </view>
        <view class="fld">
          <text class="fld-k">现场照片{{ f.kind === '拜访' ? '（拜访建议至少 1 张）' : '' }}</text>
          <view class="phs edit">
            <view v-for="(p, i) in f.photos" :key="p.url" class="ph" :class="'p' + ((i % 4) + 1)" @tap="preview(i)">
              <image class="ph-img" :src="p.url" mode="aspectFill" />
              <view class="ph-del" @tap.stop="f.photos.splice(i, 1)"
                ><AppIcon name="close" :size="11" color="white"
              /></view>
            </view>
            <view v-if="f.photos.length < MAX_PHOTOS" class="ph add" hover-class="hv-dim" @tap="addPhoto">
              <AppIcon name="camera" :size="20" color="tx3" /><text>拍照</text>
            </view>
          </view>
        </view>
      </view>

      <view class="card">
        <view class="fld first">
          <view class="fld-k">这次的结论<text class="fld-tip">单选，会显示在时间轴上</text></view>
          <view class="opts">
            <view
              v-for="v in o.results"
              :key="v"
              class="opt"
              :class="{ on: f.result === v }"
              @tap="f.result = f.result === v ? '' : v"
            >
              {{ v }}
            </view>
          </view>
        </view>
        <view class="fld">
          <view class="fld-k">客户反馈<text class="fld-tip">可多选</text></view>
          <view class="opts">
            <view
              v-for="v in o.feedback"
              :key="v"
              class="opt"
              :class="{ on: f.tags.includes(v) }"
              @tap="toggle('tags', v)"
            >
              {{ v }}
            </view>
          </view>
        </view>
        <view v-if="o.cats.length" class="fld">
          <view class="fld-k">谈到的品类<text class="fld-tip">已超采购周期的排在前面</text></view>
          <view class="opts">
            <view v-for="v in o.cats" :key="v" class="opt" :class="{ on: f.cats.includes(v) }" @tap="toggle('cats', v)">
              {{ v }}
            </view>
          </view>
        </view>
      </view>

      <view v-if="o.tasks.length" class="card">
        <view class="fld first">
          <view class="fld-k">顺手关闭任务<text class="fld-tip">勾上的任务保存后记为已完成</text></view>
          <view class="cks">
            <view
              v-for="(t, i) in o.tasks"
              :key="t.id"
              class="ck"
              :class="{ on: f.tasks.includes(t.id), sep: i, first: !i }"
              @tap="toggle('tasks', t.id)"
            >
              <view class="ck-box"
                ><AppIcon v-if="f.tasks.includes(t.id)" name="check" :size="12" color="white"
              /></view>
              <view class="ck-c">
                <view class="ck-h">
                  <text>{{ t.type }}</text><text class="tag" :class="t.state.tone">{{ t.state.text }}</text>
                </view>
                <text class="ck-t">{{ t.text }}</text>
              </view>
            </view>
          </view>
        </view>
      </view>

      <view class="card">
        <view class="fld first">
          <view class="fld-k">下一步<text class="fld-tip">约好了就写上，到期会出现在待办里</text></view>
          <view class="opts">
            <view
              v-for="q in o.nextOptions"
              :key="q.day"
              class="opt mid"
              :class="{ on: f.nextDay === q.day }"
              @tap="f.nextDay = f.nextDay === q.day ? '' : q.day"
            >
              <text>{{ q.label }}</text>
              <text class="opt-s num">{{ fmt.md(q.day) }} {{ fmt.week(q.day) }}</text>
            </view>
            <picker
              mode="date"
              :value="f.nextDay || o.today"
              :start="o.today"
              @change="(e) => (f.nextDay = e.detail.value)"
            >
              <view class="opt mid" :class="{ on: otherDay }">
                <text>{{ otherDay ? fmt.md(f.nextDay) : '其他' }}</text>
                <text class="opt-s">{{ otherDay ? fmt.week(f.nextDay) : '选日期' }}</text>
              </view>
            </picker>
          </view>
          <input
            v-model="f.nextText"
            class="inp next-inp"
            placeholder-class="ph-c"
            placeholder="下次要做什么，例如：带镀锌方管报价上门"
          />
        </view>
      </view>

      <view class="pfoot-ph" />
      <view class="pfoot">
        <view class="btn lg minor" hover-class="hv-dim" @tap="cancel">取消</view>
        <view class="btn lg pri" :class="{ off: saving }" hover-class="hv-dim" @tap="save">
          <view v-if="saving" class="spin" /><text>{{ saving ? '保存中…' : '保存记录' }}</text>
        </view>
      </view>
    </block>
  </view>
</template>

<script setup>
/* 添加跟进 / 拜访记录。
 * 入参除了 id，还可以带 task / plan / order / cat / way / who，表单按它预填（预填内容由后端给）。
 * 保存成功后回到客户详情，切到「跟进时间轴」，新记录排在最上面。 */
import { computed, reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import AppIcon from '@/components/AppIcon.vue'
import LoadState from '@/components/LoadState.vue'
import SegTabs from '@/components/SegTabs.vue'
import { getFollowForm, checkin, saveFollow, uploadPhoto } from '@/api/customer'
import { USE_MOCK } from '@/api/request'
import { store } from '@/store/detail'
import { useLoad } from '@/composables/useLoad'
import { fmt } from '@/utils/format'
import { toast, backToDetail, usePageCustomer } from '@/utils/nav'

const KINDS = [
  { id: '跟进', name: '跟进（电话 / 企微 / 来电）' },
  { id: '拜访', name: '拜访（上门）' },
]
const FROM_KEYS = ['task', 'plan', 'order', 'cat', 'way', 'who']
const MAX_PHOTOS = 4

// 小程序不会自动解码页面参数
const dec = (v) => {
  try {
    return decodeURIComponent(v)
  } catch (e) {
    return v
  }
}

let from = {}
const f = reactive({
  kind: '跟进',
  way: '电话',
  who: [],
  text: '',
  tags: [],
  result: '',
  cats: [],
  tasks: [],
  nextDay: '',
  nextText: '',
  photos: [],
})
const saving = ref(false)
const {
  data: o,
  error,
  load,
} = useLoad(
  async () => {
    const d = await getFollowForm(store.id, from)
    Object.assign(f, {
      ...d.defaults,
      who: d.defaults.who.slice(),
      cats: d.defaults.cats.slice(),
      tasks: d.defaults.tasks.slice(),
    })
    if (f.kind === '拜访') doCheckin()
    return d
  },
  { immediate: false },
)
const otherDay = computed(() => !!f.nextDay && !o.value.nextOptions.some((q) => q.day === f.nextDay))

function toggle(k, v) {
  const i = f[k].indexOf(v)
  if (i >= 0) f[k].splice(i, 1)
  else f[k].push(v)
}
function addPhrase(p) {
  f.text += (f.text && !/[。；，\s：]$/.test(f.text) ? '；' : '') + p
}

/* ---------- 上门签到 ---------- */
const ck = reactive({ status: '', data: null, msg: '' })
const locate = () =>
  new Promise((resolve, reject) => {
    uni.getLocation({
      type: 'gcj02',
      success: (r) => resolve({ latitude: r.latitude, longitude: r.longitude }),
      fail: () => reject(new Error('没有拿到定位，请打开定位权限后点「重新定位」')),
    })
  })
async function doCheckin(manual) {
  if (ck.status === 'loading') return
  ck.status = 'loading'
  try {
    // 模拟数据下不弹定位授权，直接用模拟的签到结果
    const pos = USE_MOCK ? {} : await locate()
    ck.data = await checkin(store.id, pos)
    ck.status = 'ok'
    if (manual) toast('已重新定位：距客户地址 ' + ck.data.distance + ' 米')
  } catch (e) {
    ck.status = 'fail'
    ck.msg = e.message || '签到失败，请重试'
  }
}
function setKind(id) {
  f.kind = id
  if (id === '拜访' && ck.status !== 'ok') doCheckin()
}

/* ---------- 照片 ---------- */
function addPhoto() {
  uni.chooseImage({
    count: MAX_PHOTOS - f.photos.length,
    sizeType: ['compressed'],
    success: async (r) => {
      uni.showLoading({ title: '上传中', mask: true })
      try {
        for (const path of r.tempFilePaths.slice(0, MAX_PHOTOS - f.photos.length)) {
          const url = await uploadPhoto(path)
          f.photos.push({ name: '现场照片', url })
        }
      } catch (e) {
        toast(e.message || '图片上传失败')
      } finally {
        uni.hideLoading()
      }
    },
  })
}
const preview = (i) => uni.previewImage({ urls: f.photos.map((p) => p.url), current: f.photos[i].url })

/* ---------- 保存 ---------- */
async function save() {
  if (saving.value) return
  const text = f.text.trim()
  const nextText = f.nextText.trim()
  if (text.length < 5) return toast('请写一下沟通内容，至少 5 个字')
  if (!f.who.length) return toast('请选择沟通对象')
  if (nextText && !f.nextDay) return toast('写了下一步，请选一个日期')
  if (f.kind === '拜访' && ck.status !== 'ok') return toast('还没有签到成功，请先重新定位')
  saving.value = true
  try {
    const r = await saveFollow(store.id, { ...f, text, nextText })
    store.tl = 'all'
    store.back = { tab: 'timeline', goto: 'sec-tl' }
    store.dirty = true
    store.flash = r.closedTasks ? '已保存，并关闭 ' + r.closedTasks + ' 个任务' : '跟进记录已保存'
    backToDetail()
  } catch (e) {
    toast(e.message || '保存失败，请重试')
  } finally {
    saving.value = false
  }
}
function cancel() {
  if (getCurrentPages().length > 1) uni.navigateBack()
  else backToDetail()
}

onLoad((query) => {
  usePageCustomer(query)
  from = {}
  FROM_KEYS.forEach((k) => {
    if (query[k]) from[k] = dec(query[k])
  })
  load()
})
</script>

<style>
.checkin {
  display: flex;
  gap: 12px;
  align-items: center;
  background: var(--fill);
  border-radius: var(--r2);
  padding: 12px;
  margin-top: 16px;
}
.checkin-ic {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: var(--brand-l);
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
}
.checkin-c {
  flex: 1;
  min-width: 0;
}
.checkin-t {
  font-size: 14px;
  font-weight: 600;
  display: block;
}
.checkin-s {
  display: block;
  font-size: 12px;
  color: var(--tx2);
  line-height: 1.5;
  margin: 2px 0;
}
.txa.tall {
  height: 132px;
  box-sizing: border-box;
}
.phs.edit {
  margin-top: 0;
}
.ph.add {
  background: var(--fill);
  color: var(--tx3);
  border: 1px dashed var(--line2);
  box-sizing: border-box;
}
.ph-del {
  position: absolute;
  right: 3px;
  top: 3px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
}
.cks {
  margin-bottom: -12px;
}
.ck {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding: 12px 0;
}
.ck.sep {
  border-top: 1px solid var(--line);
}
.ck.first {
  padding-top: 2px;
}
.ck-box {
  width: 20px;
  height: 20px;
  border-radius: 6px;
  box-shadow: inset 0 0 0 1.5px var(--tx4);
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
  margin-top: 1px;
}
.ck.on .ck-box {
  background: var(--brand);
  box-shadow: none;
}
.ck-c {
  flex: 1;
  min-width: 0;
}
.ck-h {
  font-size: 14px;
  font-weight: 500;
  display: flex;
  gap: 6px;
  align-items: center;
}
.ck-t {
  display: block;
  font-size: 13px;
  color: var(--tx2);
  line-height: 1.55;
  margin-top: 3px;
}
.next-inp {
  margin-top: 10px;
}
</style>
