# GPT 额度重置提醒

GitHub Actions **每 3 小时**（北京时间每天 01:17、04:17、07:17、10:17、13:17、16:17、19:17、22:17）检查最近 72 小时的公开消息。定时任务可能排队，临时预告可能在重置后才被看到。没有新命中就不发邮件。无需提供 ChatGPT 登录凭据。

## 启用

1. 把项目推送到 GitHub 默认分支，启用 Actions。工作流使用内置 GITHUB_TOKEN 的 contents: write 权限维护独立的 monitor-state 分支。请允许机器人向此分支推送。
2. 在仓库 Settings → Secrets and variables → Actions → Secrets 中逐个添加下表的 Repository secrets。不要把邮箱授权码、API 令牌写进代码或日志。
3. 在 Actions → GPT reset monitor → Run workflow 中依次运行 preview（预览）、test-mail（只发一封测试邮件）、send（正式检查并发送）。第一次 send 会检查过去 72 小时，包括已有公告。定时运行默认使用 send。

| Secret | 配置 |
| --- | --- |
| SMTP_HOST | 必填，发件邮箱的 SMTP 服务器，例如 smtp.qq.com |
| SMTP_USER | 必填，SMTP 登录名，通常为完整邮箱 |
| SMTP_PASSWORD | 必填，邮箱服务商提供的 SMTP 授权码或应用密码 |
| MAIL_TO | 必填，收件邮箱 |
| SMTP_PORT | 默认 465 使用 TLS，其他端口如 587 使用 STARTTLS |
| MAIL_FROM | 默认使用 SMTP_USER，登录名不是邮箱时要设置有效发件邮箱 |
| X_BEARER_TOKEN | 可选，具备 X API Recent Search 权限的开发者令牌。未设置时跳过 X，可能漏掉仅在 X 发布的消息 |

X 默认关注 OpenAI、OpenAIDevs、ChatGPTapp、sama 和 thsottiaux。可在同一设置页的 Variables 配置 X_ACCOUNTS 覆盖列表，例如 OpenAI,sama,thsottiaux。无需 @。使用 [X 最近搜索 API](https://docs.x.com/x-api/posts/search-recent-posts)，排除转推，包含回复。请先确认账户访问权限和费用。每次运行重查 72 小时，增加频率会增加请求和可能的费用。

## 来源与判断

- [OpenAI 新闻](https://openai.com/news/rss.xml)、[开发者社区公告区](https://community.openai.com/c/announcements/6.rss)、[ChatGPT 与 Codex 更新日志](https://developers.openai.com/codex/changelog/rss.xml)、[故障动态](https://status.openai.com/history.atom) 均无需密钥。社区帖和个人发言需结合原文核实。
- 同时读取第三方 [Retro AI Tracker](https://retroaitracker.com/resets/rss.xml) 的 Codex 存档，只接受带有关注账号原帖链接的条目。邮件标明转引来源，按 X 帖子 ID 去重。存档可能延迟或遗漏，不能代替 X 实时查询。
- 使用英文规则查找重置预告、已宣布的重置和其他重置线索。邮件提供原文片段、原始链接和北京时间的发布或更新时间。预告中的相对时间和时区保留原文。不会读取个人账户、兑换重置券或推算到账时间。
- 故障、节日、发布新模型或提高额度本身不会触发提醒。[官方说明](https://help.openai.com/en/articles/20001498-how-resets-work-in-codex)区分自动重置、可留存的重置机会与正常刷新。额外重置没有保证的日程，也可能只覆盖指定账户和额度。
- 只检查订阅正文、摘要和 X 文本，不展开文章或图片。英文规则可能误判，尤其是含蓄、跨句或非英语公告。订阅只保留有限条目。工作流使用 UTC 定时表达式 '17 2-23/3 * * *'。
- 同一链接和同一命中句只提醒一次。预告更新为已执行时可以再次提醒。跨平台转发可能重复。发送成功后保存消息指纹和时间，写入时清理超过 90 天的记录。SMTP 失败不记为已发。邮件已发但分支写入失败时，下次可能重发。
- 任一已启用的来源出错时，仍处理其余来源，并将工作流标为失败。请检查 Actions 失败通知。连续中断超过回看窗口可能漏报。

## 本地运行

使用 Python 3.10 或更新版本。程序从进程环境变量读取配置，不会自动加载 .env。默认只预览，正式发送时使用本地 .state/sent.json，与 GitHub 分支互相独立。

```powershell
python -m pip install -r requirements.txt
python -m unittest -v
python -X utf8 monitor.py
python -X utf8 monitor.py --test-mail
python -X utf8 monitor.py --send
```

## 公开看板

[打开 Reset Radar](https://visuals-ai.github.io/gpt-reset-notification/)

向 master 推送会采集并发布网页。定时任务和手动 send 会刷新网页，未配置任何 SMTP 参数时仅采集。仓库 Pages 的发布源应为 GitHub Actions。只发布 site/ 目录。X_ACCOUNTS 中命中的公开帖子也会展示，请只配置希望公开的账号。

本地执行 python monitor.py --site 生成快照，直接打开 site/index.html 即可。Retro AI Tracker 最多回看 180 天，实际受 RSS 长度限制，其余来源回看 72 小时。网页每轮根据当前订阅重新生成。预告与完成按北京时间的发帖日期归档，兼具两种信息的帖子可同时出现在两个筛选中。

当前预告发布未满 24 小时且没有更新的完成消息时，展示已观察满 24 小时的历史预告中，随后 24 小时内有完成记录的占比。其他时间展示最近最多 60 个完整自然日中出现完成消息的天数比例。统计仅使用归档源，不含可兑换重置券。发帖时间与实际生效时间可能不同，历史频率无法预测个人账号到账。

### 事件后 24 小时重置概率

事件按来源分别计算，仅使用重置存档最早记录之后且观察已满 24 小时的样本。事件开始后至第 24 小时（含）有一条或多条完成消息，均算一次命中。页面可点开明细核对原始记录。没有样本时不显示百分比。事件之间可重叠，比例不相加。

- [服务故障](https://status.openai.com/history)覆盖全部服务。按故障 ID 去重，取首次性能下降或中断时间，排除仅有正常状态的记录。
- 节日按洛杉矶时间午夜起算，包括元旦、美国独立日、美国劳动节、万圣节、美国感恩节和圣诞节。
- [GPT 发布公告](https://openai.com/news/rss.xml)按 RSS 发布时间起算，筛选 Introducing GPT 数字版本和新一代模型公告。计入细分型号，排除一般功能更新。

历史范围受各公开来源保留长度限制，自动匹配可能漏报。明细时间统一显示为北京时间。
