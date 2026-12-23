#!/usr/bin/env python3
"""微纳 3D 打印机时管理 · 可选的独立团队服务（Python 3.10+，仅标准库）。

使用 python team/team_server.py --lan 启动。仅用于可信内网。HTTP 没有传输加密，
有团队码的成员均有写权限。只在主机上运行一份，请勿通过公网端口转发访问。
数据保存在用户目录 ~/.printlab-team，迁移或更换设备前请先在页面导出 JSON。
"""

from __future__ import annotations

import argparse
import base64
import contextlib
import ipaddress
import json
import os
from pathlib import Path
import re
import secrets
import socket
import sqlite3
import struct
import sys
import time
import unicodedata
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from socketserver import TCPServer
from urllib.parse import parse_qs, urlsplit


DEFAULT_INDEX = Path(__file__).resolve().parents[1] / "index.html"
DEFAULT_DIR = Path.home() / ".printlab-team"
MODE = b'<meta name="printlab-mode" content="local">'
TEAM_MODE = b'<meta name="printlab-mode" content="team">'
MAX_REV = 2**53 - 2
MIN_MS, MAX_MS = 946656000000, 4102416000000
ID_PATTERN = re.compile(r"[A-Za-z0-9_.-]{1,100}")
RESERVED_IDS = {"__proto__", "prototype", "constructor", "hasOwnProperty", "toString", "valueOf",
                "toLocaleString", "propertyIsEnumerable", "isPrototypeOf", "__defineGetter__",
                "__defineSetter__", "__lookupGetter__", "__lookupSetter__"}
ENTITY_KINDS = {"person": "people", "device": "devices", "job": "jobs"}
TRANSITIONS = {
    "booked": {"booked", "running", "done", "cancelled"},
    "running": {"running", "done"},
    "done": {"done"},
    "cancelled": set(),
}
LOCAL_RANGES = tuple(map(ipaddress.IPv4Network, ("10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16")))


class Problem(Exception):
    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.status = status


def check(ok, message, status=400):
    if not ok:
        raise Problem(message, status)


def initial():
    devices = ["立式一号机", "立式二号机", "桌面一号机", "桌面二号机"]
    return {
        "rev": 0,
        "people": [dict(id=f"p{i+1}", name="工程师 " + name, color=i, archived=False)
                   for i, name in enumerate("ABCD")],
        "devices": [dict(id=f"d{i+1}", name=name, archived=False)
                    for i, name in enumerate(devices)],
        "jobs": [],
    }


def encode(obj):
    return json.dumps(obj, ensure_ascii=False, allow_nan=False, separators=(",", ":"))


def distinct(pairs):
    obj = {}
    for k, value in pairs:
        check(k not in obj, "JSON 字段重复。")
        obj[k] = value
    return obj


def parse(data):
    def reject_constant(_):
        raise ValueError
    try:
        obj = json.loads(data.decode("utf-8-sig"), object_pairs_hook=distinct,
                         parse_constant=reject_constant)
        # Reject invalid Unicode strings and non-finite floats before persistence.
        encode(obj).encode("utf-8")
        return obj
    except (ValueError, UnicodeError, RecursionError, OverflowError) as exc:
        raise Problem("请提交有效的 UTF-8 JSON 数据。") from exc


def shape(obj, required, extra=()):
    check(isinstance(obj, dict) and required <= obj.keys()
          and obj.keys() <= required.union(extra), "数据字段缺失或不受支持。")


def valid_int(x, lo, hi):
    return type(x) is int and lo <= x <= hi


def identifier(key):
    check(isinstance(key, str) and ID_PATTERN.fullmatch(key)
          and key not in RESERVED_IDS, "记录编号无效。")
    return key


def text(v, limit, label, multiline=False):
    check(isinstance(v, str) and len(v.strip()) <= limit and (multiline or v.strip()) and "\x7f" not in v
          and not any(ord(c) < 32 and not (multiline and c in "\t\r\n") for c in v),
          f"请检查{label}，最多 {limit} 个字符。")
    return v.strip()


