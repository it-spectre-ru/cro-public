from dataclasses import dataclass
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
from urllib.request import Request, urlopen

REPO = "it-spectre-ru/cro-public"
REMOTE = f"https://github.com/{REPO}.git"
RUNS = f"https://api.github.com/repos/{REPO}/actions/runs?event=push&status=success&per_page=100"
WORKFLOW = ".github/workflows/stas-stage.yml"
ORIGIN = "https://vps-66990e80.vps.ovh.net"
ROOT = Path("/stas/stage")
NODE = "/stas/runtime/bin/node"
IMAGE = "node:22-bookworm-slim"
NETWORK = "stas-stage"
CONTAINER_PREFIX = "stas-stage-"
MANAGED = "stas-stage.sha"
SMOKE = Path(__file__).with_name("smoke.mjs")
SOURCE_PATHS = (
    "package.json", "package-lock.json", "tsconfig.json", "vite.config.ts",
    "src", "server", "scripts", "public", "migrations", ".grok/app-env.json",
    "deploy/stas-stage/build.sh",
)


def short_slug(branch):
    slug = branch.replace("/", "-")
    if re.fullmatch(r"[a-z0-9][a-z0-9-]{0,47}", slug) and not slug.startswith("ref-"):
        return slug
    return None


def fallback_slug(branch):
    digest = hashlib.sha256(branch.encode()).hexdigest()[:16]
    readable_limit = 63 - len(CONTAINER_PREFIX) - len("ref--") - len(digest)
    readable = re.sub(r"[^a-z0-9]+", "-", branch.lower()).strip("-")[:readable_limit].rstrip("-")
    return f"ref-{readable or 'branch'}-{digest}"


def preview_slug(branch, branches):
    slug = short_slug(branch)
    if slug and all(other == branch or short_slug(other) != slug for other in branches):
        return slug
    return fallback_slug(branch)


def run(*args, check=True, **kwargs):
    return subprocess.run(args, check=check, **kwargs)


def output(*args):
    return run(*args, capture_output=True, text=True).stdout.strip()


def remote_branches():
    prefix = "refs/heads/"
    refs = output("git", "ls-remote", "--heads", REMOTE).splitlines()
    return dict((ref.removeprefix(prefix), sha) for sha, ref in (line.split("\t") for line in refs))


def successful_runs():
    request = Request(RUNS, headers={"Accept": "application/vnd.github+json", "User-Agent": "stas-stage-sync"})
    with urlopen(request, timeout=20) as response:
        runs = json.load(response)["workflow_runs"]
    by_branch = {}
    for entry in runs:
        branch = entry.get("head_branch")
        sha = entry.get("head_sha", "")
        repo = entry.get("head_repository") or {}
        if (
            branch
            and re.fullmatch(r"(?:[a-f0-9]{40}|[a-f0-9]{64})", sha)
            and entry.get("event") == "push"
            and entry.get("conclusion") == "success"
            and entry.get("path", "").split("@", 1)[0] == WORKFLOW
            and repo.get("full_name") == REPO
        ):
            by_branch.setdefault(branch, sha)
    return by_branch


@dataclass(frozen=True)
class Stage:
    sha: str
    release: Path
    running: bool
    branch: str | None


def current_stage(name):
    result = subprocess.run(
        ("docker", "inspect", "--type", "container", name),
        capture_output=True, text=True,
    )
    if result.returncode:
        if "No such" in result.stderr:
            return None
        result.check_returncode()
    container = json.loads(result.stdout)[0]
    labels = container["Config"].get("Labels") or {}
    sha = labels.get(MANAGED)
    if not sha:
        raise RuntimeError(f"Container name {name} is already in use")
    release = Path(next(mount["Source"] for mount in container["Mounts"] if mount["Destination"] == "/app"))
    if release.parent != ROOT / "releases":
        raise RuntimeError(f"Unexpected release directory for {name}")
    return Stage(sha, release, container["State"]["Running"], labels.get("stas-stage.branch"))


def fetch_head(branch):
    repo = ROOT / "source.git"
    if not repo.is_dir():
        run("git", "clone", "--bare", "--depth=1", "--no-tags", REMOTE, str(repo))
    ref = f"refs/heads/{branch}"
    run("git", "check-ref-format", ref)
    run("git", "-C", str(repo), "fetch", "--depth=1", "--no-tags", REMOTE, ref)
    return output("git", "-C", str(repo), "rev-parse", "FETCH_HEAD")


