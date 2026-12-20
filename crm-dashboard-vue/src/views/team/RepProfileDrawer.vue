<script setup>
/* 个人画像抽屉：GET /team/reps/:id
 * 标题里要放画像标签，基础组件 AppDrawer 的标题只支持纯文本，所以这里沿用同一套抽屉结构单独写。
 * 点击在手商机 / 转介绍会关闭本抽屉并打开对应的明细抽屉（与原型一致：同一时间只有一个抽屉）。 */
import { onBeforeUnmount, onMounted } from 'vue'
import { getRepProfile } from '@/api/team'
import { useDetailStore } from '@/stores/detail'
import { useDetailData } from '@/components/detail/useDetailData'
import { fmt } from '@/utils/format'
import { PROFILE_TONE, HEALTH_TONE } from './constants'

const props = defineProps({
  repId: { type: String, required: true },
  /* 当前页面的筛选参数：{ range, teamId } */
  params: { type: Object, default: () => ({}) },
})
const emit = defineEmits(['close'])
const detail = useDetailStore()
const close = () => emit('close')
// 请求失败时关闭（请求层已提示原因），否则再次点击同一个人不会重新请求
const { data: x, open } = useDetailData(() =>
  getRepProfile(props.repId, props.params).catch((e) => {
    close()
    throw e
  }),
)
const onKey = (e) => {
  if (e.key === 'Escape' && open.value && !document.querySelector('.modal.on')) close()
}
onMounted(() => document.addEventListener('keydown', onKey))
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))

function openDetail(type, id) {
  close()
  detail.open(type, id)
}
</script>

<template>
  <Teleport to="body">
    <div class="mask" :class="{ on: open }" @click="close" />
    <aside class="drawer" :class="{ on: open }">
      <div class="dh">
        <div v-if="x">
          <h3>
            {{ x.repName }} <AppTag :tone="PROFILE_TONE[x.profile]">{{ x.profileName }}</AppTag>
          </h3>
          <p>
            {{ x.teamName }} · {{ x.level }}{{ x.joinedAt ? ` · ${fmt.ymd(x.joinedAt)} 入职` : '' }} ·
            {{ x.period.label }}
          </p>
        </div>
        <button class="x" aria-label="关闭" @click="close">×</button>
      </div>
      <div class="db">
        <template v-if="x">
          <div class="mini">
            <div>
              <span>成交（万元）</span><b>{{ fmt.wan(x.wonAmount) }}</b>
            </div>
            <div>
              <span>达成率</span><b>{{ fmt.pct(x.achieveRate, 0) }}</b>
            </div>
            <div>
              <span>赢单率</span><b>{{ fmt.pct(x.winRate, 0) }}</b>
            </div>
            <div>
              <span>跟进次数</span><b>{{ fmt.n(x.followups) }}</b>
            </div>
          </div>
          <div class="mini" style="margin-top: -1px">
            <div>
              <span>新增线索</span><b>{{ x.leads }}</b>
            </div>
            <div>
              <span>转商机率</span><b>{{ fmt.pct(x.convRate, 0) }}</b>
            </div>
            <div>
              <span>在手（万元）</span><b>{{ fmt.wan(x.openAmount) }}</b>
            </div>
            <div>
              <span>转介绍 24h 达标</span><b>{{ fmt.pct(x.referralSlaRate, 0) }}</b>
            </div>
          </div>

          <h4>诊断</h4>
          <div class="note">{{ x.advice }}</div>
          <div v-if="x.flags.length" style="margin-top: 8px">
            <template v-for="(f, i) in x.flags" :key="f">
              {{ i ? ' ' : '' }}<AppTag tone="warn">{{ f }}</AppTag>
            </template>
          </div>

          <h4>在手商机（停滞优先，共 {{ x.openCount }} 个）</h4>
          <table v-if="x.openOpps.length" class="t">
            <tbody>
              <tr v-for="o in x.openOpps" :key="o.id" class="click" @click="openDetail('opp', o.id)">
                <td>
                  {{ o.company }}
                  <div class="m">
                    {{ o.stageName }} · 停留 {{ fmt.days(o.health.dwellDays) }} · {{ fmt.ago(o.lastFollowAt) }}跟进
                  </div>
                </td>
                <td class="nw">
                  <AppTag :tone="HEALTH_TONE[o.health.level]">{{ o.health.levelName }}</AppTag>
                </td>
                <td class="r">{{ fmt.wan(o.amount) }} 万</td>
              </tr>
            </tbody>
          </table>
          <div v-else class="empty" style="padding: 10px 0">暂无在手商机</div>

          <h4>转介绍未成交（共 {{ x.openReferrals }} 条）</h4>
          <table v-if="x.referrals.length" class="t">
            <tbody>
              <tr v-for="c in x.referrals" :key="c.id" class="click" @click="openDetail('referral', c.id)">
                <td>
                  {{ c.company }}
                  <div class="m">{{ c.statusName }} · {{ c.reason || '推进正常' }}</div>
                </td>
                <td class="nw"><RiskTag :level="c.risk" /></td>
                <td class="r">{{ fmt.wan(c.amount) }} 万</td>
              </tr>
            </tbody>
          </table>
          <div v-else class="empty" style="padding: 10px 0">没有未成交的转介绍</div>
        </template>
      </div>
    </aside>
  </Teleport>
</template>
