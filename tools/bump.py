#!/usr/bin/env python3
"""새 버전 배포 준비: python tools/bump.py 1.1.0 "바뀐 내용 한 줄"
version.json, js/config.js, sw.js, CHANGELOG.md 의 버전을 한 번에 올려요.
그 다음 git add -A && git commit && git push 하면 사용자 화면에 '새 버전이 나왔어요'가 떠요."""
import sys, re, json, os, datetime
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if len(sys.argv) < 2: sys.exit(__doc__)
v = sys.argv[1]; note = sys.argv[2] if len(sys.argv) > 2 else ""
today = datetime.date.today().isoformat()
def sub(path, pat, rep):
    p = os.path.join(root, path); s = open(p, encoding="utf-8").read()
    n, c = re.subn(pat, rep, s, count=1); assert c == 1, path + " 에서 버전 줄을 못 찾았어요"
    open(p, "w", encoding="utf-8").write(n)
sub("js/config.js", r'APP_VERSION: "[^"]*"', 'APP_VERSION: "%s"' % v)
sub("sw.js", r'const VERSION = "[^"]*"', 'const VERSION = "%s"' % v)
json.dump({"version": v, "released": today, "notes": note}, open(os.path.join(root, "version.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
p = os.path.join(root, "CHANGELOG.md"); s = open(p, encoding="utf-8").read()
s = s.replace("# 변경 기록\n", "# 변경 기록\n\n## %s (%s)\n- %s\n" % (v, today, note or "업데이트"), 1)
open(p, "w", encoding="utf-8").write(s)
print("버전을 %s 로 올렸어요. 이제 git add -A && git commit -m \"v%s\" && git push" % (v, v))
