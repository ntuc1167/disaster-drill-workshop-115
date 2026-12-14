import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import * as XLSX from "xlsx";
import teamsQr from "@/assets/teams-qr.png.asset.json";
import {
  listPublicSignups,
  getSettings,
  createSignup,
  publicCheckin,
  adminListSignups,
  adminAddSignup,
  adminUpdateCheck,
  adminDeleteSignup,
  adminClearAll,
  adminToggleSetting,
} from "@/lib/event.functions";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "115年國家防災日災害應變演練matrix腳本計畫撰寫線上研習" },
      {
        name: "description",
        content:
          "115年8月3日上午10:00 線上研習報名及簽到退系統,提供 Microsoft Teams 會議連結與 QR Code。",
      },
      { property: "og:title", content: "115年國家防災日災害應變演練matrix腳本計畫撰寫線上研習" },
      { property: "og:description", content: "115年8月3日上午10:00 線上研習報名及簽到退系統,提供 Microsoft Teams 會議連結與 QR Code。" },
    ],
  }),
  component: Index,
});

const SCHOOL_DATA: Record<string, string[]> = {"中寮鄉":["中寮國中","中寮國小","廣福國小","永和國小","永康國小","永樂國小","清水國小","爽文國中","爽文國小","至誠國小"],"仁愛鄉":["中正國小","互助國小","仁愛國中","仁愛國小","力行國小","南豐國小","廬山國小","德鹿谷國小","春陽國小","法治國小","清境國小","發祥國小","紅葉國小","萬豐國小","親愛國小","親愛國小萬大分校","都達國小"],"信義鄉":["久美國小","人和國小","信義國中","信義國小","同富國中","同富國小","地利國小","希娜巴嵐國小","愛國國小","東埔國小","桐林國小","潭南國小","羅娜國小","豐丘國小","隆華國小","雙龍國小"],"南投市":["中興國中","僑建國小","光復國小","光榮國小","光華國小","千秋國小","南崗國中","南投國中","南投國小","嘉和國小","平和國小","康壽國小","德興國小","文山國小","新豐國小","漳和國小","漳興國小","營北國中","營盤國小","西嶺國小","鳳鳴國中"],"名間鄉":["三光國中","中山國小","僑興國小","名崗國小","名間國中","名間國小","弓鞋國小","新民國小","新街國小","田豐國小"],"國姓鄉":["乾峰國小","北山國中","北山國小","北梅國中","北港國小","南港國小","國姓國中","國姓國小","福龜國小","育樂國小","長流國小","長福國小"],"埔里鎮":["中峰國小","南光國小","史港國小","埔里國中","埔里國小","大成國中","大成國小","太平國小","宏仁國中","忠孝國小","愛蘭國小","桃源國小","水尾國小","溪南國小","育英國小","麒麟國小"],"水里鄉":["成城國小","新興國小","民和國中","民和國小","水里國中","水里國小","永興國小","郡坑國小"],"竹山鎮":["中和國小","中州國小","前山國小","延和國中","延平國小","桶頭國小","瑞竹國小","社寮國中","社寮國小","秀林國小","竹山國中","竹山國小","過溪國小","雲林國小","鯉魚國小"],"草屯鎮":["中原國小","僑光國小","北投國小","土城國小","坪頂國小","富功國小","平林國小","敦和國小","新庄國小","日新國中","旭光高中","炎峰國小","碧峰國小","草屯國中","草屯國小","虎山國小","雙冬國小"],"集集鎮":["和平國小","永昌國小","隘寮國小","集集國中","集集國小"],"魚池鄉":["五城國小","伊達邵國小","共和國小","新城國小","明潭國中","明潭國小","東光國小","頭社國小","魚池國中","魚池國小"],"鹿谷鄉":["內湖國小","初鄉國小","廣興國小","文昌國小","瑞田國小","秀峰國小","鳳凰國小","鹿谷國中","鹿谷國小"]};

const TEAMS_URL = "https://teams.live.com/meet/93659824602774?p=wm87On4qFrjdnPuHSx";

