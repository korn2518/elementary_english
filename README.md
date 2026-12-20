# 초등 영단어 30일 완성 (웹앱)

3·4학년 / 5·6학년 영단어 30일 × 30개 단어장 + 시험(뜻 쓰기·스펠링) + 발음 듣기.
서버 없이 **GitHub Pages**만으로 돌아가는 정적 웹앱(PWA)이에요.

## 하는 일
- 처음 열면 **이름 입력** → 그 이름으로 이 기기(브라우저) 안에 기록 저장
  (암기 체크, 시험 점수, 틀린 단어). 한 기기에서 여러 이름을 바꿔 쓸 수 있어요.
- **📊 내 기록**: 진도표, 최근 시험, 자주 틀린 단어, 기록 백업/불러오기
- 홈 화면에 설치 가능, 인터넷이 없어도 열려요(소리는 인터넷 필요)
- 온라인 업데이트: GitHub에 올리면 사용자 화면에 "새 버전이 나왔어요"가 떠요
- 나중에 한 사람(선생님)이 모든 학생 기록을 보는 기능을 붙일 자리가 이미 있어요(아래)

## GitHub에 올리기 (처음 한 번)
1. GitHub에서 새 저장소(예: `eng30`)를 만든다. 공개(Public)여야 무료 Pages를 쓸 수 있어요.
2. 이 폴더의 파일을 모두 저장소 맨 위에 올린다(웹에서 *Add file → Upload files*로 끌어다 놓아도 돼요).
3. 저장소 *Settings → Pages → Build and deployment*에서 Source를 `Deploy from a branch`, Branch를 `main` / `/ (root)`로 하고 Save.
4. 1~2분 뒤 `https://<내아이디>.github.io/eng30/` 에서 열려요. 이 주소를 학생들에게 알려 주세요.

## 업데이트하는 법 (계속)
- **단어·뜻을 고칠 때**: `data/src/words_34.txt` 또는 `words_56.txt`를 고치고
  `pip install cmudict` 후 `python tools/build_words.py` → `data/words.json`이 다시 만들어져요.
  (직접 `data/words.json`만 고쳐도 돼요.)
- **앱 기능을 고칠 때**: `js/`, `css/`, `index.html`을 고쳐요.
- **배포**: `python tools/bump.py 1.1.0 "바뀐 내용"` → 버전이 한 번에 올라가요 →
  `git add -A && git commit -m "v1.1.0" && git push`.
  웹에서 올릴 때는 바뀐 파일과 `version.json`, `sw.js`, `js/config.js`, `CHANGELOG.md`를 같이 올려요.
- 학생들은 앱을 다시 열면 "🔔 새 버전" 알림이 보이고 [지금 업데이트]를 누르면 돼요.
  **업데이트해도 학습 기록은 그대로 남아요.**
- 추가 수정이 필요하면 최신 zip을 Claude에게 다시 주고 요청하면 같은 구조로 이어서 고쳐 드려요.

## 기록은 어디에 저장되나요?
브라우저 `localStorage` 안에 이름별로 저장돼요(키: `eng30:p:<사용자번호>:…`).
- 같은 기기라도 **다른 브라우저/시크릿 창**에서는 기록이 안 보여요.
- 브라우저 데이터를 지우면 기록도 지워져요 → **[내 기록]에서 정기적으로 백업**.
- 시험 기록 형식(이벤트): `{id, t, type, level, day, score, total, wrong:[{en,ko,typed}]}`

## 나중에: 선생님이 온라인으로 모든 기록 보기
앱 안에 전송 부분(`js/sync.js`)이 이미 있고 **지금은 꺼져 있어요**(`js/config.js`의 `SYNC_URL`이 비어 있음).
켜는 순서(구글 스프레드시트 방식 예시):
1. 구글 스프레드시트를 새로 만들고 *확장 프로그램 → Apps Script*에 `backend/apps-script/Code.gs`를 붙여넣는다. `KEY`를 나만 아는 문구로 바꾼다.
2. *배포 → 새 배포 → 웹 앱*, 실행 사용자 "나", 액세스 "모든 사용자"로 배포하고 주소를 복사한다.
3. `js/config.js`의 `SYNC_URL`에 그 주소를, `SYNC_KEY`에 같은 문구를 넣고 새 버전으로 배포한다.
4. 학생이 시험을 보면 이름·점수·틀린 단어·암기 현황이 스프레드시트에 쌓여요. 인터넷이 없을 때 본 시험도 나중에 자동으로 보내져요.
5. `admin/index.html`(선생님용 화면)에서 주소와 문구를 넣으면 학생별 요약표를 볼 수 있어요.

> ⚠ `Code.gs`와 `admin/index.html`은 **초안**이에요. 실제 구글 계정에서 시험해 보지 않았으니 켤 때 한 번 점검이 필요해요.
> ⚠ 학생 이름과 학습 기록은 개인정보예요. 켜기 전에 학교 방침·보호자 안내를 확인하세요. `SYNC_KEY`는 화면 코드에 들어가므로 완전한 비밀이 아니에요 — 더 단단한 보호가 필요하면 로그인 방식(예: Firebase/Supabase)으로 바꾸는 게 좋아요.

## 폴더 구조
```
index.html            화면
css/app.css           모양
js/config.js          버전·온라인 전송 설정
js/store.js           이름별 저장소, 기록 로그
js/sync.js            온라인 전송(꺼져 있음)
js/app.js             단어장·시험·발음 듣기
js/ui.js              이름 입력, 내 기록, 백업, 업데이트 알림
sw.js, manifest…      오프라인·홈 화면 설치
data/words.json       단어 자료(발음기호 포함)
data/src/*.txt        단어 원본(고치는 곳)
tools/                build_words.py, bump.py
backend/, admin/      온라인 기록 모으기 초안
version.json, CHANGELOG.md
```

## 소리에 대해
단어는 구글 사전의 미국식 발음 파일을 불러와 재생하고, 표현·문장은 구글 번역 음성(기계음)을 써요.
구글이 공식으로 공개한 서비스가 아니라서 바뀌면 소리가 안 날 수 있고, 그때는 Wiktionary 녹음 → 기기 합성음 순으로 넘어가요.
