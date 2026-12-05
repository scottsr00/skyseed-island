"""Render a reproducible three-frame detail sheet using installed Chrome or Chromium."""
import argparse
import base64
import html
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("scene", choices=["boat-left", "boat-right", "surf-left", "surf-right"])
parser.add_argument("output", type=Path, help="new PNG file")
args = parser.parse_args()
chrome = (os.environ.get("CHROME_BIN") or shutil.which("google-chrome")
          or shutil.which("chromium") or "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
dist = Path.cwd() / "dist"
page = (dist / "index.html").read_text()
bootstrap = """<script>
requestAnimationFrame = () => 0;
let previewSeed = 12345;
Math.random = () => ((previewSeed = (Math.imul(1664525, previewSeed) + 1013904223) >>> 0) / 4294967296);
Date.now = () => 1700000000000;
</script>"""
page = page.replace("<head>", '<head><base href="' + html.escape(dist.as_uri()) + '/">' + bootstrap, 1)
scene_code = Path(__file__).with_name("scene.js").read_text()
capture = """try {
  document.body.textContent = 'SCENE_PNG=' + captureScene(SCENE_NAME) + '#END';
} catch (error) {
  document.body.textContent = 'SCENE_ERROR=' + error.stack;
}""".replace("SCENE_NAME", json.dumps(args.scene))
page = page.replace("</body>", "<script>" + scene_code + capture + "</script></body>", 1)
with tempfile.TemporaryDirectory(prefix="skyseed-scene-") as directory:
    temp = Path(directory)
    preview = temp / "scene.html"
    preview.write_text(page)
    result = subprocess.run([chrome, "--headless", "--disable-gpu", "--disable-extensions",
                             "--no-first-run", "--user-data-dir=" + str(temp / "profile"),
                             "--window-size=900,640", "--dump-dom", preview.as_uri()],
                            capture_output=True, text=True, timeout=60, check=True)
match = re.search(r">SCENE_PNG=([A-Za-z0-9+/=]+)#END", result.stdout)
if not match:
    error = re.search(r">SCENE_ERROR=(.*?)</body>", result.stdout, re.S)
    raise SystemExit(html.unescape(error[1]) if error else "Missing capture: " + result.stdout[-450:])
with args.output.open("xb") as output:
    output.write(base64.b64decode(match[1], validate=True))
print(args.output)
