"""Render an evidence-based briefing for both plain text and HTML readers."""
import re
from datetime import datetime, timedelta, timezone
from html import escape
from zoneinfo import ZoneInfo

from dashboard import analyze, collect_rows

BEIJING = timezone(timedelta(hours=8))
SITE = "https://visuals-ai.github.io/gpt-reset-radar/"


def deadline(quote, posted):
    """Only convert unambiguous relative dates with an explicit timezone."""
    pattern = (r"\b(today|tomorrow)\s+(by|before|at)\s+"
               r"(1[0-2]|0?[1-9])(?::([0-5]\d))?\s*(am|pm)\s*(pst|pdt|pt|utc)\b")
    other = (r"\b(by|before|at)\s+(1[0-2]|0?[1-9])(?::([0-5]\d))?\s*"
             r"(am|pm)\s*(pst|pdt|pt|utc)\s+(today|tomorrow)\b")
    # Some posts put the relative date and the time in consecutive sentences.
    text = re.sub(r"\b(tomorrow|today)\b[^.!?]{0,100}\.\s+lands\s+(?=by |before |at )",
                  r"\1 ", quote.lower())
    if found := re.search(pattern, text):
        when, relation, hours, minutes, period, tz = found.groups()
    elif found := re.search(other, text):
        relation, hours, minutes, period, tz, when = found.groups()
    else:
        return None
    zone = {"pt": ZoneInfo("America/Los_Angeles"), "utc": timezone.utc,
            "pst": timezone(timedelta(hours=-8)), "pdt": timezone(timedelta(hours=-7))}[tz]
    local = posted.astimezone(zone) + timedelta(days=int(when == "tomorrow"))
    hour = int(hours) % 12 + (12 if period == "pm" else 0)
    target = local.replace(hour=hour, minute=int(minutes or 0), second=0, microsecond=0)
    return target.astimezone(BEIJING), " 前" if relation != "at" else ""


THRESHOLD = 70


def active_plan(rows, now):
    latest = next((r for r in rows if r["plan"] or r["done"]), None)
    if not latest or not latest["plan"]:
        return False
    posted = datetime.fromisoformat(latest["time"])
    timing = deadline(latest["quote"], posted)
    return timedelta(0) <= now-posted < timedelta(days=1) and (not timing or timing[0] > now)


def percentage(stats, active):
    a, b, minimum = ((stats["hits"], stats["plans"], 5) if active else
                     (stats["activeDays"], stats["days"], 14))
    return (200*a+b)//(2*b) if b >= minimum else None


def forecast(rows, now):
    latest = next((r for r in rows if r["plan"] or r["done"]), None)
    title = "暂无明确的下次重置时间"
    basis = "尚未找到有效的重置预告。"
    active = active_plan(rows, now)
    if latest:
        posted = datetime.fromisoformat(latest["time"])
        timing = deadline(latest["quote"], posted) if latest["plan"] else None
        if timing and timing[0] <= now:
            active = False
            basis = "上次预告时间已过，请查看个人用量确认是否生效。"
        elif active:
            second = "second reset" in latest["quote"].lower()
            phase = "第二轮重置" if second else "重置"
            if timing:
                title = phase + "预计在 " + timing[0].strftime("%m 月 %d 日 %H:%M") + timing[1] + "生效"
            else:
                title = "已有预告，具体时间请核对原帖"
            by = latest["source"].split("转引 ")[-1]
            if second and latest["done"]:
                basis = by + " 表示首轮重置已基本完成，并预告了第二轮。"
            else:
                basis = by + " 发布了重置预告，时间和适用范围以原文为准。"
        elif latest["done"] and not latest["plan"]:
            basis = "已有重置完成消息，尚未看到下一轮预告。"
    stats = analyze(rows, now)
    if active:
        a, b = stats["hits"], stats["plans"]
        note = f"过去 {b} 条已观察满 24 小时的预告中，{a} 条在发帖后 24 小时内出现完成记录。"
        label = "预告后 24 小时重置概率参考"
    else:
        a, b = stats["activeDays"], stats["days"]
        note = f"最近 {b} 个完整自然日中，有 {a} 天出现重置完成记录。"
        label = "日常重置频率参考"
    value = percentage(stats, active)
    rate = f"{value}%" if value is not None else "样本不足"
    return title, basis, label, rate, note


