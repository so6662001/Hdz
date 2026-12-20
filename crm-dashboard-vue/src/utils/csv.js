import { toast } from '@/composables/useToast'
import { fmt, getServerNow, saveBlob } from './format'

const fileName = (name) => `${name}_${fmt.ymd(getServerNow())}.csv`

/* 把页面上已有的数据导出成 CSV（适合行数不多的汇总表）。
 * columns：[{ title, key, csv: (row) => 文本 }]，csv 省略时取 row[key] */
export function exportCsv(name, columns, rows) {
  const q = (v) => {
    v = v == null ? '' : String(v)
    return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v
  }
  const txt =
    '\ufeff' +
    [columns.map((c) => q(c.title)).join(',')]
      .concat(rows.map((row) => columns.map((c) => q(c.csv ? c.csv(row) : row[c.key])).join(',')))
      .join('\r\n')
  const file = fileName(name)
  saveBlob(new Blob([txt], { type: 'text/csv;charset=utf-8' }), file)
  toast(`已导出 ${rows.length} 行：${file}`)
}

/* 保存后端导出接口返回的文件。count：行数（可选，用于提示） */
export function saveExport(blob, name, count) {
  const file = fileName(name)
  saveBlob(blob, file)
  toast(count == null ? `已导出：${file}` : `已导出 ${count} 行：${file}`)
}
