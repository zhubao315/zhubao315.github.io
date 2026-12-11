# 多设备视口与无障碍结构基线

- 生成时间：2026-12-11T06:57:27Z
- 来源：https://zhubao315.github.io（Playwright Chromium 固定视口，不是真实设备，不是 axe）
- 检查：48 组（8 视口 × 6 路由），导航成功 48 组

## 汇总

| 检查项 | 异常组数 |
| --- | ---: |
| 导航失败 | 0 |
| 横向溢出 | 0 |
| 图片缺 alt | 0 |
| 控件无可访问名称 | 0 |
| 重复 id | 0 |
| H1 数量 ≠ 1 | 0 |
| 输入框无标签 | 0 |
| 小触摸目标（≤768px） | 30 |

## 异常明细（最多 40 条）


## 已知例外

- 正文内联文本链接（.text-link 及内容区无类名链接）低于 44px：满足 WCAG 2.5.8 AA（≥24px 或间距等效），44px 属 WCAG 2.5.5 增强级；放大命中区会改变行距与品牌排版，暂不处理。
- 颜色对比度、屏幕阅读器与键盘焦点顺序需 axe 扫描与人工真机复核，本脚本不覆盖。

- 320px /: overflow=false alt=0 name=0 dupId=0 h1=1 label=0 small=8 [{"tag":"A","cls":"text-link","w":97,"h":21},{"tag":"A","cls":"text-link","w":106,"h":21},{"tag":"A","cls":"text-link","w":69,"h":21}]
- 320px /work/: overflow=false alt=0 name=0 dupId=0 h1=1 label=0 small=8 [{"tag":"A","cls":"","w":22,"h":16},{"tag":"A","cls":"text-link text-link--small","w":66,"h":20},{"tag":"A","cls":"text-link text-link--small text-link--mu","w":51,"h":20}]
- 320px /repositories/: overflow=false alt=0 name=0 dupId=0 h1=1 label=0 small=8 [{"tag":"A","cls":"","w":112,"h":24},{"tag":"A","cls":"","w":24,"h":20},{"tag":"A","cls":"","w":45,"h":20}]
- 320px /about/: overflow=false alt=0 name=0 dupId=0 h1=1 label=0 small=8 [{"tag":"A","cls":"","w":22,"h":16},{"tag":"A","cls":"text-link","w":68,"h":21},{"tag":"A","cls":"text-link","w":106,"h":21}]
- 320px /books/: overflow=false alt=0 name=0 dupId=0 h1=1 label=0 small=8 [{"tag":"A","cls":"","w":22,"h":16},{"tag":"A","cls":"","w":54,"h":36},{"tag":"A","cls":"","w":54,"h":36}]
- 320px /think/: overflow=false alt=0 name=0 dupId=0 h1=1 label=0 small=8 [{"tag":"A","cls":"","w":22,"h":16},{"tag":"A","cls":"","w":279,"h":38},{"tag":"A","cls":"","w":279,"h":38}]
- 360px /: overflow=false alt=0 name=0 dupId=0 h1=1 label=0 small=8 [{"tag":"A","cls":"text-link","w":97,"h":21},{"tag":"A","cls":"text-link","w":106,"h":21},{"tag":"A","cls":"text-link","w":69,"h":21}]
- 360px /work/: overflow=false alt=0 name=0 dupId=0 h1=1 label=0 small=8 [{"tag":"A","cls":"","w":22,"h":16},{"tag":"A","cls":"text-link text-link--small","w":66,"h":20},{"tag":"A","cls":"text-link text-link--small text-link--mu","w":51,"h":20}]
- 360px /repositories/: overflow=false alt=0 name=0 dupId=0 h1=1 label=0 small=8 [{"tag":"A","cls":"","w":112,"h":24},{"tag":"A","cls":"","w":24,"h":20},{"tag":"A","cls":"","w":45,"h":20}]
- 360px /about/: overflow=false alt=0 name=0 dupId=0 h1=1 label=0 small=8 [{"tag":"A","cls":"","w":22,"h":16},{"tag":"A","cls":"text-link","w":68,"h":21},{"tag":"A","cls":"text-link","w":106,"h":21}]
- 360px /books/: overflow=false alt=0 name=0 dupId=0 h1=1 label=0 small=8 [{"tag":"A","cls":"","w":22,"h":16},{"tag":"A","cls":"","w":158,"h":34},{"tag":"A","cls":"","w":54,"h":36}]
- 360px /think/: overflow=false alt=0 name=0 dupId=0 h1=1 label=0 small=8 [{"tag":"A","cls":"","w":22,"h":16},{"tag":"A","cls":"","w":319,"h":38},{"tag":"A","cls":"","w":319,"h":38}]
- 390px /: overflow=false alt=0 name=0 dupId=0 h1=1 label=0 small=8 [{"tag":"A","cls":"text-link","w":97,"h":21},{"tag":"A","cls":"text-link","w":106,"h":21},{"tag":"A","cls":"text-link","w":69,"h":21}]
- 390px /work/: overflow=false alt=0 name=0 dupId=0 h1=1 label=0 small=8 [{"tag":"A","cls":"","w":22,"h":16},{"tag":"A","cls":"text-link text-link--small","w":66,"h":20},{"tag":"A","cls":"text-link text-link--small text-link--mu","w":51,"h":20}]
- 390px /repositories/: overflow=false alt=0 name=0 dupId=0 h1=1 label=0 small=8 [{"tag":"A","cls":"","w":112,"h":24},{"tag":"A","cls":"","w":24,"h":20},{"tag":"A","cls":"","w":45,"h":20}]
- 390px /about/: overflow=false alt=0 name=0 dupId=0 h1=1 label=0 small=8 [{"tag":"A","cls":"","w":22,"h":16},{"tag":"A","cls":"text-link","w":68,"h":21},{"tag":"A","cls":"text-link","w":106,"h":21}]
- 390px /books/: overflow=false alt=0 name=0 dupId=0 h1=1 label=0 small=8 [{"tag":"A","cls":"","w":22,"h":16},{"tag":"A","cls":"","w":158,"h":34},{"tag":"A","cls":"","w":54,"h":36}]
- 390px /think/: overflow=false alt=0 name=0 dupId=0 h1=1 label=0 small=8 [{"tag":"A","cls":"","w":22,"h":16},{"tag":"A","cls":"","w":349,"h":38},{"tag":"A","cls":"","w":349,"h":38}]
- 430px /: overflow=false alt=0 name=0 dupId=0 h1=1 label=0 small=8 [{"tag":"A","cls":"text-link","w":97,"h":21},{"tag":"A","cls":"text-link","w":106,"h":21},{"tag":"A","cls":"text-link","w":69,"h":21}]
- 430px /work/: overflow=false alt=0 name=0 dupId=0 h1=1 label=0 small=8 [{"tag":"A","cls":"","w":22,"h":16},{"tag":"A","cls":"text-link text-link--small","w":66,"h":20},{"tag":"A","cls":"text-link text-link--small text-link--mu","w":51,"h":20}]
- 430px /repositories/: overflow=false alt=0 name=0 dupId=0 h1=1 label=0 small=8 [{"tag":"A","cls":"","w":112,"h":24},{"tag":"A","cls":"","w":24,"h":20},{"tag":"A","cls":"","w":45,"h":20}]
- 430px /about/: overflow=false alt=0 name=0 dupId=0 h1=1 label=0 small=8 [{"tag":"A","cls":"","w":22,"h":16},{"tag":"A","cls":"text-link","w":68,"h":21},{"tag":"A","cls":"text-link","w":106,"h":21}]
- 430px /books/: overflow=false alt=0 name=0 dupId=0 h1=1 label=0 small=8 [{"tag":"A","cls":"","w":22,"h":16},{"tag":"A","cls":"","w":158,"h":34},{"tag":"A","cls":"","w":54,"h":36}]
- 430px /think/: overflow=false alt=0 name=0 dupId=0 h1=1 label=0 small=8 [{"tag":"A","cls":"","w":22,"h":16},{"tag":"A","cls":"","w":389,"h":38},{"tag":"A","cls":"","w":389,"h":38}]
- 768px /: overflow=false alt=0 name=0 dupId=0 h1=1 label=0 small=8 [{"tag":"A","cls":"text-link","w":97,"h":21},{"tag":"A","cls":"text-link","w":106,"h":21},{"tag":"A","cls":"text-link","w":69,"h":21}]
- 768px /work/: overflow=false alt=0 name=0 dupId=0 h1=1 label=0 small=8 [{"tag":"A","cls":"","w":22,"h":16},{"tag":"A","cls":"","w":80,"h":33},{"tag":"A","cls":"text-link text-link--small","w":66,"h":20}]
- 768px /repositories/: overflow=false alt=0 name=0 dupId=0 h1=1 label=0 small=8 [{"tag":"A","cls":"","w":112,"h":24},{"tag":"A","cls":"","w":24,"h":20},{"tag":"A","cls":"","w":45,"h":20}]
- 768px /about/: overflow=false alt=0 name=0 dupId=0 h1=1 label=0 small=8 [{"tag":"A","cls":"","w":22,"h":16},{"tag":"A","cls":"text-link","w":68,"h":21},{"tag":"A","cls":"text-link","w":106,"h":21}]
- 768px /books/: overflow=false alt=0 name=0 dupId=0 h1=1 label=0 small=8 [{"tag":"A","cls":"","w":22,"h":16},{"tag":"A","cls":"","w":158,"h":34},{"tag":"A","cls":"","w":54,"h":36}]
- 768px /think/: overflow=false alt=0 name=0 dupId=0 h1=1 label=0 small=8 [{"tag":"A","cls":"","w":22,"h":16},{"tag":"A","cls":"","w":650,"h":38},{"tag":"A","cls":"","w":650,"h":38}]
