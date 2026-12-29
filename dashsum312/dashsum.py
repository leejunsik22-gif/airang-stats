"""312 통합 대시보드 요약 파일(공통 양식 v1) 만들기 — 시험판, 가상 자료 전용.
stats.py·관리자 화면은 건드리지 않고, stats.py 결과 모양(latest.json)과 대상수 표에서 합계만 뽑는다.
실제 자료 연결·새 키·공개 위치 저장은 하지 않는다(대표 승인 사항).
사용: python3 dashsum.py --stats 가상자료/stats_this.json --prev 가상자료/stats_prev.json --target 가상자료/대상수.json --inq 3 --out 출력/대시보드요약_v1.json
"""
import argparse, json, re, sys, os
from datetime import datetime, timezone, timedelta

KST = timezone(timedelta(hours=9))
GU = [("djdonggu", "대전 동구"), ("djjunggu", "대전 중구"), ("djseogu", "대전 서구"), ("yuseong", "대전 유성구"), ("daedeok", "대전 대덕구")]
STATES = {"정상", "주의", "문제", "자료 없음", "갱신 지연"}
KEYS = {"사업", "기간", "갱신시각", "상태", "수집", "방문_회", "지난달_방문_회", "문의_건", "지역", "들어온곳_상위3"}
REF_NAMES = [("검색", r"google|naver|daum|bing|search"), ("인스타", r"instagram"), ("카카오", r"kakao"), ("블로그", r"blog")]

