from __future__ import annotations

import io
import unittest

from PIL import Image
from tests import test_backend_api as base_tests


class ArticlePreviewTests(unittest.TestCase):
    setUp = base_tests.PlatformApiTestCase.setUp
    tearDown = base_tests.PlatformApiTestCase.tearDown
    login = base_tests.PlatformApiTestCase.login
    register = base_tests.PlatformApiTestCase.register
    code_request = base_tests.PlatformApiTestCase.code_request

    def upload(self, content, filename="cover.png", private=False):
        data = {"file": (io.BytesIO(content), filename)}
        if private:
            data["scope"] = "contribution"
        response = self.member.post("/api/markdown-assets", data=data, content_type="multipart/form-data")
        self.assertEqual(response.status_code, 201, response.get_json())
        return response.get_json()["url"]

    @staticmethod
    def cover():
        stream = io.BytesIO()
        Image.new("RGB", (1600, 900), "teal").save(stream, "PNG", compress_level=1)
        return stream.getvalue()

    def test_preview_does_not_replace_original_or_document(self):
        self.register(self.member, "preview@std.uestc.edu.cn", "Preview")
        visitor = self.app.test_client()
        source = self.cover()
        url = self.upload(source)
        with visitor.get(url + "?preview=card") as preview:
            self.assertEqual(preview.mimetype, "image/webp")
            self.assertLess(len(preview.data), len(source))
            self.assertEqual(preview.headers["X-Content-Type-Options"], "nosniff")
            self.assertIn("max-age=86400", preview.headers["Cache-Control"])
            with Image.open(io.BytesIO(preview.data)) as card:
                self.assertEqual(card.size, (800, 450))
        for suffix in ("", "?preview=other"):
            with visitor.get(url + suffix) as original:
                self.assertEqual(original.data, source)
        document = self.upload(b"notes", "notes.txt")
        with visitor.get(document + "?preview=card") as result:
            self.assertEqual(result.data, b"notes")
            self.assertIn("attachment", result.headers["Content-Disposition"])
        invalid = b"invalid" * 5000
        with visitor.get(self.upload(invalid) + "?preview=card") as result:
            self.assertEqual(result.data, invalid)

    def test_cached_private_cover_follows_publication(self):
        self.register(self.member, "cover@std.uestc.edu.cn", "Cover")
        visitor = self.app.test_client()
        url = self.upload(self.cover(), private=True)
        preview = url + "?preview=card"
        self.assertEqual(visitor.get(preview).status_code, 404)
        with self.member.get(preview) as allowed:
            self.assertEqual(allowed.mimetype, "image/webp")
            self.assertEqual(allowed.headers["Cache-Control"], "private, no-store")
        self.assertEqual(visitor.get(preview).status_code, 404)
        data = {"kind": "blog", "title": "New post", "body_md": f"![image]({url})", "status": "pending"}
        item = self.member.post("/api/me/contributions", json=data).get_json()
        self.login(self.admin, "admin@uestcai.top")
        path = f"/api/content/{item['id']}"
        self.admin.patch(path, json={"status": "published"})
        with visitor.get(preview) as published:
            self.assertEqual(published.mimetype, "image/webp")
            self.assertEqual(published.headers["Cache-Control"], "private, no-store")
        self.admin.patch(path, json={"status": "rejected"})
        self.assertEqual(visitor.get(preview).status_code, 404)
        self.assertEqual(visitor.get(url).status_code, 404)
