"""Build a portable single-file static site from the checked-in browser sources.
Usage: python build.py. Only the Python standard library is needed.
"""
from pathlib import Path
from base64 import b64encode
from urllib.parse import urlparse
import argparse, json, re
ROOT = Path(__file__).resolve().parent
SRC = ROOT / 'src'
ASSETS = SRC / 'assets'

def encode(filename, mime):
    return 'data:' + mime + ';base64,' + b64encode((ASSETS / filename).read_bytes()).decode('ascii')

def build(cloud_api=''):
    assets = dict(
        logo=encode('favicon.svg', 'image/svg+xml'),
        vertical=encode('vertical.webp', 'image/webp'),
        desktop=encode('desktop.webp', 'image/webp'),
        licenses=(ASSETS / 'licenses.txt').read_text(encoding='utf-8')
    )
    cloud_meta = ''
    extra_connect = ''
    if cloud_api:
        parsed = urlparse(cloud_api)
        if parsed.scheme != 'https' or not parsed.netloc:
            raise ValueError('--cloud-api must be an https URL')
        cloud_meta = '\n<meta name="printlab-api" content="' + cloud_api.replace('&', '&amp;').replace('"', '&quot;') + '">'
        extra_connect = ' ' + parsed.scheme + '://' + parsed.netloc
    parts=['"use strict";', '(() => {','const assets='+json.dumps(assets,ensure_ascii=False)+';']
    # App modules share the bundled runtime in a single scope, with no remote imports.
    for name in ('runtime','db','store','board','components','schedule','reports','manage','editor','backup','app'):
        parts.append('\n// src/'+name+'.js\n'+(SRC/(name+'.js')).read_text(encoding='utf-8')+'\n;')
    parts.append('WL.createRoot(document.getElementById("root")).render(ui(TeamEntry));\n})();')
    script='\n'.join(parts)
    css='\n'.join((SRC/name).read_text(encoding='utf-8') for name in ['style.css','web.css'])
    if re.search(r'</script',script,re.I) or re.search(r'</style',css,re.I):
        raise ValueError("Check closing tags in inline assets.")
    html='''<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="printlab-mode" content="local">'''+cloud_meta+'''
<meta name="theme-color" content="#1f60e8">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'self'''+extra_connect+'''; base-uri 'none'; form-action 'none'">
<title>微纳 3D 打印 · 机时管理</title>
<link rel="icon" type="image/svg+xml" href="'''+assets['logo']+'''">
<style>
'''+css+'''
</style>
</head>
<body>
<div id="root"></div>
<noscript>请在浏览器中允许使用 JavaScript 后重新打开机时管理。</noscript>
<script>
'''+script+'''
</script>
</body>
</html>
'''
    target=ROOT/'index.html'
    target.write_bytes(html.encode('utf-8'))
    print(target.name,len(html.encode('utf-8')),'bytes')
if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cloud-api', default='', help='Cloudflare Worker API base URL, e.g. https://<worker>/api/')
    args = parser.parse_args()
    build(args.cloud_api)
