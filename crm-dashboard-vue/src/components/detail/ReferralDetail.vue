<script setup>
/* 转介绍闭环明细抽屉：GET /referrals/:id，可催办、改派 */
import { watch } from 'vue'
import { getReferral, urgeReferrals } from '@/api/referral'
import { useDetailStore } from '@/stores/detail'
import { toast } from '@/composables/useToast'
import { fmt } from '@/utils/format'
import { useDetailData } from './useDetailData'

const props = defineProps({ id: { type: String, required: true } })
const emit = defineEmits(['close'])
const detail = useDetailStore()
const { data: c, open, load } = useDetailData(() => getReferral(props.id))

// 改派成功后刷新抽屉内容
watch(
  () => detail.version,
  () => load().catch(() => {}),
)

async function urge() {
  const res = await urgeReferrals([props.id])
  toast(`已向 ${res.repNames.join('、')}发送催办（企业微信 + CRM 待办），并抄送其主管`)
  detail.touch()
}

const statusTone = (x) => (x.open ? 'acc' : x.status === 'WON' ? 'ok' : '')
</script>

<template>
  <AppDrawer
    :model-value="open"
    :title="c ? c.company : ''"
    :sub="c ? `${c.id} · 客服转介绍 · ${c.statusName}` : ''"
    @update:model-value="emit('close')"
  >
    <template v-if="c">
      <div class="kv k3">
        <div>
          <span>当前状态</span>
          <b>
            <AppTag :tone="statusTone(c)">{{ c.statusName }}</AppTag>
            <RiskTag v-if="c.open" :level="c.risk" style="margin-left: 4px" />
          </b>
        </div>
        <div>
          <span>{{ c.amountEstimated ? '预估金额' : '商机金额' }}</span><b class="num">{{ fmt.wan(c.amount) }} 万元</b>
        </div>
        <div>
          <span>账龄</span><b class="num">{{ c.ageDays }} 天</b>
        </div>
        <div>
          <span>转介绍人（客服）</span><b>{{ c.referrerName }}</b>
        </div>
        <div>
          <span>接收销售</span><b>{{ c.ownerName || '未分配' }}{{ c.ownerName ? ' · ' + c.teamName : '' }}</b>
        </div>
        <div>
          <span>最近跟进</span><b>{{ c.lastFollowAt ? fmt.ago(c.lastFollowAt) : '无' }}</b>
        </div>
        <div>
          <span>联系人</span><b>{{ c.contact }}</b>
        </div>
        <div>
          <span>行业 / 区域</span><b>{{ c.industry }} · {{ c.region }}</b>
        </div>
        <div>
          <span>下次计划</span>
          <b v-if="!c.open">—</b>
          <b v-else-if="c.nextPlanAt">{{ fmt.date(c.nextPlanAt) }}{{ c.nextPlanLate ? '（已过期）' : '' }}</b>
          <b v-else>未约定</b>
        </div>
      </div>

      <div v-if="c.open && c.reasons.length && c.risk > 1" style="margin-top: 10px">
        <AppTag v-for="x in c.reasons" :key="x" :tone="c.risk >= 3 ? 'bad' : 'warn'" style="margin-right: 4px">{{
          x
        }}</AppTag>
      </div>
      <div v-if="c.urgedAt" class="note" style="margin-top: 8px">
        已于 {{ fmt.dt(c.urgedAt) }} 催办，系统将在 24 小时后复查；仍无跟进则升级至销售主管。
      </div>

      <template v-if="c.opp && c.opp.status === 'OPEN'">
        <h4>商机阶段</h4>
        <StageTrack :track="c.opp.track" />
      </template>

      <h4>转介绍闭环时间线</h4>
      <ul class="tl">
        <li v-for="(x, i) in c.timeline" :key="i" :class="x.type">
          <div class="tm">{{ x.at ? fmt.dt(x.at) : '—' }}</div>
          <div><RichText :text="x.title" /></div>
          <div v-if="x.desc" style="color: #8a94a2; font-size: 12px">{{ x.desc }}</div>
        </li>
      </ul>

      <h4>跟进记录（共 {{ c.followupTotal }} 次，最近 {{ c.followups.length }} 条）</h4>
      <FollowupTimeline :list="c.followups" />
    </template>

    <template v-if="c && c.open" #footer>
      <button class="btn" @click="detail.openAssign(c.id)">
        <SvgIcon name="swap" />{{ c.ownerId ? '改派' : '分配' }}
      </button>
      <button v-if="c.ownerId" class="btn acc" @click="urge">
        <SvgIcon name="bell" />{{ c.urgedAt ? '再次催办' : '催办销售' }}
      </button>
    </template>
  </AppDrawer>
</template>