# 값 개인정보 검사: 전화·이메일·주민번호·주소·검색어 원문·사람 이름 목록
PII = [("전화번호", re.compile(r"0\d{1,2}[-.\s]?\d{3,4}[-.\s]?\d{4}")),
       ("이메일", re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+")),
       ("주민번호", re.compile(r"\d{6}\s?-\s?[1-4]\d{6}")),
       ("주소", re.compile(r"(로|길)\s?\d+(-\d+)?(번길)?|\d+번지|[가-힣]+(동|읍|면)\s?\d+-?\d*")),
       ("검색어 원문", re.compile(r"[?&](q|query|keyword|search)=", re.I)),
       ("사람 이름 목록", re.compile(r"(^|[\s,·])[김이박최정강조윤장임한오서신권황안송류홍][가-힣]{2}([\s,·]|$).*[김이박최정강조윤장임한오서신권황안송류홍][가-힣]{2}"))]
ALLOWED_TEXT = {"효숲", "효자", "살림과 장부", "성공", "실패", "가구", "명", "검색", "인스타", "카카오", "블로그", "직접", "기타"} | STATES | {g[1] for g in GU}

class Stop(Exception): pass

def num(v):
    """숫자로 쓸 수 있는 값만 int, 아니면 None (문자·음수·빈칸)."""
    if isinstance(v, bool) or v is None: return None
    if isinstance(v, (int, float)) and v >= 0: return int(v)
    return None

def scan_pii(obj, path="$", strict=True):
    if isinstance(obj, dict):
        for k, v in obj.items(): scan_pii(k, f"{path}.(칸이름)", strict); scan_pii(v, f"{path}.{k}", strict)
    elif isinstance(obj, list):
        for i, v in enumerate(obj): scan_pii(v, f"{path}[{i}]", strict)
    elif isinstance(obj, str):
        if not strict:   # 들어오는 자료: 개인정보 모양만 막음(숫자 아닌 대상수 등은 build 에서 null 처리)
            for name, rx in PII:
                if rx.search(obj): raise Stop(f"{path}: {name} 모양 값 발견 — 파일을 만들지 않음")
            return
        if path.endswith("(칸이름)") or obj in ALLOWED_TEXT or re.fullmatch(r"\d{4}-\d{2}(-\d{2} \d{2}:\d{2})?", obj) or re.fullmatch(r"부분\(\d+개 중 \d+개\)", obj): return
        if path.endswith("대상출처") and re.fullmatch(r"[A-Za-z가-힣0-9 ·()_./:-]{2,80}", obj) and not PII[0][1].search(obj) and not PII[1][1].search(obj): return
        if path.endswith("대상확인일") and re.fullmatch(r"\d{4}-\d{2}-\d{2}", obj): return
        for name, rx in PII:
            if rx.search(obj): raise Stop(f"{path}: {name} 모양 값 발견 — 파일을 만들지 않음")
        raise Stop(f"{path}: 허용되지 않은 글자 값 — 파일을 만들지 않음")

def region_visits(stats):
    """stats.py hits_14d → 구별 방문 합계(경로 앞부분으로 구분). 자료가 없으면 None."""
    if not stats or not isinstance(stats.get("hits_14d"), list): return None
    tot = {k: 0 for k, _ in GU}
    for h in stats["hits_14d"]:
        p, c = str(h.get("path", "")), num(h.get("count"))
        if c is None: continue
        for k, _ in GU:
            if p.startswith(f"/{k}/") or p == f"/{k}": tot[k] += c
    return tot

def refs_top3(stats):
    out = {}
    for r in (stats or {}).get("refs_7d", {}).get("stats", []) if isinstance((stats or {}).get("refs_7d"), dict) else []:
        n, c = str(r.get("name") or ""), num(r.get("count"))
        if c is None: continue
        lab = next((nm for nm, rx in REF_NAMES if re.search(rx, n, re.I)), "직접" if n in ("", "(no data)") else "기타")
        out[lab] = out.get(lab, 0) + c
    return [{"이름": k, "회": v} for k, v in sorted(out.items(), key=lambda x: -x[1])[:3]]

def build(stats, prev, target, inq, now=None):
    now = now or datetime.now(KST)
    cur, old = region_visits(stats), region_visits(prev)
    ok = cur is not None
    regions = []
    for k, name in GU:
        t = (target or {}).get(name) or {}
        tn = num(t.get("대상수"))
        tn = tn if tn and tn > 0 else None          # 필수 1: 없음·0·음수·문자 → null
        v = cur.get(k) if ok else None
        regions.append({"지역이름": name, "지역화면_방문_회": v, "지난달_회": (old or {}).get(k) if old else None,
                        "대상수": tn, "대상단위": "가구", "대상출처": t.get("대상출처") if tn else None,
                        "대상확인일": t.get("대상확인일") if tn else None,
                        "천당_방문": round(v * 1000 / tn, 2) if (tn and v is not None) else None})
    total = (stats or {}).get("total_14d", {}).get("total") if isinstance((stats or {}).get("total_14d"), dict) else None
    ptotal = (prev or {}).get("total_14d", {}).get("total") if isinstance((prev or {}).get("total_14d"), dict) else None
    state = "자료 없음" if not ok else ("주의" if any(r["대상수"] is None for r in regions) else "정상")
    s = {"사업": "효숲", "기간": now.strftime("%Y-%m"), "갱신시각": now.strftime("%Y-%m-%d %H:%M"), "상태": state,
         "수집": "성공" if ok else "실패", "방문_회": num(total) if ok else None, "지난달_방문_회": num(ptotal),
         "문의_건": num(inq), "지역": regions, "들어온곳_상위3": refs_top3(stats) if ok else []}
    assert set(s) == KEYS and s["상태"] in STATES
    return s

def ranking(summary):
    """순위: 천당_방문이 있는 지역만(대상 자료 없음 지역은 뺌)."""
    rs = [r for r in summary["지역"] if r["천당_방문"] is not None]
    return [r["지역이름"] for r in sorted(rs, key=lambda r: -r["천당_방문"])]

def main():
    a = argparse.ArgumentParser(); a.add_argument("--stats"); a.add_argument("--prev"); a.add_argument("--target"); a.add_argument("--inq", default=None); a.add_argument("--out", required=True); a.add_argument("--log", default="dashsum_멈춤기록.txt")
    o = a.parse_args()
    rd = lambda p: json.load(open(p, encoding="utf-8")) if p and os.path.exists(p) else None
    inputs = {"stats": rd(o.stats), "prev": rd(o.prev), "target": rd(o.target)}
    try:
        for k in ("target",): scan_pii(inputs[k], k, strict=False)      # 들어오는 대상 표 값도 검사
        s = build(inputs["stats"], inputs["prev"], inputs["target"], int(o.inq) if o.inq not in (None, "") and str(o.inq).isdigit() else None)
        scan_pii(s)                                         # 필수 2: 만든 값 전체 검사
    except Stop as e:
        open(o.log, "a", encoding="utf-8").write(f"{datetime.now(KST):%Y-%m-%d %H:%M} 멈춤: {e}\n")
        print("멈춤:", e); sys.exit(2)
    os.makedirs(os.path.dirname(o.out) or ".", exist_ok=True)
    json.dump(s, open(o.out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("만듦:", o.out, "| 순위:", " > ".join(ranking(s)) or "(없음)")

if __name__ == "__main__": main()
