from datetime import datetime, timezone, timedelta
import unittest

from briefing import deadline, forecast, compose
from monitor import Post, match


class BriefingTests(unittest.TestCase):
    posted = datetime(2026, 12, 25, 22, 49, tzinfo=timezone.utc)
    quote = "Mostly propagated. Second reset landing tomorrow by 4pm PST."

    def test_deadline(self):
        t, suffix = deadline(self.quote, self.posted)
        self.assertEqual(t.isoformat(), "2026-12-27T08:00:00+08:00")
        self.assertEqual(suffix, " 前")
        self.assertIsNone(deadline("Tomorrow by 4pm", self.posted))

    def test_expired(self):
        row = dict(plan=True, done=True, time=self.posted.isoformat(),
                   archive=True, quote=self.quote, source="feed")
        title, _, label, _, _ = forecast([row], self.posted + timedelta(days=2))
        self.assertIn("暂无", title)
        self.assertIn("日常", label)

    def test_html(self):
        post = Post("Retro AI Tracker 转引 @example", "https://example.org/test",
                    self.posted, "Codex reset\nCompleted: “" + self.quote + " <script>”")
        subject, text, html = compose([post], [post], self.posted, match)
        self.assertIn("08:00 前", subject)
        self.assertIn("样本不足", text)
        self.assertNotIn("<script>", html)
        self.assertIn("&lt;script&gt;", html)
