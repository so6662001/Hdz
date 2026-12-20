/* 各报表共用的取名函数 */
import { db } from '../../db'

const C = db

/* 销售姓名；线索尚未分配时为「未分配」 */
export const rn = (id) => (id ? C.rep(id).name : '未分配')

/* 销售所在团队 */
export const tn = (id) => (id ? C.team(C.rep(id).team).name : null)
