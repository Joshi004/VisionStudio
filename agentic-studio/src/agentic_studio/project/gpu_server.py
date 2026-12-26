"""Talks to the owner's GPU server, where the large models run: sends an order, waits until it is done and fetches the finished file.

Used by:  sound/make_sounds.py. Not run by itself. Nothing in here belongs to one model, so a tool for another model of the server can use it as it is.
Needs:    the server's address in GPU_API_BASE_URL, otherwise the SSH tunnel on this Mac (http://localhost:18012). No password.
Gives:    order(address, fields, tell): the finished file as bytes. It is send(), wait() and fetch() in one, and tell() hears how it stands.
          upload(file, tell): the id by which an order names a file.
          RuntimeError means that this order failed, and why; ConnectionError that the server does not answer.
Note:     an order that the server knows is not made again: for a day it answers with the job it already has. A tool that was stopped only has
          to send the same orders again. GET /openapi.json on the server lists every model and its fields.
"""
import hashlib
import http.client
import io
import json
import os
import threading
import time
import urllib.error
import urllib.request
import uuid
from pathlib import Path

SERVER = (os.environ.get("GPU_API_BASE_URL") or "http://localhost:18012").rstrip("/")
RESTART = "launchctl kickstart -k gui/$(id -u)/com.visionaistd.gpu-tunnel"
PAUSE = 5  # seconds between two questions
PATIENCE = {429: 3600, 500: 60, 502: 60, 503: 60, 504: 60}  # for how many seconds such an answer is worth another try; 429 means that the server is full
SILENCE = 300  # the same when no answer comes at all
STATES = {"model_loading": "waiting for the model to start (minutes the first time, then seconds)", "slurm_pending": "waiting for a free GPU"}
tunnel = threading.Semaphore(2)  # more than two files at a time only slow each other down
sending = threading.Lock()  # one file after the other, so that a file which several orders need is sent once
known = False  # whether the server has answered yet
quiet = lambda words: None


def reason(e):
    """Why the server refused, in its own words. For a wrong field: which one, and what is wrong with it."""
    try:
        detail = json.loads(e.read())["detail"]
    except (ValueError, KeyError, TypeError):
        detail = f"{e.reason}, asked for {e.url}"
    if isinstance(detail, list):
        detail = "; ".join(f"{d['loc'][-1]}: {d['msg']}" for d in detail)
    return f"{detail} (HTTP {e.code})"


def call(address, data=None, kind="application/json", tell=quiet):
    """One request; gives back the whole answer as bytes. While the server is full, stumbles or is silent, it is asked again."""
    global known
    since = None  # when it began to go wrong
    while True:
        try:
            # handed over in small pieces, so that the time limit counts for every piece and not for a whole upload
            request = urllib.request.Request(SERVER + address, io.BytesIO(data) if data else None, {"Content-Type": kind, "Content-Length": len(data)} if data else {})
            with urllib.request.urlopen(request, timeout=30) as answer:
                known = True
                return answer.read()
        except urllib.error.HTTPError as e:
            known, error, patience = True, e, PATIENCE.get(e.code, 0)
        except (OSError, http.client.HTTPException) as e:
            error, patience = e, SILENCE if known else PAUSE
        since = since or time.time()
        if time.time() - since >= patience:
            if isinstance(error, urllib.error.HTTPError):
                raise RuntimeError(reason(error))
            raise ConnectionError(f"{SERVER} does not answer: {getattr(error, 'reason', error)}. This restarts the tunnel to the GPU server:\n   {RESTART}")
        tell("waiting because the server is full" if getattr(error, "code", 0) == 429 else "asking again, the server stumbled or is silent")
        time.sleep(PAUSE)


def ask(address, question=None, tell=quiet):
    return json.loads(call(address, json.dumps(question).encode() if question else None, tell=tell))


def upload(file, tell=quiet):
    """Puts a file on the server, unless it is there already, and gives back its id."""
    data, edge = Path(file).read_bytes(), uuid.uuid4().hex
    mark = hashlib.sha256(data).hexdigest()
    tell("sending a file")
    with sending:
        try:
            return ask("/v1/uploads/by-hash", {"sha256": mark}, tell)["asset_id"]
        except RuntimeError:  # it is not there yet
            pass
        head = f'--{edge}\r\nContent-Disposition: form-data; name="file"; filename="file{Path(file).suffix.lower()}"\r\nContent-Type: application/octet-stream\r\n\r\n'
        with tunnel:
            got = json.loads(call("/v1/uploads", head.encode() + data + f"\r\n--{edge}--\r\n".encode(), f"multipart/form-data; boundary={edge}", tell))
    if got["sha256"] != mark:
        raise RuntimeError(f"{file} arrived damaged at the server, start again")
    return got["asset_id"]


def send(address, fields, tell=quiet):
    """Gives a model its order and gets the id of the job."""
    return ask(address, fields, tell)["job_id"]


def wait(job, tell=quiet):
    """Comes back when the job is done."""
    while True:
        now = ask(f"/v1/jobs/{job}", tell=tell)
        if now["status"] == "succeeded":
            return
        if now["status"] == "failed":
            raise RuntimeError(f"{(now.get('error') or 'no reason given').strip().splitlines()[-1]} (job {job})")
        tell("being made" if now["status"] == "running" else STATES.get(now.get("queue_state"), "in the queue"))
        time.sleep(PAUSE)


def fetch(job, tell=quiet):
    """The finished file, as bytes."""
    tell("on the way here")
    with tunnel:
        return call(f"/v1/jobs/{job}/result", tell=tell)


def order(address, fields, tell=quiet):
    """Sends an order, waits and gives back the finished file. A job that fails is sent once more: it may only have been pushed off its GPU."""
    for again in (True, False):
        job = send(address, fields, tell)
        try:
            wait(job, tell)
            return fetch(job, tell)
        except RuntimeError:
            if not again:
                raise
