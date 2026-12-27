# Reset Radar · GPT 额度重置情报

[打开在线看板](https://visuals-ai.github.io/gpt-reset-radar/) · [查看采集任务](https://github.com/Visuals-AI/gpt-reset-radar/actions/workflows/monitor.yml) · [打赏支持](https://visuals-ai.github.io/gpt-reset-radar/#donate)

Reset Radar 每 3 小时检查 ChatGPT 和 Codex 的公开重置消息。你可以查看下一次重置预告、按日历回看原帖，或比较服务故障、重大节日和模型发布后 24 小时内出现重置记录的比例。

直接看网页无需登录。自行部署后，可通过 SMTP 接收邮件。项目不读取个人用量，也不会操作账户或兑换重置券。

[![深色看板预览，含重置概率、日历、事件统计与情报动态](docs/dashboard.png)](https://visuals-ai.github.io/gpt-reset-radar/)

截图展示采集时的历史快照。最新消息以在线页面的更新时间为准。

## 怎么看数据

- **首页概率**。最新消息含预告且发布未满 24 小时时，显示历史预告中，随后 24 小时内出现完成消息的比例，至少需要 5 条已满 24 小时的预告。其他时候显示最近最多 60 个完整北京时间自然日中有完成消息的天数比例，至少需要 14 天。
- **重置趋势**。图中每个点表示截至该日的 7 个北京时间自然日中，有多少天出现过重置完成记录。同日多次只计一天，最多显示最近 90 天。可点击、拖动或用方向键查看。
- **重置日历**。点击有标记的日期筛选情报。日期按北京时间的发帖时间归档。一条帖子可能同时确认上轮重置和预告下轮重置。
- **事件统计**。点「查看明细」核对事件时间、来源和对应的第一条完成记录。每起事件最多计一次命中。未观察满 24 小时的事件暂不进入分母，少于 10 个样本会标注「小样本」。
- **数据源**。查看本次各渠道采集是否成功。页面的刷新按钮重新加载已发布的快照，手动采集需在 Actions 中运行工作流。

| 事件 | 从何时开始计时 |
| --- | --- |
| 服务故障 | [OpenAI 故障历史](https://status.openai.com/history)中首次出现性能下降或中断的时间。覆盖全部服务，按事件 ID 去重 |
| 重大节日 | 洛杉矶当地零点。包括元旦、美国独立日、美国劳动节、万圣节、美国感恩节、圣诞节 |
| 重大版本发布 | [OpenAI 新闻](https://openai.com/news/rss.xml)的发布时间。按英文标题匹配 Introducing GPT 数字版本和新一代模型首发公告，包含细分型号 |

统计基于 [Retro AI Tracker](https://retroaitracker.com/resets/rss.xml) 转引的 Codex 记录，排除可留存重置券。只统计存档范围内的事件。不同事件的时间窗口可能重叠，同一完成消息可以对应多个事件，因此各项比例不相加。发帖可能延迟，历史比例无法证明因果关系或保证个人到账。参阅 [OpenAI 重置说明](https://help.openai.com/en/articles/20001498-how-resets-work-in-codex)。

## 自行部署

1. Fork 仓库并启用 GitHub Actions。在 **Settings → Pages → Build and deployment** 中选择 **GitHub Actions**。
2. 默认使用 master 分支。若改用其他分支，请同步修改 [工作流](.github/workflows/monitor.yml) 的 push 触发条件。发布前可替换 site/wechat.png 和 site/alipay.png，默认展示原作者的二维码。
3. 在 **Actions → GPT reset monitor → Run workflow** 选择 send。未配置邮件时仅采集并发布网页。只将 site/ 上传到 Pages，请勿在该目录存放密钥或私人信息。

工作流按北京时间每天 01:17、04:17、07:17、10:17、13:17、16:17、19:17、22:17 运行，可能因排队延迟。每次自动运行和手动 send 都会尝试发布新快照。推送到 master 时会更新页面，不发送邮件。

| 手动模式 | 用途 |
| --- | --- |
| preview | 预览最近 72 小时的新命中，不发信、不发布 |
| test-mail | 只发送一封测试邮件 |
| send | 采集、发布，并在已配置邮箱且有新命中时发信 |
| briefing | 手动补发最近 72 小时的情报汇总，忽略已发记录，不改变定时去重状态 |

**自动通知规则**。明确预告不受概率限制。没有有效预告时，首页主指标使用最近最多 60 个完整自然日的重置天数占比，至少需要 14 天。页面显示值达到 **70%（含）** 就发送概率提醒，注明没有明确时间。故障、节日、版本发布的分项统计不单独触发。

按完成记录划分轮次。一次重置完成后开始下一轮。同一轮内概率波动、后续预告和跨来源更新不会重复触发自动提醒。已发记录在 SMTP 接受后保存，手动 briefing 仍可补发。

正式邮件使用深色 HTML 排版，同时附带纯文本。邮件列出预计时间、概率参考、样本量与原帖。仅对含明确相对日期、时刻和支持的时区（PT、PST、PDT、UTC）的表述自动换算北京时间。时间不明确时请核对原帖。

## 可选配置

在 **Settings → Secrets and variables → Actions → Secrets** 中添加 Repository secrets。仅查看公开来源无需配置。启用邮件时请完整填写前四项。

| Secret | 用途 |
| --- | --- |
| SMTP_HOST | 发件服务器。126 邮箱填 smtp.126.com，主机不匹配时自动使用 smtp.126.com 的 465 端口 |
| SMTP_USER | SMTP 登录名，通常是完整邮箱 |
| SMTP_PASSWORD | SMTP 授权码或应用密码 |
| MAIL_TO | 收件邮箱 |
| SMTP_PORT | 默认 465 使用 TLS，其他端口如 587 使用 STARTTLS |
| MAIL_FROM | 默认使用 SMTP_USER，登录名不是邮箱时需另填有效地址 |

默认关注 OpenAI、OpenAIDevs、ChatGPTapp、sama、thsottiaux。可在 **Variables** 添加 X_ACCOUNTS，用逗号分隔账号名，不带 @。仅通过公开存档匹配这些账号，不直接请求 X API。看板公开展示命中的帖子片段和原帖链接。

首次发信回看 72 小时。工作流使用内置 GITHUB_TOKEN 的 contents: write 权限在 monitor-state 分支保存已发送消息的指纹和时间。请允许机器人向该分支推送。SMTP 失败不会标为已发，发送成功但保存失败可能导致下次重发。

## 本地开发

使用 Python 3.10 或更新版本，在仓库根目录运行。网页为静态 HTML、CSS 和 JavaScript，无需前端构建工具。

```powershell
python -m pip install -r py/requirements.txt
python -m unittest discover -s py -v
python -X utf8 py/monitor.py --site
python -m http.server 8000 --bind 127.0.0.1 --directory site
```

打开 [本地看板](http://127.0.0.1:8000/)。只想预览邮件时运行 `python -X utf8 py/monitor.py`。设置进程环境变量后可加 `--test-mail` 或 `--send`，程序不会自动读取 .env。本地去重记录保存在 .state/sent.json。

| 路径 | 内容 |
| --- | --- |
| [py/](py/) | 采集、重置识别、事件统计、邮件、测试和 Python 依赖 |
| [site/](site/) | 看板、重置趋势图、打赏图片和 data.js 快照 |
| [.github/workflows/monitor.yml](.github/workflows/monitor.yml) | 定时、测试、发信和 Pages 部署 |

### 数据限制

除上述来源外，还检查[开发者公告](https://community.openai.com/c/announcements/6.rss)、[更新日志](https://developers.openai.com/codex/changelog/rss.xml)和[状态订阅](https://status.openai.com/history.atom)。邮件使用英文规则筛选，单纯故障、节日或版本发布不会触发重置提醒。图片、隐含表述和仅在正文出现的消息可能漏报。

网页每次从可用来源重新生成，重置存档和发布公告最多回看 180 天，实际长度受订阅源限制。来源异常时请查看 Actions 日志。重置存档不可用时保留上次发布的网页。
