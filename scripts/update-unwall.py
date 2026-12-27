"""Manual refresh: python scripts/update-unwall.py, then npm run build:all-in-one.
Pass a local copy of the official supportedSites asset for offline regeneration.
If the sibling website checkout is available its snapshot is refreshed as well.
"""
import json, re, sys, pathlib, urllib.request
from urllib.parse import urljoin

def read(path):
    return urllib.request.urlopen(urljoin('https://unwall.app/',path),timeout=30).read().decode()

if len(sys.argv)>1:
    asset=pathlib.Path(sys.argv[1]).read_text()
else:
    main=re.search(r'src="(/assets/index-[\w-]+\.js)"',read('/'))[1]
    asset=read('/assets/'+re.search(r'(supportedSites-[\w-]+\.js)',read(main))[1])
sites=json.loads(asset.split(chr(96))[1])
domains=sorted({d for site in sites for d in site['domains']})
if len(domains)<1000 or not all(re.fullmatch(r'[a-z0-9.-]+',d) and '.' in d for d in domains):
    raise ValueError('Unexpected UnWall domain data')
print(len(sites),'publications,',len(domains),'domains')
for name in ['ArchiveToday','InternetArchive','AllGoInternetArchive']:
    path=pathlib.Path('src/'+name+'.user.js')
    code=path.read_text()
    hosts=set(re.findall(r'@match +https://([^/]+)',code))
    subset=domains if name.startswith('All') else [d for d in domains if d in hosts or 'www.'+d in hosts]
    line="const unwallDomains = new Set('"+" ".join(subset)+"'.split(' '));"
    code,count=re.subn(r'const unwallDomains = .*',line,code)
    assert count==1
    path.write_text(code)
blog=pathlib.Path('../christorng.github.io/public/bookmarks/redirect-options.mjs')
if blog.is_file():
    code,count=re.subn(r'const unwallDomains = .*',line,blog.read_text())
    assert count==1
    blog.write_text(code)