def directory_entry(item, kind):
    person = kind == "person"
    required = {"id", "name", "archived"}
    if person:
        required.add("color")
    shape(item, required)
    identifier(item["id"])
    check(type(item["archived"]) is bool, "归档标记无效。")
    if person:
        check(valid_int(item["color"], 0, 11), "人员颜色无效。")
    item["name"] = text(item["name"], 24, "人员姓名" if person else "设备名称")


def directory(board):
    result = {}
    for kind in ("person", "device"):
        items = board[ENTITY_KINDS[kind]]
        check(isinstance(items, list), "人员或设备列表格式有误。")
        by_id, active = {}, set()
        for item in items:
            directory_entry(item, kind)
            key = item["id"]
            check(key not in by_id, "人员或设备编号重复。")
            by_id[key] = item
            if not item["archived"]:
                name = unicodedata.normalize("NFC", item["name"]).lower()
                check(name not in active, "在用人员或设备名称重复，请换一个名称。")
                active.add(name)
        result[kind] = by_id
    return result


JOB_REQUIRED = {"id", "deviceId", "personId", "title", "note", "start", "end",
                "actualStart", "actualEnd", "status"}
SNAPSHOT = {"personName", "deviceName", "color", "createdAt", "updatedAt"}


def validate_job(item, refs, now, *, snapshot=False, historical=False):
    shape(item, JOB_REQUIRED | SNAPSHOT if snapshot else JOB_REQUIRED, SNAPSHOT | {"manual"})
    identifier(item["id"])
    status = item["status"]
    check(isinstance(status, str) and status in TRANSITIONS, "打印状态无效。")
    item["title"] = text(item["title"], 80, "打印内容")
    item["note"] = text(item["note"], 500, "备注", True)
    for kind, label in (("person", "人员"), ("device", "设备")):
        key = identifier(item[kind + "Id"])
        entity = refs[kind].get(key)
        check(entity is not None, f"记录引用的{label}不存在。")
        if not historical and status in ("booked", "running"):
            check(not entity["archived"], f"{label}已移除，无法用于当前任务。")
    a, b = item["start"], item["end"]
    check(valid_int(a, MIN_MS, MAX_MS - 1) and valid_int(b, MIN_MS, MAX_MS - 1) and a < b,
          "请检查预约起止时间，结束时间须晚于开始时间。")
    x, y = item["actualStart"], item["actualEnd"]
    if status in ("running", "done"):
        check(valid_int(x, MIN_MS, now + 60000), "实际开始时间无效或晚于当前时间。")
    else:
        check(x is None, "未开始的预约不能有实际开始时间。")
    if status == "done":
        check(valid_int(y, x + 1, now + 60000), "实际结束时间须晚于开始时间，且不能在未来。")
    else:
        check(y is None, "未完成的任务不能有实际结束时间。")
    check(type(item.get("manual", False)) is bool, "补录标记无效。")
    if snapshot:
        for field in ("personName", "deviceName"):
            item[field] = text(item[field], 24, "历史名称")
        check(valid_int(item["color"], 0, 11), "历史颜色无效。")
        check(valid_int(item["createdAt"], MIN_MS, MAX_MS - 1)
              and valid_int(item["updatedAt"], item["createdAt"], MAX_MS - 1),
              "记录的创建或更新时间无效。")
        check(not item.get("manual") or status == "done", "补录须为已完成的打印。")


def window(job, now):
    if job["status"] == "done":
        return job["actualStart"], job["actualEnd"]
    if job["status"] == "running":
        return job["actualStart"], max(job["end"], now, job["actualStart"] + 1)
    return job["start"], job["end"]


def check_conflicts(jobs, now, changed=None):
    # Half-open intervals allow back-to-back bookings. On ordinary edits only
    # the edited job can block a write: an existing overrun is resolved separately.
    if changed is not None:
        if changed["status"] == "cancelled":
            return
        a, b = window(changed, now)
        for j in jobs:
            if (j["deviceId"] != changed["deviceId"] or j["status"] == "cancelled"
                    or j["id"] == changed["id"]):
                continue
            x, y = window(j, now)
            if (a < y and b > x) or j["status"] == changed["status"] == "running":
                raise Problem(f'时段冲突，{j["deviceName"]} 已有「{j["title"]}」（{j["personName"]}）。', 409)
        return
    # Restore may contain many years of records. Validate in O(n log n).
    intervals, running = {}, set()
    for j in jobs:
        if j["status"] == "cancelled":
            continue
        key = j["deviceId"]
        if j["status"] == "running":
            check(key not in running, "同一设备不能同时打印两个任务。", 409)
            running.add(key)
        # An ongoing print may have exceeded its reservation since the export.
        # Validate the recorded intervals, not elapsed time since the backup.
        intervals.setdefault(key, []).append(window(j, 0))
    for seq in intervals.values():
        seq.sort()
        check(all(prev[1] <= curr[0] for prev, curr in zip(seq, seq[1:])),
              "导入失败，存在同设备重叠的预约或实际打印。", 409)


