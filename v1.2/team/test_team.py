"""仅在临时目录及 127.0.0.1 随机端口验证。运行 python team/test_team.py。"""

import concurrent.futures
import copy
import http.client
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import threading
import time
import unittest

if __package__:
    from . import team_server as app
else:
    import team_server as app


H = 3600000


class TeamTest(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.html = self.root / "index.html"
        self.html.write_bytes(b'<!doctype html>' + app.MODE + b'<main>test</main>')
        self.launch("team")
        self.start = time.time_ns() // 1000000 - 6 * H

    def launch(self, dirname):
        self.server = app.make_server(self.html, self.root / dirname, port=0)
        self.port = self.server.server_port
        self.code = self.server.team_code
        self.origin = f"http://127.0.0.1:{self.port}"
        loop = threading.Thread(target=self.server.serve_forever, args=(0.025,), daemon=True)
        loop.start()
        self.addCleanup(loop.join, 2)
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)

    def send(self, path="/api/board", body=None, *, code=None, headers=None, method=None):
        values = {"Content-Type": "application/json"}
        if code is None:
            values["X-Team-Code"] = self.code
        elif code:
            values["X-Team-Code"] = code
        if body is not None:
            values["Origin"] = self.origin
            if not isinstance(body, bytes):
                body = json.dumps(body, ensure_ascii=False).encode("utf-8")
        values.update(headers or {})
        client = http.client.HTTPConnection("127.0.0.1", self.port, timeout=5)
        try:
            client.request(method or ("GET" if body is None else "POST"), path, body, values)
            res = client.getresponse()
            self.assertIsNone(res.getheader("Access-Control-Allow-Origin"))
            content = res.read()
            result = json.loads(content) if "application/json" in res.getheader("Content-Type") else content
            return res.status, result
        finally:
            client.close()

    def call(self, path="/api/board", body=None, expect=200, **kwargs):
        status, result = self.send(path, body, **kwargs)
        self.assertEqual(status, expect, result)
        if expect >= 400:
            self.assertIsInstance(result.get("error"), str)
        return result

    def job(self, key="a", **changes):
        return dict({"id": key, "title": "过夜打印样品", "note": "", "start": self.start,
                     "end": self.start + 2*H, "deviceId": "d1", "personId": "p1",
                     "status": "booked", "actualStart": None, "actualEnd": None}, **changes)

    def save(self, item, rev, kind="job", expect=200):
        return self.call(body={"kind": kind, "item": item, "rev": rev}, expect=expect)

    def test_origin_and_authentication(self):
        self.assertEqual(self.server.server_address[0], "127.0.0.1")
        html = self.call("/", code="")
        self.assertIn(app.TEAM_MODE, html)
        self.assertNotIn(app.MODE, html)
        self.assertNotIn(self.code.encode(), html)
        for path in ("/index.html", "/team-code.txt", "/printlab.sqlite3", "/../team/team_server.py"):
            self.call(path, expect=404)
        for path in ("/api/board", "/api/board?history=a", "/api/export"):
            self.call(path, code="", expect=401)
            self.call(path, code="other", expect=401)
        for path in ("/api/board", "/api/restore"):
            self.call(path, {}, code="bad", expect=401)
            self.call(path, {}, headers={"Origin": "http://unrelated.invalid"}, expect=403)
        self.call(headers={"Host": "unrelated.invalid"}, expect=403)
        self.call(body={}, headers={"Content-Type": "text/plain"}, expect=415)
        self.call(method="OPTIONS", expect=405)
        self.call(body=b'{"rev":0,"rev":0}', expect=400)
        self.assertEqual(self.call(), app.initial())
        self.assertEqual(self.call("/api/board?rev=0"), {"rev": 0})
        self.call("/api/board?history=missing", expect=404)

    def test_writes_conflict_history_and_reopen(self):
        original = self.job(personName="伪造", createdAt=0)
        first = self.save(original, 0)["jobs"][0]
        self.assertEqual(first["personName"], "工程师 A")
        self.assertGreater(first["createdAt"], 0)
        self.save(self.job("b"), 0, expect=409)
        self.save(self.job("b", personId="p2"), 1, expect=409)
        adjacent = self.job("b", start=self.start+2*H, end=self.start+3*H)
        self.save(adjacent, 1)
        self.save(self.job("c", deviceId="d2"), 2)
        self.save(dict(adjacent, status="cancelled"), 3)
        self.save(adjacent, 4, expect=400)
        running = dict(first, status="running", actualStart=self.start)
        current = self.save(running, 4)["jobs"][0]
        self.save(self.job("d", start=self.start+4*H, end=self.start+5*H), 5, expect=409)
        self.save(first, 5, expect=400)
        done = dict(current, status="done", actualEnd=self.start+H)
        final = self.save(done, 5)["jobs"][0]
        self.save(dict(final, status="cancelled"), 6, expect=400)
        self.save(self.job("d", start=self.start+H, end=self.start+2*H), 6)
        self.save(dict(first, note="旧版本"), 1, expect=409)
        history = self.call("/api/board?history=a")["history"]
        self.assertEqual(history, [final, current, first])
        snapshot = self.call("/api/export")
        self.assertEqual(snapshot["changes"]["a"], [first, current])
        previous_code = self.code
        self.launch("team")
        self.assertEqual(self.code, previous_code)
        self.assertEqual(self.call("/api/export"), snapshot)
        self.launch("restored")
        restored = self.call("/api/restore", {"rev": 0, "board": snapshot})
        self.assertNotIn("changes", restored)
        self.assertEqual(self.call("/api/export"), snapshot)
        self.call("/api/restore", {"rev": restored["rev"], "board": snapshot}, expect=409)

    def test_people_devices_and_input(self):
        b = self.call()
        p = b["people"][0]
        d = b["devices"][0]
        self.save(dict(p, color=12), 0, "person", 400)
        self.save(dict(p, color=False), 0, "person", 400)
        self.save(dict(p, id="x"), 0, "person", 400)
        self.save(dict(d, id="x"), 0, "device", 400)
        self.save(self.job(personId="p0"), 0, expect=400)
        self.save(self.job(deviceId="d0"), 0, expect=400)
        self.save(self.job(title=" "), 0, expect=400)
        self.save(self.job(note="x"*501), 0, expect=400)
        self.save(self.job(end=self.start), 0, expect=400)
        self.save(self.job(status="done"), 0, expect=400)
        self.save(self.job(actualStart=self.start), 0, expect=400)
        self.save(self.job(status="running", actualStart=self.start+9*H), 0, expect=400)
        self.save(self.job(), 0)
        self.save(dict(p, archived=True), 1, "person", 400)
        self.save(dict(d, archived=True), 1, "device", 400)
        self.save(self.job(status="cancelled"), 1)
        self.save(dict(p, archived=True), 2, "person")
        self.save(dict(d, archived=True), 3, "device")
        self.save(self.job("b"), 4, expect=400)
        self.save(dict(p, name="苏工"), 4, "person")
        self.save(dict(d, name="新立式机"), 5, "device")
        jobs = self.save(self.job("b", status="done", actualStart=self.start,
                                 actualEnd=self.start+H), 6)["jobs"]
        self.assertEqual(jobs[0]["personName"], p["name"])
        self.assertEqual(jobs[1]["personName"], "苏工")
        self.assertTrue(jobs[1]["manual"])

    def test_restore_is_strict_and_atomic(self):
        self.save(self.job(), 0)
        self.save(self.job(note="第二次"), 1)
        original = self.call("/api/export")
        self.launch("empty")
        changes = [
            lambda b: b.update(rev=True),
            lambda b: b["people"].append(b["people"][0]),
            lambda b: b["devices"][0].update(archived=True),
            lambda b: b["jobs"][0].update(deviceId="missing"),
            lambda b: b["jobs"][0].update(actualStart=self.start),
            lambda b: b["jobs"][0].update(status="bad"),
            lambda b: b["jobs"][0].update(updatedAt=0),
            lambda b: b["jobs"][0].update(id="__proto__"),
            lambda b: b["changes"].update(b=[]),
            lambda b: b["changes"]["a"][0].update(id="other"),
            lambda b: b["changes"]["a"][0].update(status="cancelled"),
        ]
        for corrupt in changes:
            altered = copy.deepcopy(original)
            corrupt(altered)
            self.call("/api/restore", {"rev": 0, "board": altered}, expect=400)
        bad = copy.deepcopy(original)
        bad["jobs"].append(dict(bad["jobs"][0], id="overlap"))
        self.call("/api/restore", {"rev": 0, "board": bad}, expect=409)
        self.assertEqual(self.call("/api/export"), dict(app.initial(), changes={}))
        self.call("/api/restore", {"rev": 0, "board": original})
        self.assertEqual(self.call("/api/export"), original)

    def test_concurrent_same_revision(self):
        gate = threading.Barrier(8)
        def submit(i):
            gate.wait(timeout=5)
            return self.send(body={"kind": "job", "rev": 0,
                                   "item": self.job(f"job{i}", start=self.start+i*H, end=self.start+(i+1)*H)})[0]
        with concurrent.futures.ThreadPoolExecutor(8) as pool:
            statuses = list(pool.map(submit, range(8)))
        self.assertEqual(sorted(statuses), [200] + [409]*7)
        self.assertEqual(len(self.call()["jobs"]), 1)
        self.assertEqual(self.call()["rev"], 1)


if __name__ == "__main__":
    unittest.main(verbosity=2)
