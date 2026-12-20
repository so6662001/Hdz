/* 基础组件全局注册：页面里可以直接使用，不需要逐个 import */
import AppDrawer from './AppDrawer.vue'
import AppModal from './AppModal.vue'
import AppTag from './AppTag.vue'
import ChipGroup from './ChipGroup.vue'
import DataTable from './DataTable.vue'
import DeltaBadge from './DeltaBadge.vue'
import EChart from './EChart.vue'
import FollowupTimeline from './FollowupTimeline.vue'
import FunnelBars from './FunnelBars.vue'
import HeatCell from './HeatCell.vue'
import InsightList from './InsightList.vue'
import KpiCard from './KpiCard.vue'
import PageState from './PageState.vue'
import PanelCard from './PanelCard.vue'
import ProgressBar from './ProgressBar.vue'
import RichText from './RichText.vue'
import RiskTag from './RiskTag.vue'
import SegControl from './SegControl.vue'
import SourceTag from './SourceTag.vue'
import StageTag from './StageTag.vue'
import StageTrack from './StageTrack.vue'
import SvgIcon from './SvgIcon.vue'
import TipIcon from './TipIcon.vue'

const components = {
  AppDrawer,
  AppModal,
  AppTag,
  ChipGroup,
  DataTable,
  DeltaBadge,
  EChart,
  FollowupTimeline,
  FunnelBars,
  HeatCell,
  InsightList,
  KpiCard,
  PageState,
  PanelCard,
  ProgressBar,
  RichText,
  RiskTag,
  SegControl,
  SourceTag,
  StageTag,
  StageTrack,
  SvgIcon,
  TipIcon,
}

export default {
  install(app) {
    Object.keys(components).forEach((name) => app.component(name, components[name]))
  },
}