def restore_snapshot(data, now):
    shape(data, {"rev", "people", "devices", "jobs", "changes"})
    check(valid_int(data["rev"], 0, MAX_REV - 1), "备份版本号无效。")
    check(isinstance(data["jobs"], list) and isinstance(data["changes"], dict), "备份记录格式有误。")
    refs = directory(data)
    jobs = {}
    for item in data["jobs"]:
        validate_job(item, refs, now, snapshot=True)
        check(item["id"] not in jobs, "打印记录编号重复。")
        jobs[item["id"]] = item
    check_conflicts(data["jobs"], now)
    for key, versions in data["changes"].items():
        check(key in jobs and isinstance(versions, list), "历史记录没有对应任务或格式无效。")
        next_item = jobs[key]
        for prev in reversed(versions):
            validate_job(prev, refs, now, snapshot=True, historical=True)
            check(prev["id"] == key and prev["updatedAt"] <= next_item["updatedAt"]
                  and prev["createdAt"] == next_item["createdAt"]
                  and next_item["status"] in TRANSITIONS[prev["status"]]
                  and prev.get("manual", False) == next_item.get("manual", False),
                  "历史记录的任务归属、版本顺序或状态变化无效。")
            next_item = prev
    return {k: v for k, v in data.items() if k != "changes"}


def prepare_job(item, old, board, now):
    refs = directory(board)
    validate_job(item, refs, now)
    if old is not None:
        check(item["status"] in TRANSITIONS[old["status"]], "当前任务状态不允许此操作。")
        if item["status"] == "cancelled":
            item = dict(old, status="cancelled")
    else:
        check(item["status"] != "cancelled", "不能新增已取消的任务。")
    for kind in ("person", "device"):
        fld = kind + "Id"
        key = item[fld]
        entity = refs[kind][key]
        unchanged = old is not None and old[fld] == key
        check(not entity["archived"] or unchanged, "不能选择已移除的人员或设备。")
        item[kind + "Name"] = old[kind + "Name"] if unchanged else entity["name"]
        if kind == "person":
            item["color"] = old["color"] if unchanged else entity["color"]
    item["createdAt"] = old["createdAt"] if old else now
    item["updatedAt"] = max(now, old["updatedAt"] + 1) if old else now
    item["manual"] = old.get("manual", False) if old else item["status"] == "done"
    check_conflicts(board["jobs"], now, item)
    return item


def mutate(board, request, now):
    shape(request, {"kind", "item", "rev"})
    kind, item = request["kind"], request["item"]
    check(isinstance(kind, str) and kind in ENTITY_KINDS and isinstance(item, dict), "提交内容无效。")
    items = board[ENTITY_KINDS[kind]]
    key = identifier(item.get("id"))
    idx = next((i for i, x in enumerate(items) if x["id"] == key), None)
    old = None if idx is None else items[idx]
    if kind == "job":
        item = prepare_job(item, old, board, now)
    else:
        directory_entry(item, kind)
        if item["archived"]:
            check(old is not None, "找不到要移除的人员或设备。")
            check(not any(j[kind + "Id"] == key and j["status"] in ("booked", "running")
                          for j in board["jobs"]), "还有预约或正在打印的任务，请先处理后再移除。")
    if old is None:
        items.append(item)
    else:
        items[idx] = item
    if kind != "job":
        directory(board)
    return old


