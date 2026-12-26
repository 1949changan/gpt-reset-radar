"""Collect public reset announcements and optionally send one digest."""
import argparse
import calendar
import hashlib
import json
import os
import re
import smtplib
import ssl
import sys
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from html.parser import HTMLParser
from pathlib import Path

import feedparser
import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

UTC = timezone.utc
BEIJING = timezone(timedelta(hours=8))
ARCHIVE = "Retro AI Tracker"
FEEDS = {
    ARCHIVE: "https://retroaitracker.com/resets/rss.xml",
    "OpenAI 新闻": "https://openai.com/news/rss.xml",
    "开发者公告": "https://community.openai.com/c/announcements/6.rss",
    "ChatGPT / Codex 更新": "https://developers.openai.com/codex/changelog/rss.xml",
    "OpenAI 状态": "https://status.openai.com/history.atom",
}
ACCOUNTS = "OpenAI,OpenAIDevs,ChatGPTapp,sama,thsottiaux"


@dataclass(frozen=True)
class Post:
    source: str
    url: str
    date: datetime
    text: str


class PlainText(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []

    def handle_data(self, data):
        self.parts.append(data)

    def handle_starttag(self, tag, attrs):
        if tag in ("br", "p", "li", "div", "h2"):
            self.parts.append("\n")


def parse_feed(source, data, since):
    feed = feedparser.parse(data)
    if not feed.entries:
        raise ValueError("订阅为空或格式错误")
    dated = 0
    for item in feed.entries:
        timestamp = item.get("updated_parsed") or item.get("published_parsed")
        if not timestamp or not item.get("link"):
            continue
        dated += 1
        date = datetime.fromtimestamp(calendar.timegm(timestamp), UTC)
        if date < since:
            continue
        parser = PlainText()
        parser.feed(item.get("title", "") + "<br>" + item.get("summary", ""))
        for part in item.get("content", []):
            parser.feed("<br>" + part.value)
        text = "".join(parser.parts)
        if source == ARCHIVE:
            original = re.search(r"Original post: https://x\.com/(\w+)/status/(\d+)\b", text)
            if "Codex " not in item.title or not original:
                continue
            name, tweet_id = original.groups()
            names = os.getenv("X_ACCOUNTS") or ACCOUNTS
            if name.lower() not in {n.strip().lower() for n in names.split(",")}:
                continue
            yield Post(f"{ARCHIVE} 转引 @{name}", f"https://x.com/{name}/status/{tweet_id}", date, text)
        else:
            yield Post(source, item.link, date, text)
    if not dated:
        raise ValueError("订阅缺少日期或链接")


def x_posts(session, token, since):
    names = os.getenv("X_ACCOUNTS") or ACCOUNTS
    handles = [x.strip() for x in names.split(",")]
    if not all(re.fullmatch(r"\w{1,15}", x, re.ASCII) for x in handles):
        raise ValueError("X_ACCOUNTS 格式错误")
    query = "(" + " OR ".join("from:" + x for x in handles) + ") -is:retweet"
    params = {"query": query, "max_results": 100, "tweet.fields": "created_at,author_id,note_tweet",
              "expansions": "author_id", "start_time": since.strftime("%Y-%m-%dT%H:%M:%SZ")}
    while True:
        response = session.get("https://api.x.com/2/tweets/search/recent", params=params,
                               headers={"Authorization": "Bearer " + token}, timeout=25)
        response.raise_for_status()
        page = response.json()
        if page.get("errors"):
            raise ValueError("X 返回不完整结果")
        users = {u["id"]: u["username"] for u in page.get("includes", {}).get("users", [])}
        for tweet in page.get("data", []):
            name = users[tweet["author_id"]]
            yield Post("X @" + name, f"https://x.com/{name}/status/{tweet['id']}",
                       datetime.fromisoformat(tweet["created_at"].replace("Z", "+00:00")),
                       tweet.get("note_tweet", {}).get("text") or tweet["text"])
        cursor = page["meta"].get("next_token")
        if not cursor:
            return
        params["next_token"] = cursor


RESET = r"\b(?:reset(?:s|ting)?|refresh(?:ed|ing)?|replenish(?:ed|ing)?)\b"
LIMIT = r"\b(?:limits?|quotas?|allowances?|usage|caps?)\b"
EXCLUDE = re.compile(
    r"\b(?:no|not|never|won't|isn't|aren't|can't|cannot|didn't|hasn't|haven't|don't|"
    r"may|might|could|should|if|rumor|wish|hope|maybe|usually|normally|automatically every|"
    r"every|password|token reset|reset token|how to|banked|redeem|referral|"
    r"scheduled refresh|incorrectly|unexpectedly|failed|unable|bug|issue|investigating|delayed)\b"
    r"|\bresets? (?:daily|weekly|monthly)\b|\bapi (?:rate )?limits?\b|\?"
)
SIGNAL = re.compile(
    r"\b(?:we|i)(?:'re|'ve|'ll| are| have| will| just| plan to| going to| also| now| already| all| be)* "
    + RESET + r"|\b(?:will|going to|scheduled to|planning to|plan to|about to|have been|has been|were|was|are being) "
    r"(?:be )?" + RESET + r"|\b(?:everyone|everybody|all users|all plans|global|full reset|"
    r"today|tomorrow|tonight|yesterday|just reset|now reset|reset now|resetting|reset at)\b"
)


def match(post):
    body = re.sub(r"https?://\S+", "", post.text.replace("**", ""))
    for m in re.finditer(r"(?:[^.!?\n]|(?<=\d)\.(?=\d))+[.!?]?", body):
        line = " ".join(m.group().lower().replace("’", "'").split())
        short_plan = (post.source.startswith(("X @", ARCHIVE)) and
                      re.search(r"\breset (?:lands|landing|will land) (?:before|by|at|today|tomorrow|tonight)\b", line))
        if short_plan and not EXCLUDE.search(line):
            return "重置预告", " ".join(body.split())[:1050], line
        if EXCLUDE.search(line) or not re.search(RESET, line) or not SIGNAL.search(line):
            continue
        if not (re.search(LIMIT, line) or re.search(r"\b(?:full|global|codex) reset\b|\breset (?:for )?(?:everyone|everybody|all users)\b", line)):
            continue
        if re.search(r"\b(?:will|going to|scheduled|planning|plan to|tomorrow|tonight|reset at|we'll|about to)\b", line):
            kind = "重置预告"
        elif re.search(r"\b(?:we(?:'ve| have)? (?:just )?reset|have been reset|has been reset|were reset|was reset)\b", line):
            kind = "已宣布重置"
        else:
            kind = "重置线索"
        # Preserve the stated time and adjacent context, including relative dates.
        snippet = " ".join(body.split())
        pivot = " ".join(m.group().split())[:60]
        offset = max(0, snippet.find(pivot) - 140)
        return kind, snippet[offset:offset + 1050], line


def digest(posts, seen, now):
    pending = {}
    blocks = []
    kinds = set()
    for post in sorted(posts, key=lambda p: p.date, reverse=True):
        result = match(post)
        if not result:
            continue
        kind, snippet, line = result
        tweet = re.fullmatch(r"https://x\.com/\w+/status/(\d+)", post.url)
        identity = "tweet:" + tweet[1] if tweet else post.url + "\n" + line
        key = hashlib.sha256(identity.encode()).hexdigest()
        if key in seen or key in pending:
            continue
        pending[key] = now.isoformat()
        kinds.add(kind)
        stamp = post.date.astimezone(BEIJING).strftime("%Y-%m-%d %H:%M")
        blocks.append(f"【{kind}】{post.source}\n发布或更新于 {stamp}（北京时间）\n{snippet}\n{post.url}")
    title = " / ".join(sorted(kinds))
    intro = "以下为规则筛选的公告。重置时间、时区和适用套餐以原文为准，请在用量页确认到账。"
    return pending, f"[GPT 额度] {title}（{len(blocks)} 条）", "\n\n".join([intro] + blocks)


def send(subject, body):
    env = os.environ
    host, user, password = (env[k] for k in ("SMTP_HOST", "SMTP_USER", "SMTP_PASSWORD"))
    port = int(env.get("SMTP_PORT") or 465)
    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = env.get("MAIL_FROM") or user
    message["To"] = env["MAIL_TO"]
    message.set_content(body)
    context = ssl.create_default_context()
    client = smtplib.SMTP_SSL(host, port, timeout=30, context=context) if port == 465 else smtplib.SMTP(host, port, timeout=30)
    with client:
        if port != 465:
            client.starttls(context=context)
        client.login(user, password)
        client.send_message(message)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--state", type=Path, default=Path(__file__).resolve().parents[1] / ".state/sent.json")
    parser.add_argument("--site", action="store_true")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--send", action="store_true")
    mode.add_argument("--test-mail", action="store_true")
    args = parser.parse_args()
    if args.test_mail:
        send("[GPT 额度] 测试邮件", "邮件通道已连通。这是一封测试邮件。")
        return 0
    now = datetime.now(UTC)
    since = now - timedelta(hours=72)
    session = requests.Session()
    session.headers["User-Agent"] = "Mozilla/5.0 (compatible; ResetMonitor/1.0)"
    session.mount("https://", HTTPAdapter(max_retries=Retry(total=2, backoff_factor=1,
                  status_forcelist=[500, 502, 503, 504], respect_retry_after_header=False)))

    from events import HISTORY, NEWS, STATUS, incidents, releases

    def fetch(source):
        if source == "X":
            return x_posts(session, token, since)
        response = session.get(FEEDS[source], timeout=30)
        response.raise_for_status()
        start = now - timedelta(days=180) if args.site and source in (ARCHIVE, NEWS) else since
        return parse_feed(source, response.content, start)

    token = os.getenv("X_BEARER_TOKEN")
    if not token:
        print("::warning::未配置 X_BEARER_TOKEN，跳过 X")
    posts, failures, history, launches = [], [], [], None
    for source in (["X"] if token else []) + list(FEEDS):
        try:
            items = list(fetch(source))
            if args.site and source == NEWS:
                launches = releases(items)
                items = [p for p in items if p.date >= since]
            history.extend(items)
            items = [p for p in items if p.date >= since]
            posts.extend(items)
            print(f"{source} 最近 72 小时 {len(items)} 条")
        except Exception as exc:
            failures.append(source)
            code = getattr(getattr(exc, "response", None), "status_code", "")
            print(f"::error::{source} 抓取失败 {type(exc).__name__} {code}")
    if args.site and ARCHIVE not in failures:
        from dashboard import build
        outages = None
        try:
            response = session.get(HISTORY, timeout=30)
            response.raise_for_status()
            outages = incidents(response.content.decode("utf8"))
        except Exception as exc:
            failures.append(STATUS)
            print(f"::error::{STATUS} 抓取失败 {type(exc).__name__}")
        build(history, now, failures, {**FEEDS, STATUS: HISTORY}, token, match, outages, launches)
    seen = json.loads(args.state.read_text("utf-8")) if args.state.exists() else {}
    pending, subject, body = digest(posts, seen, now)
    print(f"新提醒 {len(pending)} 条")
    if not args.send:
        if pending:
            print(subject, body, sep="\n")
    elif not all(os.getenv(k) for k in ("SMTP_HOST", "SMTP_USER", "SMTP_PASSWORD", "MAIL_TO")):
        print("::error::邮件配置不完整")
        return 1
    elif pending:
        send(subject, body)
        seen.update(pending)
        recent = {k: v for k, v in seen.items() if datetime.fromisoformat(v) > now - timedelta(days=90)}
        args.state.parent.mkdir(parents=True, exist_ok=True)
        tmp = args.state.with_suffix(".tmp")
        tmp.write_text(json.dumps(recent, indent=2), "utf-8")
        tmp.replace(args.state)
        args.state.with_name("delivered").touch()
    return int(bool(failures))


if __name__ == "__main__":
    sys.exit(main())
