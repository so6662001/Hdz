/* ECharts 按需引入（SVG 渲染） */
import * as echarts from 'echarts/core'
import { BarChart, LineChart, PieChart, HeatmapChart, RadarChart, ScatterChart } from 'echarts/charts'
import {
  GridComponent,
  TooltipComponent,
  LegendComponent,
  TitleComponent,
  VisualMapComponent,
  MarkLineComponent,
  MarkAreaComponent,
  MarkPointComponent,
  GraphicComponent,
} from 'echarts/components'
import { SVGRenderer } from 'echarts/renderers'

echarts.use([
  BarChart,
  LineChart,
  PieChart,
  HeatmapChart,
  RadarChart,
  ScatterChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  TitleComponent,
  VisualMapComponent,
  MarkLineComponent,
  MarkAreaComponent,
  MarkPointComponent,
  GraphicComponent,
  SVGRenderer,
])

export const PAL = ['#1b4f8a', '#12908a', '#e8590c', '#7a8aa0', '#c9a227', '#5b7db1', '#8fb8b5', '#b7793f']

export const BASE_OPTION = {
  color: PAL,
  animationDuration: 300,
  textStyle: { fontFamily: '-apple-system,"PingFang SC","Microsoft YaHei",sans-serif' },
}

export { echarts }