def compose(history, alerts, now, match, *, probability_only=False):
    rows = collect_rows(history, match)
    title, basis, label, rate, note = forecast(rows, now)
    subject = f"[Reset Radar] {title}（北京时间） · {label} {rate}"
    stamp = now.astimezone(BEIJING).strftime("%Y-%m-%d %H:%M")
    caveat = "历史比例仅供参考，不能保证个人账号在预告时间前到账。"
    if probability_only:
        title = "重置概率提醒 · 暂无明确预告"
        subject = f"[Reset Radar] 重置概率参考 {rate} · 暂无明确预告"
        basis = f"首页日常基准达到 {THRESHOLD}% 提醒线，尚无具体重置时间。"
        caveat = "历史频率不能预测个人账号何时到账。"
    plain = [title + "（北京时间）", basis, label + " " + rate, note, caveat, "情报依据"]
    blocks = []
    for post in alerts:
        row = next((r for r in rows if r["url"] == post.url), None)
        if not row:
            continue
        time = post.date.astimezone(BEIJING).strftime("%Y-%m-%d %H:%M")
        source = time + " · " + row["source"]
        plain.extend([source, row["quote"], post.url])
        blocks.append(f"""<div style="border-top:1px solid #284058;padding:16px 0">
        <div style="color:#a9bfd6;font-size:13px">{escape(source)}</div>
        <p style="margin:6px 0;color:#ebf5ff">{escape(row['quote'])}</p>
        <a href="{escape(post.url)}" style="color:#63e8ff">查看原帖 ↗</a></div>""")
    if probability_only:
        evidence = "统计来自 Retro AI Tracker 的 Codex 重置完成记录。同一天多次重置只计一天，不含可兑换重置券。"
        plain.append(evidence)
        blocks.append(f'<p style="color:#bed1e5">{evidence}</p>')
    plain.append(SITE)
    html = f"""<!doctype html><html lang="zh-CN"><meta charset="utf-8">
    <body style="margin:0;background:#070e1b">
    <table role="presentation" width="100%" bgcolor="#070e1b" cellpadding="0" cellspacing="0">
    <tr><td align="center" style="padding:24px 12px">
    <div style="max-width:600px;text-align:left;font:15px/1.65 Arial,'Microsoft YaHei',sans-serif;color:#ebf5ff">
    <div style="color:#63e8ff;font-size:21px;font-weight:bold">◎ Reset Radar</div>
    <div style="color:#9dafc7;font-size:13px;margin:2px 0 18px">GPT 重置情报　·　{stamp} 北京时间</div>
    <div style="background:#0b2036;border:1px solid #25516e;border-radius:15px;padding:22px">
    <div style="color:#63e8ff;font-size:13px">预计重置时间 · 北京时间</div>
    <h1 style="font-size:23px;line-height:1.4;margin:6px 0 10px;color:#ebf5ff">{escape(title)}</h1>
    <div style="color:#bed1e5">{escape(basis)}</div>
    <div style="border-top:1px solid #25516e;margin-top:18px;padding-top:16px">{label}</div>
    <b style="font-size:46px;color:#92f3ff;line-height:1.35">{rate}</b>
    <div style="color:#bed1e5">{note}</div></div>
    <div style="background:#0e192b;border:1px solid #21364e;border-radius:15px;padding:20px 22px 4px;margin:14px 0">
    <h2 style="font-size:17px;margin:0 0 12px;color:#ebf5ff">情报依据</h2>{''.join(blocks)}</div>
    <a href="{SITE}" style="display:inline-block;background:#63e8ff;color:#061829;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:bold">查看重置趋势与日历 ↗</a>
    <p style="color:#9dafc7;font-size:13px">{caveat}</p>
    </div></td></tr></table></body></html>"""
    return subject, "\n\n".join(plain), html
