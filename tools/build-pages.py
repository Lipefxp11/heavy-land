"""Build Pages from the approved release; only the compiled HTML is deployed."""
import hashlib, json, re, shutil, sys, urllib.request, zipfile
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
OUT = BASE / "_site"
CACHE = BASE / ".web-cache"
MAX_ZIP = 200_000_000
MAX_HTML = 150_000_000

def package_info(manifest):
    if manifest.get("schema") != 1 or not re.fullmatch(r"\d{1,5}\.\d{1,5}\.\d{1,5}", manifest.get("version", "")):
        raise ValueError("Manifesto inválido")
    tag = "v" + manifest["version"]
    if manifest.get("tag") != tag or type(manifest.get("build")) is not int or manifest["build"] < 1:
        raise ValueError("Build inválido")
    kind = "web" if "web" in manifest else "pc"
    a = manifest[kind]
    name = "HEAVYLAND-WEB.zip" if kind == "web" else "HEAVYLAND-PC.zip"
    url = "https://github.com/Lipefxp11/heavy-land/releases/download/" + tag + "/" + name
    if a["url"] != url or not re.fullmatch(r"[a-f0-9]{64}", a["sha256"]) or type(a["bytes"]) is not int or not 0 < a["bytes"] <= MAX_ZIP:
        raise ValueError("Pacote inválido")
    return a

def valid_file(p, a):
    if not p.is_file() or p.stat().st_size != a["bytes"]:
        return False
    with p.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest() == a["sha256"]

def download(a):
    CACHE.mkdir(exist_ok=True)
    dest = CACHE / (a["sha256"] + ".zip")
    if valid_file(dest, a):
        return dest
    partial = dest.with_suffix(".part")
    with urllib.request.urlopen(urllib.request.Request(a["url"], headers={"User-Agent":"HeavyLand-Pages/1"}), timeout=60) as r, partial.open("wb") as f:
        if not r.geturl().startswith("https://"):
            raise ValueError("Redirecionamento não seguro")
        count = 0
        while chunk := r.read(1024*1024):
            count += len(chunk)
            if count > a["bytes"]:
                raise ValueError("Tamanho divergente")
            f.write(chunk)
    if not valid_file(partial, a):
        partial.unlink(missing_ok=True)
        raise ValueError("SHA-256/tamanho divergente")
    partial.replace(dest)
    return dest

def extract(archive, out, manifest):
    out.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(archive) as z:
        entries = [x for x in z.infolist() if x.filename == "index.html"]
        if len(entries) != 1 or not 0 < entries[0].file_size <= MAX_HTML:
            raise ValueError("HTML ausente ou excessivo")
        data = z.read(entries[0])
        if b"window.launchHL" not in data or b"</html>" not in data.lower():
            raise ValueError("Jogo compilado inválido")
        (out / "index.html").write_bytes(data)
    (out / "version.json").write_text(json.dumps({"schema":1,"version":manifest["version"],"build":manifest["build"]})+"\n")

def main():
    manifest = json.loads((BASE / "updates/release.json").read_text())
    a = package_info(manifest)
    archive = download(a)
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir()
    for pattern in ("*.html","*.css","*.js","*.txt","*.json","*.md"):
        for p in BASE.glob(pattern):
            if p.is_file(): shutil.copy2(p, OUT / p.name)
    for name in ("assets","updates"):
        shutil.copytree(BASE / name, OUT / name)
    (OUT / ".nojekyll").touch()
    extract(archive, OUT / "play", manifest)
    print("Site e jogo web verificados:", manifest["version"], manifest["build"])

if __name__ == "__main__":
    main()