class Database:
    """SQLite serializes writers; each submitted revision is compared under its write lock."""

    def __init__(self, path):
        self.path = path
        with self.transaction(True) as db:
            db.execute("CREATE TABLE IF NOT EXISTS board (id INTEGER PRIMARY KEY CHECK(id=1), "
                       "rev INTEGER NOT NULL, payload TEXT NOT NULL)")
            db.execute("CREATE TABLE IF NOT EXISTS versions (seq INTEGER PRIMARY KEY, "
                       "kind TEXT NOT NULL, object_id TEXT NOT NULL, payload TEXT NOT NULL)")
            db.execute("CREATE INDEX IF NOT EXISTS by_object ON versions(kind, object_id, seq)")
            db.execute("INSERT OR IGNORE INTO board VALUES (1, 0, ?)", (encode(initial()),))

    @contextlib.contextmanager
    def transaction(self, write=False):
        with contextlib.closing(sqlite3.connect(self.path, timeout=8)) as db, db:
            db.execute("BEGIN IMMEDIATE" if write else "BEGIN")
            yield db

    def read(self, query, export=False):
        with self.transaction() as db:
            if not export and "history" not in query and "rev" in query:
                rev = db.execute("SELECT rev FROM board WHERE id=1").fetchone()[0]
                if query["rev"] == [str(rev)]:
                    return {"rev": rev}
            board = json.loads(db.execute("SELECT payload FROM board WHERE id=1").fetchone()[0])
            if export:
                changes = {}
                for key, data in db.execute("SELECT object_id,payload FROM versions WHERE kind='job' ORDER BY seq"):
                    changes.setdefault(key, []).append(json.loads(data))
                return dict(board, changes=changes)
            if "history" in query:
                key = identifier(query["history"][0])
                current = next((j for j in board["jobs"] if j["id"] == key), None)
                check(current, "找不到该任务。", 404)
                rows = db.execute("SELECT payload FROM versions WHERE kind='job' AND object_id=? "
                                  "ORDER BY seq DESC", (key,))
                return {"history": [current] + [json.loads(row[0]) for row in rows]}
            return board

    def write(self, request, restore=False):
        check(isinstance(request, dict) and valid_int(request.get("rev"), 0, MAX_REV - 1),
              "缺少有效版本号，请同步后重试。")
        with self.transaction(True) as db:
            rev, payload = db.execute("SELECT rev,payload FROM board WHERE id=1").fetchone()
            check(request["rev"] == rev, "排期已有更新，请同步后重新核对。", 409)
            now = time.time_ns() // 1000000
            if restore:
                check(rev == 0, "为防止覆盖，仅可向全新的团队数据库导入备份。", 409)
                shape(request, {"rev", "board"})
                board = restore_snapshot(request["board"], now)
                board["rev"] = max(1, board["rev"])
                db.executemany("INSERT INTO versions(kind,object_id,payload) VALUES('job',?,?)",
                               ((key, encode(v)) for key, vs in request["board"]["changes"].items() for v in vs))
            else:
                board = json.loads(payload)
                old = mutate(board, request, now)
                board["rev"] = rev + 1
                if old is not None:
                    db.execute("INSERT INTO versions(kind,object_id,payload) VALUES(?,?,?)",
                               (request["kind"], old["id"], encode(old)))
            db.execute("UPDATE board SET rev=?,payload=? WHERE id=1", (board["rev"], encode(board)))
            return board


def compact_code(code):
    return code.upper().replace("-", "").replace(" ", "").strip()


def load_code(directory):
    path = directory / "team-code.txt"
    try:
        fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    except FileExistsError:
        code = path.read_text(encoding="utf-8-sig").strip()
        if not re.fullmatch("[A-Z2-7]{16}", compact_code(code)) or not code.isascii():
            raise ValueError("访问码文件异常。请停机后将 team-code.txt 改名并重新启动以生成新码。")
        return code
    token = base64.b32encode(secrets.token_bytes(10)).decode("ascii")
    code = "-".join(token[i:i+4] for i in range(0, 16, 4))
    with os.fdopen(fd, "w", encoding="ascii") as f:
        f.write(code + "\n")
    return code


def private_v4(host):
    try:
        ip = ipaddress.IPv4Address(host)
    except ipaddress.AddressValueError:
        return False
    return any(ip in network for network in LOCAL_RANGES)