type PublicSignup = {
  id: string;
  township: string;
  school: string;
  name: string;
  title: string;
  signup_time: string;
  signin_time: string;
  signout_time: string;
};

type AdminSignup = PublicSignup & { email: string };

function nowStr() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function errMsg(e: unknown) {
  return e instanceof Error ? e.message : String(e);
}

function Index() {
  const townships = useMemo(() => Object.keys(SCHOOL_DATA).sort(), []);
  const [signups, setSignups] = useState<PublicSignup[]>([]);
  const [adminSignups, setAdminSignups] = useState<AdminSignup[]>([]);
  const [signupOpen, setSignupOpen] = useState(true);
  const [checkinOpen, setCheckinOpen] = useState(true);
  const [loading, setLoading] = useState(true);

  const [township, setTownship] = useState("");
  const [school, setSchool] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [titleInput, setTitleInput] = useState("");
  const [email, setEmail] = useState("");

  const [ciTownship, setCiTownship] = useState("");
  const [ciUser, setCiUser] = useState("");
  const [searchName, setSearchName] = useState("");

  const [adminLoginOpen, setAdminLoginOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminPwd, setAdminPwd] = useState("");
  const [adminToken, setAdminToken] = useState("");
  const [nowTime, setNowTime] = useState(nowStr());
  const [admTownship, setAdmTownship] = useState(townships[0] || "");
  const [admSchool, setAdmSchool] = useState("");
  const [admName, setAdmName] = useState("");
  const [admTitle, setAdmTitle] = useState("主任");

  const timerRef = useRef<number | null>(null);

  const listPublicFn = useServerFn(listPublicSignups);
  const getSettingsFn = useServerFn(getSettings);
  const createSignupFn = useServerFn(createSignup);
  const publicCheckinFn = useServerFn(publicCheckin);
  const adminListFn = useServerFn(adminListSignups);
  const adminAddFn = useServerFn(adminAddSignup);
  const adminUpdateCheckFn = useServerFn(adminUpdateCheck);
  const adminDeleteFn = useServerFn(adminDeleteSignup);
  const adminClearFn = useServerFn(adminClearAll);
  const adminToggleFn = useServerFn(adminToggleSetting);

  async function refreshPublic() {
    try {
      const [rows, settings] = await Promise.all([listPublicFn(), getSettingsFn()]);
      setSignups(rows);
      setSignupOpen(settings.signup_open ?? true);
      setCheckinOpen(settings.checkin_open ?? true);
    } catch (e) {
      console.error(e);
    }
  }

  async function refreshAdmin(pwd: string) {
    try {
      const rows = await adminListFn({ data: { pwd } });
      setAdminSignups(rows as AdminSignup[]);
    } catch (e) {
      alert("讀取失敗:" + errMsg(e));
    }
  }

  useEffect(() => {
    (async () => {
      await refreshPublic();
      setLoading(false);
    })();
    const poll = window.setInterval(refreshPublic, 15000);
    return () => window.clearInterval(poll);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    timerRef.current = window.setInterval(() => setNowTime(nowStr()), 1000);
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  useEffect(() => {
    setSchool("");
  }, [township]);

  useEffect(() => {
    setAdmSchool(SCHOOL_DATA[admTownship]?.[0] || "");
  }, [admTownship]);

  const checkinUsers = useMemo(
    () => signups.filter((s) => s.township === ciTownship),
    [signups, ciTownship],
  );

  const searchMatches = useMemo(() => {
    const k = searchName.trim().toLowerCase();
    if (!k) return [];
    return signups.filter((s) => s.name.toLowerCase().includes(k));
  }, [signups, searchName]);

  async function submitSignup(e: React.FormEvent) {
    e.preventDefault();
    if (!signupOpen) return alert("報名系統已關閉!");
    const nm = nameInput.trim();
    if (!township) return alert("請選擇鄉鎮市");
    if (!school) return alert("請選擇學校");
    if (!nm) return alert("請輸入姓名");
    if (nm.length < 2) return alert("姓名至少需 2 個字");
    if (!/^[\u4e00-\u9fa5a-zA-Z\s·]+$/.test(nm)) return alert("姓名僅能輸入中英文");
    if (!titleInput) return alert("請選擇職稱");
    const exist = signups.find(
      (s) => s.township === township && s.school === school && s.name === nm && s.title === titleInput,
    );
    if (exist && !confirm("此人員已報名過,是否仍要新增?")) return;

    try {
      await createSignupFn({
        data: { township, school, name: nm, title: titleInput as "主任" | "組長" | "教師" | "約聘", email: email.trim() },
      });
      alert(`✅ 報名成功!\n\n請記得於研習當天返回此頁面完成簽到退。\n登入 Teams 時,顯示名稱請設為:\n${school} ${nm}`);
      setTownship("");
      setSchool("");
      setNameInput("");
      setTitleInput("");
      setEmail("");
      await refreshPublic();
    } catch (e2) {
      alert("報名失敗:" + errMsg(e2));
    }
  }

  async function doCheck(type: "in" | "out") {
    if (!checkinOpen) return alert("簽到退系統已關閉!");
    if (!ciUser) return alert("請選擇您的姓名");
    const item = signups.find((s) => s.id === ciUser);
    if (!item) return alert("找不到資料");
    if (type === "in") {
      if (item.signin_time && !confirm(`您已於 ${item.signin_time} 簽到,是否重新簽到?`)) return;
    } else {
      if (!item.signin_time) return alert("您尚未簽到,無法簽退!");
      if (item.signout_time && !confirm(`您已於 ${item.signout_time} 簽退,是否重新簽退?`)) return;
    }
    try {
      const res = await publicCheckinFn({ data: { id: item.id, type } });
      alert(type === "in"
        ? `✅ 簽到成功!\n時間:${res.time}\n請記得研習結束前來簽退。`
        : `✅ 簽退成功!\n時間:${res.time}\n感謝您的參與!`);
      setCiUser("");
      await refreshPublic();
    } catch (e) {
      alert(errMsg(e));
    }
  }

  function selectSearchUser(id: string, tw: string) {
    setCiTownship(tw);
    setTimeout(() => setCiUser(id), 50);
    setSearchName("");
  }

  async function toggleSetting(key: "signup_open" | "checkin_open", current: boolean) {
    try {
      await adminToggleFn({ data: { pwd: adminToken, key, value: !current } });
      alert(
        !current
          ? key === "signup_open" ? "✅ 報名系統已開啟" : "✅ 簽到退系統已開啟"
          : key === "signup_open" ? "🔒 報名系統已關閉" : "🔒 簽到退系統已關閉",
      );
      await refreshPublic();
    } catch (e) {
      alert(errMsg(e));
    }
  }

  async function adminDelete(id: string) {
    if (!confirm("確定要刪除此筆報名資料?")) return;
    try {
      await adminDeleteFn({ data: { pwd: adminToken, id } });
      alert("✅ 已刪除");
      await refreshAdmin(adminToken);
      await refreshPublic();
    } catch (e) {
      alert(errMsg(e));
    }
  }
  async function adminSignIn(id: string) {
    try {
      await adminUpdateCheckFn({ data: { pwd: adminToken, id, type: "in" } });
      await refreshAdmin(adminToken);
      await refreshPublic();
    } catch (e) { alert(errMsg(e)); }
  }
  async function adminSignOut(id: string) {
    try {
      await adminUpdateCheckFn({ data: { pwd: adminToken, id, type: "out" } });
      await refreshAdmin(adminToken);
      await refreshPublic();
    } catch (e) { alert(errMsg(e)); }
  }
  async function adminAdd() {
    const nm = admName.trim();
    if (!admTownship || !admSchool || !nm || !admTitle) return alert("請填寫完整");
    if (nm.length < 2) return alert("姓名至少需 2 個字");
    try {
      await adminAddFn({
        data: {
          pwd: adminToken,
          township: admTownship,
          school: admSchool,
          name: nm,
          title: admTitle as "主任" | "組長" | "教師" | "約聘",
          email: "",
        },
      });
      setAdmName("");
      alert("✅ 新增成功");
      await refreshAdmin(adminToken);
      await refreshPublic();
    } catch (e) {
      alert(errMsg(e));
    }
  }
  async function clearAllData() {
    if (!confirm("⚠️ 確定要清空全部報名與簽到退資料?\n\n此操作無法復原!")) return;
    if (!confirm("再次確認:真的要清空所有資料嗎?")) return;
    try {
      await adminClearFn({ data: { pwd: adminToken } });
      alert("🗑️ 已清空所有資料");
      await refreshAdmin(adminToken);
      await refreshPublic();
    } catch (e) {
      alert(errMsg(e));
    }
  }

  function exportXLSX() {
    if (adminSignups.length === 0) return alert("目前沒有資料可匯出");
    const data: Record<string, string | number>[] = adminSignups.map((s, i) => ({
      編號: i + 1,
      鄉鎮市: s.township,
      校名: s.school,
      姓名: s.name,
      職稱: s.title,
      Email: s.email || "",
      報名時間: s.signup_time,
      簽到時間: s.signin_time || "未簽到",
      簽退時間: s.signout_time || "未簽退",
      狀態: !s.signin_time ? "未簽到" : !s.signout_time ? "已簽到" : "已簽退",
    }));
    const total = adminSignups.length;
    const signed = adminSignups.filter((s) => s.signin_time).length;
    const leaved = adminSignups.filter((s) => s.signout_time).length;
    data.push({});
    data.push({ 編號: "統計", 鄉鎮市: `總報名:${total} 人`, 校名: `已簽到:${signed} 人`, 姓名: `已簽退:${leaved} 人` });
    const ws = XLSX.utils.json_to_sheet(data);
    ws["!cols"] = [{ wch: 6 }, { wch: 10 }, { wch: 15 }, { wch: 10 }, { wch: 8 }, { wch: 20 }, { wch: 20 }, { wch: 20 }, { wch: 20 }, { wch: 10 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "報名與簽到退總表");
    const schoolStat: Record<string, { 鄉鎮市: string; 校名: string; 報名人數: number; 已簽到: number; 已簽退: number }> = {};
    adminSignups.forEach((s) => {
      const key = s.township + "_" + s.school;
      if (!schoolStat[key]) schoolStat[key] = { 鄉鎮市: s.township, 校名: s.school, 報名人數: 0, 已簽到: 0, 已簽退: 0 };
      schoolStat[key]["報名人數"]++;
      if (s.signin_time) schoolStat[key]["已簽到"]++;
      if (s.signout_time) schoolStat[key]["已簽退"]++;
    });
    const ws2 = XLSX.utils.json_to_sheet(Object.values(schoolStat));
    ws2["!cols"] = [{ wch: 10 }, { wch: 15 }, { wch: 10 }, { wch: 10 }, { wch: 10 }];
    XLSX.utils.book_append_sheet(wb, ws2, "各校統計");
    XLSX.writeFile(wb, `115年國家防災日研習_報名簽到退_${new Date().toISOString().slice(0, 10)}.xlsx`);
    alert("✅ 已匯出");
  }

  async function attemptLogin() {
    try {
      const rows = await adminListFn({ data: { pwd: adminPwd } });
      setAdminSignups(rows as AdminSignup[]);
      setAdminToken(adminPwd);
      setAdminLoginOpen(false);
      setAdminOpen(true);
      setAdminPwd("");
    } catch {
      alert("❌ 密碼錯誤!");
    }
  }

  return (
    <>
      <style>{css}</style>
      <div className="container">
        <div className="header">
          <h1>🚨 115年國家防災日災害應變演練<br />matrix腳本計畫撰寫線上研習</h1>
          <div className="info">
            📅 時間:115年8月3日(星期一) 上午10:00<br />
            💻 線上研習連結:<a href={TEAMS_URL} target="_blank" rel="noreferrer">Microsoft Teams 會議連結</a>
          </div>
          <div className="qr-wrap">
            <div className="qr-card">
              <img src={teamsQr.url} alt="Microsoft Teams 會議 QR Code" />
              <div className="qr-label">📱 掃描加入 Teams 會議</div>
            </div>
          </div>
        </div>

        <div className="content">
          <div className="notice info">
            ℹ️ <b>重要提醒:</b><br />
            ① 報名完成後,實際上課時請回到此頁面完成「簽到」與「簽退」。<br />
            ② 登入上課 Microsoft Teams 時,請將「顯示名稱」設為「<b>校名+姓名</b>」以利辨識。<br />
            ③ 例:五城國小 林奕成、康壽國小 陳叙君
          </div>

          <div className="main-layout">
            <div className="panel">
              <h2>📝 研習報名</h2>
              {!signupOpen && <div className="notice danger">⚠️ 目前報名系統已關閉,如有需要請聯絡主辦單位。</div>}
              <form onSubmit={submitSignup}>
                <div className="form-row">
                  <div className="form-group">
                    <label>選擇鄉鎮市 *</label>
                    <select value={township} onChange={(e) => setTownship(e.target.value)} required>
                      <option value="">-- 請選擇 --</option>
                      {townships.map((t) => (<option key={t} value={t}>{t}</option>))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label>選擇學校 *</label>
                    <select value={school} onChange={(e) => setSchool(e.target.value)} required disabled={!township}>
                      <option value="">{township ? "-- 請選擇 --" : "請先選擇鄉鎮市"}</option>
                      {township && SCHOOL_DATA[township]?.map((s) => (<option key={s} value={s}>{s}</option>))}
                    </select>
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>姓名 *</label>
                    <input type="text" maxLength={20} placeholder="請輸入您的姓名" value={nameInput} onChange={(e) => setNameInput(e.target.value)} required />
                  </div>
                  <div className="form-group">
                    <label>職稱 *</label>
                    <select value={titleInput} onChange={(e) => setTitleInput(e.target.value)} required>
                      <option value="">-- 請選擇 --</option>
                      <option value="主任">主任</option>
                      <option value="組長">組長</option>
                      <option value="教師">教師</option>
                      <option value="約聘">約聘</option>
                    </select>
                  </div>
                </div>
                <div className="form-group">
                  <label>聯絡 Email(選填)</label>
                  <input type="email" placeholder="example@school.edu.tw" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <button type="submit" className="btn btn-primary" disabled={!signupOpen}>✅ 送出報名</button>
                  <button type="button" className="btn btn-secondary" onClick={() => { setTownship(""); setSchool(""); setNameInput(""); setTitleInput(""); setEmail(""); }}>清除</button>
                </div>
              </form>
            </div>

            <div className="panel">
              <h2>✅ 簽到 / 簽退</h2>
              {!checkinOpen && <div className="notice danger">⚠️ 目前簽到退系統已關閉。</div>}
              <div className="notice">💡 <b>操作說明:</b>請先選擇鄉鎮市,系統會帶出該鄉鎮已報名人員,選擇您的姓名後點擊「簽到」或「簽退」。</div>

              <div className="form-group">
                <label>🔍 依姓名查詢</label>
                <input type="text" placeholder="輸入姓名關鍵字搜尋..." value={searchName} onChange={(e) => setSearchName(e.target.value)} />
                {searchName && (
                  <div className="search-result show">
                    {searchMatches.length === 0 ? (
                      <div style={{ padding: 10, color: "#888" }}>找不到符合「{searchName}」的報名資料</div>
                    ) : (
                      <>
                        {searchMatches.slice(0, 10).map((s) => (
                          <div key={s.id} className="search-item" onClick={() => selectSearchUser(s.id, s.township)}>
                            {s.township} / {s.school} / {s.name} ({s.title})
                            {s.signin_time && <span className="badge badge-signed" style={{ marginLeft: 5 }}>已簽到</span>}
                            {s.signout_time && <span className="badge badge-leaved" style={{ marginLeft: 5 }}>已簽退</span>}
                          </div>
                        ))}
                        {searchMatches.length > 10 && <div style={{ padding: 8, color: "#888", fontSize: 12 }}>...還有 {searchMatches.length - 10} 筆</div>}
                      </>
                    )}
                  </div>
                )}
              </div>

              <div className="form-group">
                <label>選擇鄉鎮市 *</label>
                <select value={ciTownship} onChange={(e) => { setCiTownship(e.target.value); setCiUser(""); }} disabled={!checkinOpen}>
                  <option value="">-- 請選擇 --</option>
                  {townships.map((t) => (<option key={t} value={t}>{t}</option>))}
                </select>
              </div>
              <div className="form-group">
                <label>選擇您的姓名 *</label>
                <select value={ciUser} onChange={(e) => setCiUser(e.target.value)} disabled={!ciTownship || !checkinOpen}>
                  <option value="">{ciTownship ? (checkinUsers.length ? "-- 請選擇 --" : "此鄉鎮尚無報名人員") : "請先選擇鄉鎮市"}</option>
                  {checkinUsers.map((u) => (<option key={u.id} value={u.id}>{u.school} {u.name} ({u.title})</option>))}
                </select>
              </div>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <button type="button" className="btn btn-success" disabled={!checkinOpen} onClick={() => doCheck("in")}>🟢 簽到</button>
                <button type="button" className="btn btn-warning" disabled={!checkinOpen} onClick={() => doCheck("out")}>🟡 簽退</button>
              </div>
              {loading && <div style={{ marginTop: 15, color: "#888" }}>載入雲端資料中...</div>}
            </div>
          </div>
        </div>
      </div>

      <div className="backend-link" onClick={() => { setAdminLoginOpen(true); setAdminPwd(""); }}>🔐 後台管理</div>

      {adminLoginOpen && (
        <div className="modal active" onClick={(e) => e.target === e.currentTarget && setAdminLoginOpen(false)}>
          <div className="modal-content">
            <h3>🔐 後台管理登入</h3>
            <input type="password" placeholder="請輸入管理密碼" value={adminPwd} autoFocus
              onChange={(e) => setAdminPwd(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") attemptLogin(); }} />
            <div className="modal-actions">
              <button className="btn btn-primary" onClick={attemptLogin}>登入</button>
              <button className="btn btn-secondary" onClick={() => setAdminLoginOpen(false)}>取消</button>
            </div>
            <p style={{ marginTop: 15, color: "#888", fontSize: 13 }}>提示:管理密碼請洽主辦單位</p>
          </div>
        </div>
      )}

      {adminOpen && (
        <div className="modal active">
          <div className="modal-content" style={{ maxWidth: "95%", maxHeight: "90vh", overflow: "auto", width: "95%", textAlign: "left" }}>
            <div className="admin-bar">
              <div className="admin-info">👨‍💼 管理員 ｜ 目前時間:{nowTime}</div>
              <div className="actions">
                <button className="btn btn-success" onClick={() => toggleSetting("signup_open", signupOpen)}>📝 報名:{signupOpen ? "開" : "關"}</button>
                <button className="btn btn-warning" onClick={() => toggleSetting("checkin_open", checkinOpen)}>✅ 簽到退:{checkinOpen ? "開" : "關"}</button>
                <button className="btn btn-primary" onClick={exportXLSX}>📊 匯出 XLSX</button>
                <button className="btn btn-secondary" onClick={() => { setAdminOpen(false); setAdminToken(""); setAdminSignups([]); }}>🚪 登出</button>
              </div>
            </div>

            <h3 style={{ margin: "20px 0 10px", color: "#1976d2" }}>📋 報名與簽到退總表</h3>
            <div className="scroll-x">
              <table>
                <thead>
                  <tr>
                    <th>#</th><th>鄉鎮市</th><th>校名</th><th>姓名</th><th>職稱</th><th>Email</th>
                    <th>報名時間</th><th>簽到時間</th><th>簽退時間</th><th>狀態</th><th>操作</th>
                  </tr>
                </thead>
                <tbody>
                  {adminSignups.length === 0 ? (
                    <tr><td colSpan={11} className="empty-state">尚無報名資料</td></tr>
                  ) : adminSignups.map((s, i) => {
                    const status = !s.signin_time ? <span className="badge badge-pending">未簽到</span>
                      : !s.signout_time ? <span className="badge badge-signed">已簽到</span>
                      : <span className="badge badge-leaved">已簽退</span>;
                    return (
                      <tr key={s.id}>
                        <td>{i + 1}</td><td>{s.township}</td><td>{s.school}</td>
                        <td><b>{s.name}</b></td><td>{s.title}</td>
                        <td style={{ fontSize: 12 }}>{s.email || "-"}</td>
                        <td style={{ fontSize: 12 }}>{s.signup_time}</td>
                        <td style={{ fontSize: 12 }}>{s.signin_time || "-"}</td>
                        <td style={{ fontSize: 12 }}>{s.signout_time || "-"}</td>
                        <td>{status}</td>
                        <td>
                          <button className="btn btn-warning" style={{ padding: "4px 8px", fontSize: 12 }} onClick={() => adminSignIn(s.id)}>簽到</button>{" "}
                          <button className="btn btn-primary" style={{ padding: "4px 8px", fontSize: 12 }} onClick={() => adminSignOut(s.id)}>簽退</button>{" "}
                          <button className="btn btn-danger" style={{ padding: "4px 8px", fontSize: 12 }} onClick={() => adminDelete(s.id)}>刪除</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <h3 style={{ margin: "25px 0 10px", color: "#1976d2" }}>➕ 手動新增報名</h3>
            <div style={{ background: "#f5f5f5", padding: 15, borderRadius: 8 }}>
              <div className="form-row">
                <div className="form-group">
                  <label>鄉鎮市</label>
                  <select value={admTownship} onChange={(e) => setAdmTownship(e.target.value)}>
                    {townships.map((t) => (<option key={t} value={t}>{t}</option>))}
                  </select>
                </div>
                <div className="form-group">
                  <label>學校</label>
                  <select value={admSchool} onChange={(e) => setAdmSchool(e.target.value)}>
                    {SCHOOL_DATA[admTownship]?.map((s) => (<option key={s} value={s}>{s}</option>))}
                  </select>
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>姓名</label>
                  <input type="text" maxLength={20} value={admName} onChange={(e) => setAdmName(e.target.value)} />
                </div>
                <div className="form-group">
                  <label>職稱</label>
                  <select value={admTitle} onChange={(e) => setAdmTitle(e.target.value)}>
                    <option value="主任">主任</option>
                    <option value="組長">組長</option>
                    <option value="教師">教師</option>
                    <option value="約聘">約聘</option>
                  </select>
                </div>
              </div>
              <button className="btn btn-primary" onClick={adminAdd}>新增報名</button>
            </div>

            <h3 style={{ margin: "25px 0 10px", color: "#1976d2" }}>⚙️ 資料維護</h3>
            <button className="btn btn-danger" onClick={clearAllData}>🗑️ 清空全部資料</button>
            <p style={{ color: "#888", fontSize: 13, marginTop: 8 }}>※ 此操作將清除所有報名與簽到退資料,請審慎使用</p>
          </div>
        </div>
      )}
    </>
  );
}

const css = `
*{box-sizing:border-box}
body{font-family:"Microsoft JhengHei","微軟正黑體",Arial,sans-serif;background:linear-gradient(135deg,#e3f2fd 0%,#bbdefb 100%);min-height:100vh;padding:20px;color:#333;margin:0}
.container{max-width:1100px;margin:0 auto;background:#fff;border-radius:12px;box-shadow:0 4px 20px rgba(0,0,0,.1);overflow:hidden}
.header{background:linear-gradient(135deg,#1976d2,#0d47a1);color:#fff;padding:25px 30px;text-align:center}
.header h1{font-size:22px;margin-bottom:8px}
.header .info{font-size:14px;opacity:.95;line-height:1.8}
.header .info a{color:#ffeb3b;text-decoration:underline;font-weight:bold}
.qr-wrap{margin-top:15px;display:flex;justify-content:center}
.qr-card{background:#fff;border-radius:10px;padding:12px 16px;color:#0d47a1;box-shadow:0 2px 8px rgba(0,0,0,.15);display:inline-flex;flex-direction:column;align-items:center;gap:6px}
.qr-card img{width:140px;height:140px;display:block}
.qr-label{font-size:13px;font-weight:bold}
.content{padding:30px}
.notice{background:#fff3cd;border-left:4px solid #ffc107;padding:12px;margin:15px 0;border-radius:4px;font-size:14px}
.notice.info{background:#d1ecf1;border-left-color:#17a2b8}
.notice.danger{background:#f8d7da;border-left-color:#dc3545;color:#721c24}
.main-layout{display:grid;grid-template-columns:1fr 1fr;gap:30px}
@media(max-width:800px){.main-layout{grid-template-columns:1fr}}
.panel{background:#fafafa;border:1px solid #e0e0e0;border-radius:10px;padding:20px}
.panel h2{color:#1976d2;margin-bottom:15px;padding-bottom:10px;border-bottom:2px solid #1976d2;font-size:18px}
.form-group{margin-bottom:18px}
.form-group label{display:block;margin-bottom:6px;font-weight:bold;color:#1976d2}
.form-group select,.form-group input{width:100%;padding:10px;border:2px solid #ddd;border-radius:6px;font-size:15px;transition:.2s;background:#fff}
.form-group select:focus,.form-group input:focus{outline:none;border-color:#1976d2}
.form-row{display:grid;grid-template-columns:1fr 1fr;gap:15px}
@media(max-width:500px){.form-row{grid-template-columns:1fr}}
.btn{padding:12px 28px;border:none;border-radius:6px;font-size:15px;font-weight:bold;cursor:pointer;transition:.2s}
.btn:disabled{opacity:.5;cursor:not-allowed}
.btn-primary{background:#1976d2;color:#fff}
.btn-primary:hover:not(:disabled){background:#0d47a1}
.btn-success{background:#43a047;color:#fff}
.btn-success:hover:not(:disabled){background:#2e7d32}
.btn-danger{background:#e53935;color:#fff}
.btn-danger:hover:not(:disabled){background:#c62828}
.btn-warning{background:#fb8c00;color:#fff}
.btn-warning:hover:not(:disabled){background:#ef6c00}
.btn-secondary{background:#757575;color:#fff}
.btn-secondary:hover:not(:disabled){background:#424242}
table{width:100%;border-collapse:collapse;margin-top:15px;background:#fff}
th,td{padding:10px;border:1px solid #ddd;text-align:center;font-size:14px}
th{background:#1976d2;color:#fff;font-weight:bold}
tr:nth-child(even){background:#f9f9f9}
.badge{display:inline-block;padding:3px 10px;border-radius:12px;font-size:12px;font-weight:bold}
.badge-signed{background:#c8e6c9;color:#2e7d32}
.badge-leaved{background:#bbdefb;color:#1565c0}
.badge-pending{background:#fff3cd;color:#f57c00}
.admin-bar{background:#263238;color:#fff;padding:15px 20px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;border-radius:6px}
.admin-bar .admin-info{font-size:14px}
.admin-bar .actions{display:flex;gap:8px;flex-wrap:wrap}
.admin-bar button{padding:8px 14px;font-size:13px}
.modal{position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,.5);z-index:999;display:flex;justify-content:center;align-items:center}
.modal-content{background:#fff;padding:30px;border-radius:10px;max-width:400px;width:90%;text-align:center}
.modal-content h3{margin-bottom:15px;color:#1976d2}
.modal-content input{width:100%;padding:10px;border:2px solid #ddd;border-radius:6px;margin-bottom:15px}
.modal-actions{display:flex;gap:10px;justify-content:center}
.scroll-x{overflow-x:auto}
.empty-state{text-align:center;padding:40px;color:#999}
.backend-link{position:fixed;bottom:15px;right:15px;background:#455a64;color:#fff;padding:8px 14px;border-radius:20px;cursor:pointer;font-size:13px;box-shadow:0 2px 8px rgba(0,0,0,.2);opacity:.7;z-index:50}
.backend-link:hover{opacity:1}
.search-result{margin-top:10px;padding:10px;background:#e3f2fd;border-radius:6px}
.search-item{padding:8px;border-bottom:1px solid #ddd;cursor:pointer}
.search-item:last-child{border-bottom:none}
.search-item:hover{background:#bbdefb}
@media(max-width:600px){.header h1{font-size:18px}.panel{padding:15px}}
`;