def build_release(slug, base, sha):
    with tempfile.TemporaryDirectory(prefix=f"{slug}-", dir=ROOT / "builds") as directory:
        work = Path(directory)
        run("git", "-C", str(ROOT / "source.git"), "archive", "-o", str(work / "source.tar"), sha, "--", *SOURCE_PATHS)
        os.chown(work, 1000, 1000)
        run(
            "docker", "run", "--rm", "--user", "1000:1000", "--cap-drop=ALL",
            "--security-opt=no-new-privileges", "--memory=2g", "--cpus=2", "--pids-limit=256",
            "--mount", f"type=bind,src={work},dst=/work", "--workdir=/work",
            IMAGE, "bash", "-ec",
            'mkdir source; tar -xf source.tar -C source; cd source; bash deploy/stas-stage/build.sh "$1"; mv .output /work/app',
            "--", base,
            timeout=900,
        )
        app = work / "app"
        if app.is_symlink() or not (app / "server/index.mjs").is_file():
            raise RuntimeError("Build did not create an app directory")
        release = ROOT / "releases" / work.name
        app.rename(release)
        return release


def start_stage(name, base, branch, sha, release):
    run(
        "docker", "run", "--detach", "--name", name, "--network", NETWORK,
        "--restart=unless-stopped", "--read-only", "--tmpfs", "/tmp:rw,noexec,nosuid,size=32m",
        "--user", "1000:1000", "--cap-drop=ALL", "--security-opt=no-new-privileges",
        "--memory=1g", "--cpus=0.75", "--pids-limit=128",
        "--label", f"{MANAGED}={sha}", "--label", f"stas-stage.branch={branch}",
        "--mount", f"type=bind,src={release},dst=/app,readonly", "--workdir=/app",
        "--env", "ALLOW_PGLITE=1", "--env", "HOST=0.0.0.0", "--env", "PORT=8080", "--env", f"NITRO_APP_BASE_URL={base}",
        IMAGE, "node", "server/index.mjs",
    )


def retire_old_slug(branch, slug):
    legacy = fallback_slug(branch)
    for old_slug in {short_slug(branch), legacy} - {slug, None}:
        name = f"{CONTAINER_PREFIX}{old_slug}"
        stage = current_stage(name)
        if stage and (stage.branch == branch or (stage.branch is None and old_slug == legacy)):
            run("docker", "rm", "-f", name)
            shutil.rmtree(stage.release)


def publish(branch, sha, slug):
    base = f"/stas-stage/{slug}/"
    name = f"{CONTAINER_PREFIX}{slug}"
    active = current_stage(name)
    if active and active.branch not in (branch, None):
        raise RuntimeError(f"Preview {base} belongs to {active.branch}")
    if active and active.branch is None and slug not in (branch, fallback_slug(branch)):
        raise RuntimeError(f"Legacy preview {base} has no branch label")
    if active and active.sha == sha and active.running and active.branch == branch:
        retire_old_slug(branch, slug)
        return
    if fetch_head(branch) != sha:
        print(f"Waiting for CI on current head of {branch}", flush=True)
        return
    print(f"Building {branch} at {sha} for {base}", flush=True)
    release = build_release(slug, base, sha)
    candidate = f"stas-candidate-{release.name}"
    previous = f"stas-backup-{release.name}"
    candidate_active = False
    previous_saved = False

    try:
        start_stage(candidate, base, branch, sha, release)
        run(
            "docker", "exec", "-i", candidate, "node", "--input-type=module", "-", f"http://127.0.0.1:8080{base}",
            input=SMOKE.read_bytes(), timeout=120,
        )
        if fetch_head(branch) != sha:
            raise RuntimeError(f"Head changed while building {branch}")
        if active:
            run("docker", "rename", name, previous)
            previous_saved = True
        run("docker", "rename", candidate, name)
        candidate_active = True
        run(NODE, str(SMOKE), ORIGIN + base, timeout=120)
    except Exception:
        failed_name = name if candidate_active else candidate
        run("docker", "logs", "--tail", "20", failed_name, check=False)
        run("docker", "rm", "-f", failed_name, stdout=subprocess.DEVNULL, check=False)
        if previous_saved:
            run("docker", "rename", previous, name)
        shutil.rmtree(release)
        raise

    if previous_saved:
        run("docker", "rm", "-f", previous)
        if active.release != release:
            shutil.rmtree(active.release)
    retire_old_slug(branch, slug)
    print(f"Published {branch} at {ORIGIN}{base}", flush=True)


def sync():
    proxy_networks = json.loads(output(
        "docker", "inspect", "--format", "{{json .NetworkSettings.Networks}}", "esk-edge",
    ))
    if NETWORK not in proxy_networks:
        run("docker", "network", "connect", NETWORK, "esk-edge")
    for directory in ("builds", "releases"):
        (ROOT / directory).mkdir(parents=True, exist_ok=True)
    heads = remote_branches()
    failed = False
    for branch, sha in successful_runs().items():
        if heads.get(branch) != sha:
            continue
        try:
            publish(branch, sha, preview_slug(branch, heads))
        except (OSError, RuntimeError, subprocess.SubprocessError) as error:
            failed = True
            print(f"{branch}: {error}", file=sys.stderr, flush=True)
    if failed:
        sys.exit(1)


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "slug":
        print(preview_slug(sys.argv[2], remote_branches()))
    elif len(sys.argv) == 1:
        sync()
    else:
        sys.exit("Usage: sync.py [slug BRANCH]")