def lan_addresses():
    """Read local interface tables only. Never probe a remote host or do a DNS lookup."""
    addresses = set()
    if sys.platform == "win32":
        import ctypes
        size = ctypes.c_uint32(0)
        read = ctypes.windll.iphlpapi.GetIpAddrTable
        read(None, ctypes.byref(size), False)
        if size.value:
            table = ctypes.create_string_buffer(size.value)
            if read(table, ctypes.byref(size), False) == 0:
                # MIB_IPADDRTABLE: DWORD count followed by 24-byte MIB_IPADDRROWs.
                for i in range(struct.unpack_from("<I", table.raw)[0]):
                    at = 4 + i * 24
                    addresses.add(socket.inet_ntoa(table.raw[at:at+4]))
    else:
        import fcntl
        request = 0x8915 if sys.platform.startswith("linux") else 0xC0206921
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
            for _, name in socket.if_nameindex():
                try:
                    buf = fcntl.ioctl(sock, request, struct.pack("256s", name.encode()[:15]))
                    addresses.add(socket.inet_ntoa(buf[20:24]))
                except OSError:
                    continue
    return sorted(ip for ip in addresses if private_v4(ip))


class TeamServer(ThreadingHTTPServer):
    request_queue_size = 32
    allow_reuse_address = os.name != "nt"

    def server_bind(self):
        TCPServer.server_bind(self)
        self.server_name, self.server_port = self.server_address[:2]

    def verify_request(self, request, client_address):
        return client_address[0] == "127.0.0.1" or (self.lan and private_v4(client_address[0]))


class Handler(BaseHTTPRequestHandler):
    server_version = "PrintLab"
    sys_version = ""
    timeout = 20

    def log_message(self, *_):
        # Do not put URLs, user input, or credentials in request logs.
        pass

    def respond(self, status, content, mime="application/json; charset=utf-8"):
        if not isinstance(content, bytes):
            content = encode(content).encode("utf-8")
        self.send_response(status)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(content)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "same-origin")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("Content-Security-Policy",
                         "default-src 'self'; connect-src 'self'; img-src 'self' data: blob:; "
                         "style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; "
                         "font-src 'self' data:; base-uri 'none'; frame-ancestors 'none'; "
                         "form-action 'self'; object-src 'none'")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(content)

    def check_source(self):
        hosts = self.headers.get_all("Host", [])
        check(len(hosts) == 1, "缺少有效的主机地址。", 403)
        raw = hosts[0].lower()
        host, _, port = raw.partition(":")
        check(port == str(self.server.server_port) or
              (not port and ":" not in raw and self.server.server_port == 80),
              "服务端口不匹配。", 403)
        check(host in ("localhost", "127.0.0.1") or (self.server.lan and private_v4(host)),
              "请使用终端显示的本机或内网 IP 地址。", 403)
        origins = self.headers.get_all("Origin", [])
        if self.command == "POST" or origins:
            check(origins == ["http://" + raw], "请从团队页面打开并操作。", 403)
        check(self.headers.get("Sec-Fetch-Site") not in ("cross-site", "same-site"),
              "不允许从其他站点访问。", 403)

    def body(self, limit):
        check(self.headers.get_content_type() == "application/json", "请使用 JSON 格式提交。", 415)
        lengths = self.headers.get_all("Content-Length", [])
        check("Transfer-Encoding" not in self.headers and len(lengths) == 1
              and re.fullmatch("[0-9]{1,12}", lengths[0]), "请求长度无效。", 400)
        length = int(lengths[0])
        check(0 < length <= limit, "提交内容为空或过大。", 413)
        raw = self.rfile.read(length)
        check(len(raw) == length, "未收到完整请求。")
        return parse(raw)

    def handle_route(self):
        self.check_source()
        target = urlsplit(self.path)
        check(not target.scheme and not target.netloc, "请求地址无效。")
        path = target.path
        if path == "/" and self.command == "GET":
            self.respond(200, self.server.index, "text/html; charset=utf-8")
            return
        check(path.startswith("/api/"), "找不到页面。", 404)
        keys = self.headers.get_all("X-Team-Code", [])
        check(len(keys) == 1 and keys[0].isascii()
              and secrets.compare_digest(compact_code(keys[0]), compact_code(self.server.team_code)),
              "团队访问码不正确或已失效。", 401)
        check(path in ("/api/board", "/api/export", "/api/restore"), "找不到接口。", 404)
        if self.command == "GET":
            check(path != "/api/restore", "该接口只接受 POST。", 405)
            query = parse_qs(target.query, keep_blank_values=True)
            data = self.server.database.read(query, export=path == "/api/export")
        else:
            check(path != "/api/export", "该接口只接受 GET。", 405)
            restore = path == "/api/restore"
            body = self.body(50 * 1024 * 1024 if restore else 65536)
            data = self.server.database.write(body, restore)
        self.respond(200, data)

    def do_GET(self):
        try:
            self.handle_route()
        except Problem as exc:
            self.respond(exc.status, {"error": str(exc)})
        except (ConnectionError, TimeoutError):
            pass
        except sqlite3.Error:
            self.respond(503, {"error": "数据库暂不可用，请确认磁盘空间、文件权限并同步后重试。"})
        except ValueError:
            self.respond(400, {"error": "请求或数据格式有误。"})

    do_POST = do_GET

    def unsupported(self):
        self.respond(405, {"error": "不支持该操作。"})

    do_OPTIONS = do_DELETE = do_PUT = do_PATCH = do_HEAD = unsupported


