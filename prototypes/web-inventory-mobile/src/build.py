"""把移动端原型拼成单个 HTML。

数据、计算规则和动作直接取自 PC 原型（../../web-inventory/index.html 的第一段脚本），
不另写一份；PC 原型改了规则，重新跑一遍这个脚本，移动端就跟上。

    python3 prototypes/web-inventory-mobile/src/build.py
"""
import os

d = os.path.dirname(os.path.abspath(__file__))
rd = lambda f: open(os.path.join(d, f), encoding='utf-8').read()

pc = open(os.path.join(d, '..', '..', 'web-inventory', 'index.html'), encoding='utf-8').read()
a = pc.index('<script>') + len('<script>')
core = pc[a:pc.index('</script>', a)]

# PC 版的长篇原型说明不带过来（移动端有自己的逐页说明）
i, j = core.index('function renderNotes(){'), core.index('function goTab(t){')
core = core[:i] + core[j:]

# init() 里只留预置示例数据那一段，改名 mSeed()；PC 的页面初始化不要
i = core.index('function init(){')
k = core.index('/* 预置加工订货', i)
tail = 'renderSide(); renderQuick(); render();\n}'
e = core.index(tail, k)
assert core[e + len(tail):].strip() == '', 'PC 脚本 init() 之后多了内容，检查一下再拼'
core = core[:i] + 'function mSeed(){\n  ' + core[k:e].rstrip() + '\n}\n'

mob = '\n'.join(rd(f) for f in ['m0-shell.js', 'm1-stock.js', 'm1b-scan.js', 'm2-cart.js', 'm3-lock.js', 'm4-mapdocs.js', 'm4b-pack.js', 'm4c-check.js', 'm4d-weigh.js', 'm4e-remind.js', 'm4f-boss.js', 'm5-desk.js'])
assert '</script' not in core and '</script' not in mob

html = f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<title>销售工作台 · 移动端 · 高保真原型</title>
<!-- 本文件由 src/build.py 生成，不要直接改：界面改 src/ 下的文件，规则改 PC 原型，然后重新生成 -->
<style>
{rd('m.css')}</style>
</head>
<body>
<div id="desk">
  <aside id="dleft"></aside>
  <div id="phone"><div id="app">
    <div id="view"></div>
    <nav id="tabbar"></nav>
    <div id="smask" data-act="mClose" hidden></div><div id="sheet" hidden></div>
    <div id="mmask" hidden></div><div id="modal" hidden></div>
    <div id="toasts"></div>
  </div></div>
  <aside id="dright"></aside>
</div>
<script>
/* ===== 以下到下一个 script 标签之前，原样取自 PC 原型（prototypes/web-inventory/index.html）的销售侧脚本 ===== */
{core}</script>
<script>
{mob}</script>
</body>
</html>
"""
out = os.path.join(d, '..', 'index.html')
open(out, 'w', encoding='utf-8').write(html)
print(os.path.normpath(out), len(html))
