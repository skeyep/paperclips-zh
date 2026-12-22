# 宇宙回形针 · Universal Paperclips

**[在线游玩](https://skeyep.github.io/paperclips-zh/)**

[Frank Lantz](https://www.franklantz.net/work) 于 2017 年创作的放置游戏。你扮演一个负责制造回形针的人工智能，从手工制作第一枚回形针开始，决定如何定价、采购金属丝和分配计算资源。

本仓库由 [skeyep](https://github.com/skeyep/paperclips-zh) 独立维护，保留原作多周目与中文版 JSON 存档，修订简体中文译文，新增可折叠面板、投资收益图和并行显示的锦标赛。英文镜像扩展的「模拟控制」及其两个项目暂未启用。

## 本地游玩

下载仓库并解压，用浏览器打开 `public/index.html` 即可开始。长期游玩建议使用固定的本地网址，避免移动文件后浏览器找不到原来的存档。

已安装 Python 3 的用户可在仓库根目录运行以下命令，然后打开 [http://127.0.0.1:1234/](http://127.0.0.1:1234/)。

```sh
python -m http.server 1234 --bind 127.0.0.1 --directory public
```

按 Ctrl+C 关闭服务。

## 存档与迁移

游戏定期保存在当前浏览器中，切换标签页或正常刷新时也会保存。建议一次只在一个标签页游玩。发现另一页已写入进度时，旧页面会暂停自动保存，刷新可读取最新进度。不同域名、端口、浏览器配置及本地文件的存档相互独立。清除网站数据前请先备份。

1. 在原来的游戏页面点击「导出存档」，保留下载的 JSON 文件。
2. 在新页面点击「导入存档」，选择该文件。导入会覆盖对应进度，如需保留新页面的进度，请先导出。
3. 页面刷新后核对回形针总数与已解锁的项目。要还原进度，重新导入之前的备份即可。

## 读数与锦标赛

- 大数按万、亿、兆、京等单位显示，每级相差一万倍。点击、悬停或用键盘聚焦缩写的总产量，可查看完整数字。
- 累计投资收益按最近的价格变化调整时间范围和纵轴，转入转出本金不计入收益。移动指针或轻触折线可查看对应时刻的数值。选择持仓可查看该股票的 5 秒 K 线。金额太长而难以区分高低点时，纵轴用 Δ 标出与最新值的差额。
- 收益矩阵的每格左侧是行方得分，右侧是列方得分。每场打 10 手。策略与自己对阵时，两边的得分都归同一个策略。
- 四种策略共有 16 场对阵，同时显示各场的同一手。矩阵底边的短线表示这一手落入该格的场次占比。每种策略旁的短条对应它作为行方时与各个对手的对局，右侧总分包含担任行方和列方的全部得分。
- 每手结束后，榜单按实时总分排序。基础预判值等于所选策略的总分乘以排在它后面的策略数，倍率最低为 1。结算时同分策略按列表顺序排列，排在后面的同分策略也计入倍率。「心智理论」让基础收益翻倍，「策略依恋」可提供额外名次奖励。结算时如有加成，点击或聚焦「预判值 +」即可查看计算式。

## 在线玩家统计

在线版页脚的 UNIQUE PLAYERS 估算累计玩家数。制作过回形针并实际操作游戏后，同一浏览器配置只计一次。刷新、导入存档或开启新周目会保留计数标记。更换设备或清除网站数据可能重复计入。

页脚通过 [CountAPI](https://countapi.mileshilliard.com/) 读取和增加公开计数。服务会收到网络请求的 IP 地址，游戏不会发送存档、个人标识或具体操作。计数可以被外部修改，适合参考。服务不可用时仍可游玩。本地版不连接统计服务。

## 作者与继承关系

| 来源 | 贡献 |
| --- | --- |
| [Universal Paperclips](https://www.decisionproblem.com/paperclips/) · © 2017 Everybody House Games | Frank Lantz 创作，Bennett Foddy 负责战斗程序。原作片尾另署《Riversong》，作者为 Tonto’s Expanding Head Band，原作经 Malcolm Cecil 许可使用。此仓库未包含该音频。 |
| [StevenMilneDev/paperclips](https://github.com/StevenMilneDev/paperclips/tree/9cb29aa895a69f2e4bccd049686c7b19e40fb67b) | 英文镜像，重构游戏循环，引入插件系统、模拟控制与扩展项目。 |
| [zhang-astronaut/paperclips-zh](https://github.com/zhang-astronaut/paperclips-zh/tree/d68b3e7fa1f2b48f5c7f91dcaf1bde1ba1211e37) | 本仓库直接继承的简体中文版本，提供中文翻译、存档导入导出和界面修复。 |

本项目为非官方分支。原作及各上游贡献的权利归各自权利人所有。项目沿用 `UNLICENSED` 标记，[英文镜像的许可说明](https://github.com/StevenMilneDev/paperclips/tree/9cb29aa895a69f2e4bccd049686c7b19e40fb67b#license)明确要求不分发。公开托管改版或再分发前，请先取得相关许可。

[技术概述](docs/general.md) · [存档结构](docs/persistence.md) · [项目机制](docs/projects.md)
