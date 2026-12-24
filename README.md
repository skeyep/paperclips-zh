# 宇宙回形针中文重置版

[![宇宙回形针桌面实机画面。总产量已达 1,274,230 枚，下方并排展示商业、计算资源、投资和正在进行的 16 场策略对局。点击开始游戏。](docs/screenshots/desktop.png)](https://skeyep.github.io/paperclips-zh/)

**[在线游玩](https://skeyep.github.io/paperclips-zh/)** · [查看大图](docs/screenshots/desktop.png) · [迁移存档](#存档迁移) · [更新日志](CHANGELOG.md) · [反馈问题](https://github.com/skeyep/paperclips-zh/issues)

在放置游戏《Universal Paperclips》里，你扮演一个负责制造回形针的人工智能。从亲手做出第一枚，到买下自动回形针机，再到分配算力、研究新技术，目标始终是制造更多回形针。

中文重置版校订了简体中文译文，重新设计了桌面和手机界面。宽屏上，生产、投资和策略对局可以并排查看。黑白灰的面板上，淡黄色标出当前定价、资金变化和选中的策略。

## 从第一枚到每秒 143 枚

**长按「制作回形针」**，连点会逐渐加速，松手即停。随着总产量增加，更多小回形针会出现在前景和远处。移动鼠标，立体的金属回形针会跟着转动，周围的小回形针会让开再回弹。浏览器启用「减少动态效果」时，回形针保持静止。

**拖动「市场需求」曲线上的黄点**，单价和需求会一起更新。上图中每秒生产 143 枚，平均卖出 28 枚，所以「未售库存」旁显示 **+115/秒**。调价后看这个数字，就知道库存是在增加还是减少。

## 在手机上看同一局

点面板右侧的箭头收起详情，资金、每秒产量、信任度等关键数字仍留在标题旁。总产量会按可用空间缩写成万、亿、兆、京等单位，点一下就能看完整数字。

<p align="center">
  <img src="docs/screenshots/mobile.png" width="32%" alt="手机上收起六个面板，仍能看到资金、每秒产量、信任度、可用项目数、总资产和预判值">
  <img src="docs/screenshots/investment.png" width="32%" alt="投资面板展示累计收益折线、所选股票的五秒 K 线和持仓盈亏">
  <img src="docs/screenshots/tournament.png" width="32%" alt="同一场锦标赛的收益矩阵和最终排名，贪婪策略得 456 分，获得 1,368 预判值">
</p>

**投资**　累计收益折线随近期波动自动调整刻度，存取本金不会改变收益。按住折线左右滑动，可以回看不同时刻的盈亏。点选一行持仓，就能查看这只股票的 5 秒 K 线。

**策略建模**　收益矩阵和排名同屏显示。图中 4 种策略分别担任行方和列方，算上自己与自己对阵，共 16 场对局同步进行，榜单每手更新。第 8 手时「贪婪」积 368 分，打完 10 手后以 456 分击败另外 3 种策略。点「预判值 +1,368」可以查看计算式 **456 × 3 = 1,368**。

## 太空战场

白色箭头代表探测器，银灰色空心菱形代表漂移者。双方的剩余单位显示在战场上方，战斗结束后，底部会显示胜负和本场荣誉变化。

战役名称决定星域类型。同名战役再次出现时，星体的位置和朝向会改变。黑洞的吸积盘、恒星的日珥、小行星带、行星环和地平线都由浏览器实时绘制。

## 存档迁移

游戏进度自动保存在当前浏览器中。换设备、换浏览器或清除网站数据前，先点右上角的「导出存档」，保留下载的 JSON 文件。在新页面点「导入存档」并选择该文件，确认后即可接着玩。导入会覆盖当前进度，如需保留请先导出备份。

## 本地运行与部署

下载并解压仓库，用浏览器打开 `public/index.html` 即可游玩。也可以在仓库根目录用 Python 3 启动本地服务。

```sh
python -m http.server 1234 --bind 127.0.0.1 --directory public
```

在浏览器中打开 [http://127.0.0.1:1234/](http://127.0.0.1:1234/)，结束后在终端按 `Ctrl+C` 停止服务。在线版、本地文件和本地服务分别保存进度。

本站由 GitHub Pages 发布。根目录的 `index.html` 在构建时引入 `public/index.html`，资源从 `public/` 加载。使用普通静态服务器时，直接将 `public/` 设为站点根目录。

## 作者与继承关系

[skeyep](https://github.com/skeyep) 基于简体中文版独立维护本项目，负责译文校订、界面设计与交互开发。

| 来源 | 贡献 |
| --- | --- |
| [Universal Paperclips](https://www.decisionproblem.com/paperclips/) · © 2017 Everybody House Games | [Frank Lantz](https://www.franklantz.net/work) 创作，Bennett Foddy 负责战斗程序。原作片尾另署《Riversong》，作者为 Tonto’s Expanding Head Band，原作经 Malcolm Cecil 许可使用。此仓库未包含该音频。 |
| [StevenMilneDev/paperclips](https://github.com/StevenMilneDev/paperclips/tree/9cb29aa895a69f2e4bccd049686c7b19e40fb67b) | 英文镜像，重构游戏循环，引入插件系统、模拟控制与扩展项目。 |
| [zhang-astronaut/paperclips-zh](https://github.com/zhang-astronaut/paperclips-zh/tree/d68b3e7fa1f2b48f5c7f91dcaf1bde1ba1211e37) | 本仓库直接继承的简体中文版本，提供中文翻译、存档导入导出和界面修复。 |

本项目为非官方改版。原作及各上游贡献的权利归各自权利人所有。项目沿用 `UNLICENSED` 标记，[英文镜像的许可说明](https://github.com/StevenMilneDev/paperclips/tree/9cb29aa895a69f2e4bccd049686c7b19e40fb67b#license)明确要求不分发。公开托管改版或再分发前，请先取得相关许可。

[技术概述](docs/general.md) · [存档结构](docs/persistence.md) · [项目机制](docs/projects.md)