def make_server(index=DEFAULT_INDEX, data_dir=DEFAULT_DIR, port=8765, lan=False):
    """Build a server without starting a thread. A port of 0 is useful for tests."""
    html = Path(index).read_bytes()
    if html.count(MODE) != 1:
        raise ValueError('首页缺少唯一的 <meta name="printlab-mode" content="local">。')
    directory = Path(data_dir).expanduser().resolve()
    if (directory / "board.json").exists() or (directory / "board.lock").exists():
        raise ValueError("请为团队服务指定独立目录，不要使用原 NAS 软件的数据目录。")
    directory.mkdir(mode=0o700, parents=True, exist_ok=True)
    code = load_code(directory)
    db = Database(directory / "printlab.sqlite3")
    server = TeamServer(("0.0.0.0" if lan else "127.0.0.1", port), Handler)
    server.lan = lan
    server.index = html.replace(MODE, TEAM_MODE)
    server.team_code = code
    server.data_dir = directory
    server.database = db
    return server


def main():
    parser = argparse.ArgumentParser(description="微纳 3D 打印机时管理 · 团队服务")
    parser.add_argument("--lan", action="store_true", help="允许可信局域网内的私有 IPv4 地址访问")
    parser.add_argument("--port", type=int, default=8765, help="HTTP 端口，默认 8765")
    parser.add_argument("--data-dir", type=Path, default=DEFAULT_DIR, help="独立本地数据目录，默认 ~/.printlab-team")
    parser.add_argument("--index", type=Path, default=DEFAULT_INDEX, help="指定单文件版 index.html")
    args = parser.parse_args()
    if not 0 <= args.port <= 65535:
        parser.error("端口必须在 0 至 65535 范围。")
    try:
        server = make_server(args.index, args.data_dir, args.port, args.lan)
    except (OSError, ValueError, sqlite3.Error) as exc:
        parser.error(f"启动失败，请检查首页、端口和数据目录。{exc}")
    with server:
        print("微纳 3D 打印 · 机时管理")
        print(f"本机访问   http://127.0.0.1:{server.server_port}/")
        if args.lan:
            try:
                addresses = lan_addresses()
            except (ImportError, OSError, AttributeError, struct.error):
                addresses = []
            if not addresses:
                print(f"请在同网段电脑打开 http://主机内网IPv4地址:{server.server_port}/")
            for ip in addresses:
                print(f"内网访问   http://{ip}:{server.server_port}/")
        else:
            print("当前仅限本机访问。启用局域网协作请在启动命令中加入 --lan。")
        print("数据目录  ", server.data_dir)
        print("团队访问码", server.team_code)
        print("仅供可信局域网。HTTP 未加密，持码成员均可修改排期。请勿映射到公网。")
        print("协作期间请保持窗口打开。按 Ctrl+C 停止服务。", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("服务已停止。")


if __name__ == "__main__":
    main()
