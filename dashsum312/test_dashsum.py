import json, os, subprocess, sys, tempfile, unittest
sys.path.insert(0, os.path.dirname(__file__)); import dashsum as D
H = os.path.dirname(os.path.abspath(__file__)); V = os.path.join(H, "가상자료")
ld = lambda n: json.load(open(os.path.join(V, n), encoding="utf-8"))
class T1_대상없음0(unittest.TestCase):
    def setUp(self): self.s = D.build(ld("stats_this.json"), ld("stats_prev.json"), ld("대상수.json"), 3)
    def test_0_빈칸_음수_문자는_null(self):
        r = {x["지역이름"]: x for x in self.s["지역"]}
        for g in ("대전 중구", "대전 유성구", "대전 대덕구"):
            self.assertIsNone(r[g]["대상수"], g); self.assertIsNone(r[g]["천당_방문"], g)
    def test_대상없는_지역은_순위에서_빠짐(self):
        self.assertEqual(D.ranking(self.s), ["대전 서구", "대전 동구"])
    def test_대상있는_지역_천당계산(self):
        r = {x["지역이름"]: x for x in self.s["지역"]}
        self.assertEqual(r["대전 서구"]["지역화면_방문_회"], 500); self.assertAlmostEqual(r["대전 서구"]["천당_방문"], 9.62, places=2)
    def test_대상표_없음(self):
        s = D.build(ld("stats_this.json"), None, None, None); self.assertEqual(D.ranking(s), []); self.assertTrue(all(x["대상수"] is None for x in s["지역"]))
    def test_수집실패는_0이_아니라_null(self):
        s = D.build(None, None, ld("대상수.json"), 1)
        self.assertEqual(s["수집"], "실패"); self.assertEqual(s["상태"], "자료 없음"); self.assertIsNone(s["방문_회"])
        self.assertTrue(all(x["지역화면_방문_회"] is None for x in s["지역"]))
    def test_양식_칸_고정(self):
        self.assertEqual(set(self.s), D.KEYS); self.assertIn(self.s["상태"], D.STATES)
class T2_값개인정보(unittest.TestCase):
    BAD = {"전화번호": "010-1234-5678", "전화 붙여씀": "01012345678", "이메일": "mom@example.com", "주민번호": "900101-2345678",
           "주소": "대전 서구 둔산로 100", "검색어 원문": "/search?q=우리아이 학원", "사람 이름 목록": "김민준, 이서연, 박지호"}
    def _run(self, val, where):
        d = tempfile.mkdtemp(); tg = ld("대상수.json"); st = ld("stats_this.json")
        if where == "대상출처": tg["대전 서구"]["대상출처"] = val
        else: st["refs_7d"]["stats"].append({"name": val, "count": 999})
        if where == "지역이름": tg[val] = {"대상수": 1}
        json.dump(tg, open(f"{d}/t.json", "w", encoding="utf-8"), ensure_ascii=False); json.dump(st, open(f"{d}/s.json", "w", encoding="utf-8"), ensure_ascii=False)
        p = subprocess.run([sys.executable, os.path.join(H, "dashsum.py"), "--stats", f"{d}/s.json", "--target", f"{d}/t.json", "--out", f"{d}/out.json", "--log", f"{d}/log.txt"], capture_output=True, text=True)
        return p, d
    def test_대상출처에_개인정보면_멈춤(self):
        for k, v in self.BAD.items():
            p, d = self._run(v, "대상출처")
            self.assertEqual(p.returncode, 2, k); self.assertFalse(os.path.exists(f"{d}/out.json"), k); self.assertIn("멈춤", open(f"{d}/log.txt", encoding="utf-8").read(), k)
    def test_값_직접검사(self):
        for k, v in self.BAD.items():
            with self.assertRaises(D.Stop, msg=k): D.scan_pii({"지역": [{"지역이름": v}]})
    def test_정상자료는_만들어짐(self):
        d = tempfile.mkdtemp()
        p = subprocess.run([sys.executable, os.path.join(H, "dashsum.py"), "--stats", os.path.join(V, "stats_this.json"), "--prev", os.path.join(V, "stats_prev.json"), "--target", os.path.join(V, "대상수.json"), "--inq", "3", "--out", f"{d}/대시보드요약_v1.json"], capture_output=True, text=True)
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr); s = json.load(open(f"{d}/대시보드요약_v1.json", encoding="utf-8"))
        self.assertEqual(s["사업"], "효숲"); self.assertEqual(len(s["지역"]), 5)
        txt = json.dumps(s, ensure_ascii=False); self.assertNotIn("/djseogu", txt); self.assertNotIn("naver", txt)
if __name__ == "__main__": unittest.main(verbosity=2)
