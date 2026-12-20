import os, re, json, cmudict
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # 저장소 맨 위 폴더
# 사용법: pip install cmudict  →  python tools/build_words.py
# data/src/words_34.txt, words_56.txt 를 고친 뒤 실행하면 발음기호가 붙은 data/words.json 이 다시 만들어져요.
d = cmudict.dict()

VOW = {'AA':'ɑ','AE':'æ','AH':'ʌ','AO':'ɔ','AW':'aʊ','AY':'aɪ','EH':'ɛ','ER':'ɝ','EY':'eɪ','IH':'ɪ','IY':'i','OW':'oʊ','OY':'ɔɪ','UH':'ʊ','UW':'u'}
CON = {'B':'b','CH':'tʃ','D':'d','DH':'ð','F':'f','G':'ɡ','HH':'h','JH':'dʒ','K':'k','L':'l','M':'m','N':'n','NG':'ŋ','P':'p','R':'r','S':'s','SH':'ʃ','T':'t','TH':'θ','V':'v','W':'w','Y':'j','Z':'z','ZH':'ʒ'}
ONSETS2 = {'pl','pr','bl','br','tr','dr','kl','kr','gl','gr','fl','fr','sp','st','sk','sl','sm','sn','sw','θr','ʃr','tw','kw','dw','θw','sf','hj','bj','pj','kj','fj','mj','vj','nj'}
ONSETS3 = {'spr','str','skr','spl','skw','stj','spj','skj'}

# 수동 보정 (사전에 없거나 뜻에 맞는 발음이 필요한 것)
MANUAL = {
    'close': 'kloʊz', "o'clock": 'əˈklɑk', 'tv': 'ˌtiˈvi', 'kiwi': 'ˈkiwi', 'hamster': 'ˈhæmstɚ',
    'oneself': 'wʌnˈsɛlf', 'bookstore': 'ˈbʊkˌstɔr', 'popcorn': 'ˈpɑpˌkɔrn', 'firework': 'ˈfaɪɚˌwɝk',
    'classmate': 'ˈklæsˌmeɪt', 'notebook': 'ˈnoʊtˌbʊk', 'lemonade': 'ˌlɛməˈneɪd', 'ok': 'oʊˈkeɪ',
    'korea': 'kəˈriə', 'korean': 'kəˈriən', 'sneakers': 'ˈsnikɚz', 'pajamas': 'pəˈdʒɑməz',
    'camera':'ˈkæmrə','halloween':'ˌhæləˈwin','refrigerator':'rɪˈfrɪdʒəˌreɪtɚ','february':'ˈfɛbruˌɛri',
    'monday':'ˈmʌndeɪ','tuesday':'ˈtuzdeɪ','wednesday':'ˈwɛnzdeɪ','thursday':'ˈθɝzdeɪ','friday':'ˈfraɪdeɪ','saturday':'ˈsætɚdeɪ','sunday':'ˈsʌndeɪ',
    'grandma': 'ˈɡrænˌmɑ', 'grandpa': 'ˈɡrænˌpɑ', 'yummy': 'ˈjʌmi', 'hi': 'haɪ',
}

def arpa_to_ipa(ph):
    # syllable-aware stress placement (primary only)
    toks = []
    for p in ph:
        m = re.match(r'([A-Z]+)(\d)?$', p)
        toks.append((m.group(1), m.group(2)))
    nvow = sum(1 for b, s in toks if b in VOW)
    out = []
    stress_idx = None
    for i, (b, s) in enumerate(toks):
        if b in VOW and s == '1':
            stress_idx = i
    segs = []
    for i, (b, s) in enumerate(toks):
        if b in VOW:
            if b == 'AH':
                sym = 'ʌ' if s in ('1', '2') else 'ə'
            elif b == 'ER':
                sym = 'ɝ' if s in ('1', '2') else 'ɚ'
            else:
                sym = VOW[b]
            segs.append(sym)
        else:
            segs.append(CON[b])
    if nvow >= 2 and stress_idx is not None:
        j = stress_idx
        k = j
        while k > 0 and toks[k - 1][0] not in VOW:
            k -= 1
        cons = list(range(k, j))
        onset_start = j
        if len(cons) >= 1:
            onset_start = j - 1
            if len(cons) >= 2:
                two = segs[j - 2] + segs[j - 1]
                if two in ONSETS2:
                    onset_start = j - 2
                    if len(cons) >= 3:
                        three = segs[j - 3] + two
                        if three in ONSETS3:
                            onset_start = j - 3
        # 모음으로 시작하면 모음 앞에
        segs.insert(onset_start, 'ˈ')
    return ''.join(segs)

def word_ipa(w):
    lw = w.lower()
    if lw in MANUAL:
        return MANUAL[lw]
    if lw in d:
        return arpa_to_ipa(d[lw][0])
    return None

def phrase_ipa(text):
    t = text.replace('~', ' ').replace('-ing', ' ')
    t = re.sub(r"[^A-Za-z' \-]", ' ', t).replace('-', ' ')
    ws = [w for w in t.split() if w]
    outs, miss = [], []
    for w in ws:
        r = word_ipa(w)
        if r is None:
            miss.append(w)
        else:
            outs.append(r)
    if len(outs) > 1:
        # 문장/구에서는 단어별 강세 표시를 줄여 읽기 쉽게
        outs = [o.replace('ˈ', '') if i != 0 and False else o for i, o in enumerate(outs)]
    return ' '.join(outs), miss

def parse(path):
    days = []
    for line in open(path, encoding='utf-8'):
        line = line.rstrip('\n')
        if not line.strip():
            continue
        m = re.match(r'# Day (\d+) \| (.+)', line)
        if m:
            days.append({'n': int(m.group(1)), 'title': m.group(2), 'items': []})
        else:
            e, k = line.split('|', 1)
            days[-1]['items'].append([e.strip(), k.strip()])
    return days

missing = {}
cache = {}
def conv(days):
    for dd in days:
        for it in dd['items']:
            e = it[0]
            if e not in cache:
                ip, miss = phrase_ipa(e)
                if miss:
                    missing[e] = miss
                cache[e] = ip
            it.append(cache[e])
    return days

L34 = conv(parse(os.path.join(ROOT,'data/src/words_34.txt')))
L56 = conv(parse(os.path.join(ROOT,'data/src/words_56.txt')))
print('unique entries', len(cache), 'missing', missing)
json.dump({'34': L34, '56': L56}, open(os.path.join(ROOT,'data/words.json'), 'w', encoding='utf-8'), ensure_ascii=False)
import random
for k in random.Random(3).sample(sorted(cache), 25):
    print(k, '→', '/' + cache[k] + '/')
