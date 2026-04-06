import { useState, useEffect, useCallback } from "react";

// ═══════════════════════════════════════════════════════════
//  CONSTANTS
// ═══════════════════════════════════════════════════════════
const CAT = {
  meeting: { label: "Họp", color: "#2563EB", bg: "#EFF6FF", dot: "#2563EB" },
  important: { label: "Quan trọng", color: "#B45309", bg: "#FFFBEB", dot: "#F59E0B" },
  deadline: { label: "Deadline", color: "#DC2626", bg: "#FEF2F2", dot: "#EF4444" },
  event: { label: "Sự kiện", color: "#16A34A", bg: "#F0FDF4", dot: "#22C55E" },
  routine: { label: "Thường lệ", color: "#7C3AED", bg: "#F5F3FF", dot: "#8B5CF6" },
  hr: { label: "Nhân sự", color: "#BE185D", bg: "#FDF2F8", dot: "#EC4899" },
  training: { label: "Đào tạo", color: "#0E7490", bg: "#ECFEFF", dot: "#06B6D4" },
};
const DAYS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const DAYS_FULL = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
const MONTHS = ["Tháng 1", "Tháng 2", "Tháng 3", "Tháng 4", "Tháng 5", "Tháng 6", "Tháng 7", "Tháng 8", "Tháng 9", "Tháng 10", "Tháng 11", "Tháng 12"];
const toKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// ═══════════════════════════════════════════════════════════
//  STORAGE  →  localStorage  (thay thế window.storage của Claude)
// ═══════════════════════════════════════════════════════════
function storageGet(key) {
  try { return localStorage.getItem(key); }
  catch { return null; }
}
function storageSet(key, value) {
  try { localStorage.setItem(key, value); return true; }
  catch { return false; }
}

// ═══════════════════════════════════════════════════════════
//  CSV PARSER
// ═══════════════════════════════════════════════════════════
function parseCSV(text) {
  const lines = text.trim().split(/\r?\n/);
  if (lines.length < 2) return [];
  const headers = lines[0].split(",").map(h =>
    h.trim().replace(/^"|"$/g, "").toLowerCase()
      .replace("ngày", "date").replace("tiêu đề", "title")
      .replace("giờ bắt đầu", "starttime").replace("giờ kết thúc", "endtime")
      .replace("mô tả", "description").replace("loại", "category").replace("loai", "category")
      .replace("người phụ trách", "assignee").replace("nguoi phu trach", "assignee")
      .replace("mật khẩu", "password").replace("vai trò", "role")
  );
  return lines.slice(1).map((line, i) => {
    const vals = []; let cur = "", inQ = false;
    for (const ch of line) {
      if (ch === '"') inQ = !inQ;
      else if (ch === "," && !inQ) { vals.push(cur.trim()); cur = ""; }
      else cur += ch;
    }
    vals.push(cur.trim());
    const obj = { _idx: i };
    headers.forEach((h, idx) => { obj[h] = (vals[idx] || "").replace(/^"|"$/g, "").trim(); });
    return obj;
  }).filter(r => Object.values(r).some((v, i) => i > 0 && v));
}

// ═══════════════════════════════════════════════════════════
//  FETCH SHEET TAB
// ═══════════════════════════════════════════════════════════
async function fetchSheetTab(sheetId, tabName) {
  const base = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(tabName)}`;
  const urls = [
    base,
    `https://corsproxy.io/?url=${encodeURIComponent(base)}`,
    `https://api.allorigins.win/raw?url=${encodeURIComponent(base)}`,
  ];
  let lastErr = "";
  for (const url of urls) {
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (res.ok) {
        const text = await res.text();
        if (text && (text.includes(",") || text.includes("\n"))) return text;
      }
    } catch (e) { lastErr = e.message; }
  }
  throw new Error(`Không thể tải tab "${tabName}". ${lastErr || "Kiểm tra Sheet ID và quyền public."}`);
}

// ═══════════════════════════════════════════════════════════
//  ROOT
// ═══════════════════════════════════════════════════════════
export default function App() {
  const [screen, setScreen] = useState("loading");
  const [config, setConfig] = useState(null);
  const [currentUser, setCUser] = useState(null);

  useEffect(() => {
    const saved = storageGet("app:config");
    if (saved) {
      try { setConfig(JSON.parse(saved)); } catch { }
    }
    setScreen("login");
  }, []);

  const handleLogin = (user) => { setCUser(user); setScreen("app"); };
  const handleLogout = () => { setCUser(null); setScreen("login"); };
  const handleConfigSaved = (cfg) => setConfig(cfg);

  if (screen === "loading") return <Splash msg="Đang khởi động..." />;
  if (screen === "login") return <LoginScreen config={config} onLogin={handleLogin} onConfigSaved={handleConfigSaved} />;
  return <CalendarApp user={currentUser} config={config} onLogout={handleLogout} onConfigSaved={handleConfigSaved} />;
}

// ═══════════════════════════════════════════════════════════
//  SPLASH
// ═══════════════════════════════════════════════════════════
function Splash({ msg }) {
  return (
    <div style={{ height: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#F8F9FB", fontFamily: "'Inter',sans-serif", flexDirection: "column", gap: 12 }}>
      <div style={{ width: 48, height: 48, background: "#2563EB", borderRadius: 14, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 26 }}>📅</div>
      <div style={{ fontSize: 14, color: "#6B7280" }}>{msg}</div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
//  LOGIN SCREEN
// ═══════════════════════════════════════════════════════════
function LoginScreen({ config, onLogin, onConfigSaved }) {
  const [users, setUsers] = useState([]);
  const [selUser, setSelUser] = useState("");
  const [userInput, setUserInput] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [fetching, setFetching] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);

  // Setup state (first run)
  const [sheetId, setSheetId] = useState(config?.sheetId || "");
  const [usersTab, setUsersTab] = useState(config?.usersTab || "users");
  const [calendarTab, setCalTab] = useState(config?.calendarTab || "calendar");
  const [adminPwSetup, setAdminPwSetup] = useState("");
  const [loading, setLoading] = useState(false);
  const [configErr, setConfigErr] = useState("");
  const [configOk, setConfigOk] = useState("");
  const [testResult, setTestResult] = useState(null);

  useEffect(() => {
    if (!config) return;
    setFetching(true);
    (async () => {
      try {
        const text = await fetchSheetTab(config.sheetId, config.usersTab);
        const rows = parseCSV(text);
        setUsers(rows.map(r => ({
          name: r.name || r["tên"] || "",
          role: (r.role || r["vai trò"] || "member").toLowerCase(),
          password: r.password || r["mật khẩu"] || "",
        })).filter(u => u.name));
      } catch (e) { setError("Không thể tải danh sách người dùng: " + e.message); }
      setFetching(false);
    })();
  }, [config]);

  const handleLogin = () => {
    const name = userInput.trim();
    if (!name) { setError("Vui lòng nhập tên tài khoản."); return; }
    const user = users.find(u => u.name.toLowerCase() === name.toLowerCase());
    if (!user) { setError(`Không tìm thấy tài khoản "${name}".`); return; }
    if (user.password && user.password !== password) { setError("Mật khẩu không đúng."); return; }
    setError("");
    onLogin(user);
  };

  const filteredSuggestions = userInput.trim().length > 0
    ? users.filter(u => u.name.toLowerCase().includes(userInput.toLowerCase()))
    : users;

  const pickSuggestion = (name) => {
    setUserInput(name);
    setSelUser(name);
    setShowSuggestions(false);
    setPassword("");
    setError("");
  };

  const handleSaveConfig = async () => {
    setConfigErr(""); setConfigOk(""); setLoading(true);
    if (!sheetId.trim()) { setConfigErr("Nhập Sheet ID."); setLoading(false); return; }
    const id = sheetId.match(/\/d\/([a-zA-Z0-9_-]+)/)?.[1] || sheetId.trim();
    try {
      await fetchSheetTab(id, usersTab);
      await fetchSheetTab(id, calendarTab);
      const cfg = { sheetId: id, usersTab, calendarTab, adminPassword: adminPwSetup || config?.adminPassword || "admin123" };
      storageSet("app:config", JSON.stringify(cfg));
      onConfigSaved(cfg);
      setConfigOk("✓ Cấu hình đã lưu! Reload trang để đăng nhập.");
    } catch (e) { setConfigErr(e.message); }
    setLoading(false);
  };

  const handleTestSheet = async () => {
    if (!sheetId.trim()) return;
    const id = sheetId.match(/\/d\/([a-zA-Z0-9_-]+)/)?.[1] || sheetId.trim();
    setLoading(true); setTestResult(null); setConfigErr("");
    try {
      const uText = await fetchSheetTab(id, usersTab);
      const cText = await fetchSheetTab(id, calendarTab);
      setTestResult({ users: parseCSV(uText).length, events: parseCSV(cText).length });
    } catch (e) { setConfigErr(e.message); }
    setLoading(false);
  };

  const matchedUser = users.find(u => u.name.toLowerCase() === userInput.trim().toLowerCase());
  const needsPassword = matchedUser?.password;

  return (
    <div style={{ height: "100vh", display: "flex", background: "#F1F5F9", fontFamily: "'Inter',-apple-system,sans-serif" }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap'); *{box-sizing:border-box;margin:0;padding:0} input,select,button,textarea{font-family:inherit;cursor:pointer}`}</style>

      {/* LEFT BRANDING */}
      <div style={{ width: 380, background: "#1E40AF", display: "flex", flexDirection: "column", justifyContent: "center", padding: "48px 40px", flexShrink: 0 }}>
        <div style={{ width: 52, height: 52, background: "rgba(255,255,255,.15)", borderRadius: 14, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 26, marginBottom: 28 }}>📅</div>
        <div style={{ fontSize: 26, fontWeight: 700, color: "#fff", letterSpacing: "-.5px", marginBottom: 10, lineHeight: 1.3 }}>Lịch Nội Bộ<br />Công Ty</div>
        <div style={{ fontSize: 14, color: "#93C5FD", lineHeight: 1.7, marginBottom: 32 }}>Quản lý lịch làm việc, phân công nhiệm vụ và theo dõi deadline toàn đội.</div>
        {[["🔒", "Phân quyền theo tài khoản", "Mỗi người chỉ thấy lịch của mình"],
        ["📊", "Đồng bộ Google Sheet", "Dữ liệu cập nhật real-time"],
        ["👥", "Hỗ trợ nhiều team", "Gắn lịch cho cá nhân hoặc nhóm"]
        ].map(([ico, t, s]) => (
          <div key={t} style={{ display: "flex", gap: 12, alignItems: "flex-start", marginBottom: 16 }}>
            <span style={{ fontSize: 18, marginTop: 1 }}>{ico}</span>
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: "#E0F2FE" }}>{t}</div>
              <div style={{ fontSize: 12, color: "#7DD3FC" }}>{s}</div>
            </div>
          </div>
        ))}
      </div>

      {/* RIGHT PANEL */}
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: 32, overflowY: "auto" }}>
        <div style={{ width: "100%", maxWidth: 420 }}>

          {/* ── FIRST SETUP (no config) ── */}
          {!config && (
            <div style={{ background: "#fff", borderRadius: 16, padding: 28, boxShadow: "0 4px 24px rgba(0,0,0,.08)", border: "1px solid #E5E7EB", marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                <span style={{ fontSize: 20 }}>⚙️</span>
                <div style={{ fontSize: 17, fontWeight: 700, color: "#111827" }}>Cài đặt lần đầu</div>
              </div>
              <div style={{ fontSize: 13, color: "#6B7280", marginBottom: 20, lineHeight: 1.6 }}>
                Admin kết nối Google Sheet để mọi người đăng nhập được ngay.
              </div>
              <Label>Google Sheet ID hoặc URL</Label>
              <Input value={sheetId} onChange={e => setSheetId(e.target.value)} placeholder="Paste URL hoặc Sheet ID" />
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div>
                  <Label>Tab người dùng</Label>
                  <Input value={usersTab} onChange={e => setUsersTab(e.target.value)} placeholder="users" />
                </div>
                <div>
                  <Label>Tab lịch</Label>
                  <Input value={calendarTab} onChange={e => setCalTab(e.target.value)} placeholder="calendar" />
                </div>
              </div>
              <Label>Mật khẩu admin (tùy chọn)</Label>
              <Input type="password" value={adminPwSetup} onChange={e => setAdminPwSetup(e.target.value)} placeholder="Mặc định: admin123" />
              {testResult && <OkBox>✓ Kết nối OK · {testResult.users} người dùng · {testResult.events} sự kiện</OkBox>}
              {configErr && <ErrBox>{configErr}</ErrBox>}
              {configOk && <OkBox>{configOk}</OkBox>}
              <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
                <BtnSecondary onClick={handleTestSheet} disabled={loading}>Kiểm tra kết nối</BtnSecondary>
                <BtnPrimary onClick={handleSaveConfig} disabled={loading} style={{ flex: 1 }}>{loading ? "Đang lưu..." : "Lưu & Kích hoạt"}</BtnPrimary>
              </div>
              <div style={{ marginTop: 16, padding: "10px 12px", background: "#FFFBEB", borderRadius: 8, border: "1px solid #FDE68A" }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "#B45309", marginBottom: 4 }}>Cấu trúc Google Sheet (2 tab):</div>
                <div style={{ fontSize: 11, color: "#78350F", lineHeight: 1.8 }}>
                  <b>Tab "{usersTab}":</b> name · role (admin/member) · password<br />
                  <b>Tab "{calendarTab}":</b> date · title · startTime · endTime · description · category · assignee
                </div>
              </div>
            </div>
          )}

          {/* ── LOGIN ── */}
          {config && (
            <div style={{ background: "#fff", borderRadius: 16, padding: 28, boxShadow: "0 4px 24px rgba(0,0,0,.08)", border: "1px solid #E5E7EB" }}>
              <div style={{ fontSize: 20, fontWeight: 700, color: "#111827", marginBottom: 4 }}>Đăng nhập</div>
              <div style={{ fontSize: 13, color: "#6B7280", marginBottom: 22 }}>Nhập tên tài khoản để xem lịch của bạn</div>
              {fetching ? (
                <div style={{ textAlign: "center", padding: "24px 0", color: "#6B7280", fontSize: 13 }}>⏳ Đang tải danh sách...</div>
              ) : users.length === 0 && !error ? (
                <div style={{ textAlign: "center", padding: "24px 0", color: "#EF4444", fontSize: 13 }}>Không có người dùng. Admin kiểm tra lại Sheet.</div>
              ) : (
                <>
                  <Label>Tên tài khoản</Label>
                  <div style={{ position: "relative", marginBottom: 12 }}>
                    <input
                      value={userInput}
                      onChange={e => { setUserInput(e.target.value); setSelUser(""); setError(""); setShowSuggestions(true); }}
                      onFocus={() => setShowSuggestions(true)}
                      onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
                      onKeyDown={e => {
                        if (e.key === "Enter") handleLogin();
                        if (e.key === "Escape") setShowSuggestions(false);
                      }}
                      placeholder="Nhập tên của bạn..."
                      autoComplete="off"
                      style={{ width: "100%", border: "1px solid #E5E7EB", background: "#F9FAFB", color: "#111827", padding: "9px 12px", borderRadius: 8, fontSize: 14, outline: "none", fontFamily: "inherit" }}
                    />
                    {showSuggestions && filteredSuggestions.length > 0 && (
                      <div style={{ position: "absolute", top: "calc(100% + 4px)", left: 0, right: 0, background: "#fff", border: "1px solid #E5E7EB", borderRadius: 8, boxShadow: "0 4px 16px rgba(0,0,0,.1)", zIndex: 50, maxHeight: 200, overflowY: "auto" }}>
                        {filteredSuggestions.map(u => (
                          <div key={u.name} onMouseDown={() => pickSuggestion(u.name)}
                            style={{ padding: "9px 14px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 14, color: "#111827" }}
                            onMouseEnter={e => e.currentTarget.style.background = "#F3F4F6"}
                            onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
                            <span>{u.name}</span>
                            {u.role === "admin" && <span style={{ fontSize: 10, fontWeight: 700, color: "#B45309", background: "#FEF3C7", padding: "2px 7px", borderRadius: 20 }}>Admin</span>}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  {needsPassword && (
                    <>
                      <Label>Mật khẩu</Label>
                      <Input type="password" value={password} onChange={e => { setPassword(e.target.value); setError(""); }}
                        placeholder="Nhập mật khẩu" onKeyDown={e => e.key === "Enter" && handleLogin()} />
                    </>
                  )}
                  {error && <ErrBox>{error}</ErrBox>}
                  <BtnPrimary onClick={handleLogin} style={{ width: "100%", padding: "11px" }}>Đăng nhập</BtnPrimary>
                </>
              )}
            </div>
          )}

          {/* ── ADMIN RECONFIG ── */}
          <div style={{ textAlign: "center", marginTop: 14 }}>
            <button onClick={() => setShowAdmin(v => !v)} style={{ background: "none", border: "none", color: "#9CA3AF", fontSize: 12, cursor: "pointer" }}>
              {showAdmin ? "Ẩn cài đặt admin ▲" : "⚙ Cài đặt admin"}
            </button>
          </div>
          {showAdmin && config && (
            <AdminReconfigure config={config} onSaved={cfg => { onConfigSaved(cfg); setShowAdmin(false); window.location.reload(); }} />
          )}
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
//  ADMIN RECONFIGURE
// ═══════════════════════════════════════════════════════════
function AdminReconfigure({ config, onSaved }) {
  const [adminPw, setAdminPw] = useState("");
  const [authed, setAuthed] = useState(false);
  const [sheetId, setSheetId] = useState(config.sheetId);
  const [usersTab, setUsersTab] = useState(config.usersTab);
  const [calTab, setCalTab] = useState(config.calendarTab);
  const [newPw, setNewPw] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");

  const tryAuth = () => {
    if (adminPw === (config.adminPassword || "admin123")) setAuthed(true);
    else setErr("Mật khẩu admin không đúng.");
  };

  const save = async () => {
    setErr(""); setOk(""); setLoading(true);
    try {
      const id = sheetId.match(/\/d\/([a-zA-Z0-9_-]+)/)?.[1] || sheetId.trim();
      await fetchSheetTab(id, usersTab);
      await fetchSheetTab(id, calTab);
      const cfg = { sheetId: id, usersTab, calendarTab: calTab, adminPassword: newPw || config.adminPassword };
      storageSet("app:config", JSON.stringify(cfg));
      onSaved(cfg);
      setOk("✓ Đã lưu.");
    } catch (e) { setErr(e.message); }
    setLoading(false);
  };

  if (!authed) return (
    <div style={{ background: "#fff", borderRadius: 12, padding: 20, marginTop: 10, border: "1px solid #E5E7EB" }}>
      <div style={{ fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 10 }}>Xác thực Admin</div>
      <div style={{ display: "flex", gap: 8 }}>
        <Input type="password" value={adminPw} onChange={e => setAdminPw(e.target.value)} placeholder="Mật khẩu admin" onKeyDown={e => e.key === "Enter" && tryAuth()} style={{ marginBottom: 0 }} />
        <BtnPrimary onClick={tryAuth}>Xác nhận</BtnPrimary>
      </div>
      {err && <ErrBox style={{ marginTop: 8 }}>{err}</ErrBox>}
      <div style={{ fontSize: 11, color: "#9CA3AF", marginTop: 8 }}>Mặc định: admin123</div>
    </div>
  );

  return (
    <div style={{ background: "#fff", borderRadius: 12, padding: 20, marginTop: 10, border: "1px solid #E5E7EB" }}>
      <div style={{ fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 14 }}>⚙ Cấu hình Sheet</div>
      <Label>Sheet ID / URL</Label>
      <Input value={sheetId} onChange={e => setSheetId(e.target.value)} />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <div><Label>Tab users</Label><Input value={usersTab} onChange={e => setUsersTab(e.target.value)} /></div>
        <div><Label>Tab calendar</Label><Input value={calTab} onChange={e => setCalTab(e.target.value)} /></div>
      </div>
      <Label>Đổi mật khẩu admin (bỏ trống = giữ nguyên)</Label>
      <Input type="password" value={newPw} onChange={e => setNewPw(e.target.value)} placeholder="Mật khẩu mới..." />
      {err && <ErrBox>{err}</ErrBox>}
      {ok && <OkBox>{ok}</OkBox>}
      <BtnPrimary onClick={save} disabled={loading} style={{ width: "100%" }}>{loading ? "Đang lưu..." : "Lưu cấu hình"}</BtnPrimary>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
//  CALENDAR APP
// ═══════════════════════════════════════════════════════════
function CalendarApp({ user, config, onLogout, onConfigSaved }) {
  const today = new Date();
  const [curDate, setCurDate] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [view, setView] = useState("month");
  const [selDay, setSelDay] = useState(today);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchErr, setFetchErr] = useState("");
  const [lastSync, setLastSync] = useState(null);
  const [selEvt, setSelEvt] = useState(null);
  const [tip, setTip] = useState({ show: false, x: 0, y: 0, evt: null });
  const [filterCat, setFilterCat] = useState("all");
  const [searchText, setSearchText] = useState("");
  const [hovCell, setHovCell] = useState(null);
  const [hovEvt, setHovEvt] = useState(null);
  const [showAdminPanel, setShowAdminPanel] = useState(false);

  const isAdmin = user?.role === "admin";

  const fetchCalendar = useCallback(async () => {
    setLoading(true); setFetchErr("");
    try {
      const text = await fetchSheetTab(config.sheetId, config.calendarTab);
      const rows = parseCSV(text);
      setEvents(rows.map((r, i) => ({
        id: i + 1,
        date: r.date || "",
        startTime: r.starttime || "09:00",
        endTime: r.endtime || "10:00",
        title: r.title || "Sự kiện",
        description: r.description || "",
        category: r.category || "meeting",
        assignee: r.assignee || "All Team",
      })).filter(e => e.date));
      setLastSync(new Date());
    } catch (e) { setFetchErr(e.message); }
    setLoading(false);
  }, [config]);

  useEffect(() => { fetchCalendar(); }, [fetchCalendar]);

  const yr = curDate.getFullYear(), mo = curDate.getMonth();

  const canSee = (evt) => {
    if (isAdmin) return true;
    const parts = (evt.assignee || "").split(",").map(s => s.trim().toLowerCase());
    return parts.includes("all team") || parts.includes(user.name.toLowerCase());
  };

  // Dynamic categories from actual sheet data
  const dynamicCats = [...new Set(events.map(e => e.category).filter(Boolean))].sort();
  const getCatStyle = (key) => {
    if (CAT[key]) return CAT[key];
    // fallback palette for custom categories
    const COLORS = ["#0369A1", "#7C3AED", "#BE185D", "#B45309", "#065F46", "#9F1239", "#1D4ED8"];
    const idx = key.split("").reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length;
    const col = COLORS[idx];
    return { label: key, color: col, bg: col + "15", dot: col };
  };

  const grid = () => {
    const fd = new Date(yr, mo, 1).getDay();
    const dim = new Date(yr, mo + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < fd; i++) cells.push({ d: new Date(yr, mo, i - fd + 1), cur: false });
    for (let i = 1; i <= dim; i++) cells.push({ d: new Date(yr, mo, i), cur: true });
    while (cells.length < 42) cells.push({ d: new Date(yr, mo + 1, cells.length - fd - dim + 1), cur: false });
    return cells;
  };

  const evtsFor = (date) => events
    .filter(e => e.date === toKey(date))
    .filter(canSee)
    .filter(e => filterCat === "all" || e.category === filterCat)
    .filter(e => !searchText.trim() || e.title.toLowerCase().includes(searchText.toLowerCase()) || e.description.toLowerCase().includes(searchText.toLowerCase()) || e.category.toLowerCase().includes(searchText.toLowerCase()))
    .sort((a, b) => (a.startTime || "").localeCompare(b.startTime || ""));

  const isToday = d => d.toDateString() === today.toDateString();
  const isSel = d => selDay && d.toDateString() === selDay.toDateString();
  const dayFull = selDay || today;
  const dayEvts = evtsFor(dayFull);
  const monthCount = events
    .filter(e => { const d = new Date(e.date); return d.getFullYear() === yr && d.getMonth() === mo; })
    .filter(canSee).length;

  const cells = grid();

  return (
    <div style={{ fontFamily: "'Inter',-apple-system,sans-serif", background: "#F8F9FB", height: "100vh", display: "flex", flexDirection: "column", color: "#111827", fontSize: 14 }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap'); *{box-sizing:border-box;margin:0;padding:0} ::-webkit-scrollbar{width:4px;height:4px} ::-webkit-scrollbar-thumb{background:#E5E7EB;border-radius:2px} button{cursor:pointer}`}</style>

      {/* TOPBAR */}
      <div style={{ background: "#fff", borderBottom: "1px solid #E5E7EB", padding: "0 20px", height: 54, display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 30, height: 30, background: "#2563EB", borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14 }}>📅</div>
          <span style={{ fontSize: 15, fontWeight: 700, color: "#111827", letterSpacing: "-.3px" }}>Lịch Nội Bộ</span>
          <div style={{ width: 1, height: 18, background: "#E5E7EB" }} />
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <button onClick={() => setCurDate(new Date(yr, mo - 1, 1))} style={btnIcon}>‹</button>
            <span style={{ fontSize: 15, fontWeight: 600, color: "#111827", minWidth: 130, textAlign: "center" }}>{MONTHS[mo]} {yr}</span>
            <button onClick={() => setCurDate(new Date(yr, mo + 1, 1))} style={btnIcon}>›</button>
          </div>
          <button onClick={() => { setCurDate(new Date()); setSelDay(new Date()); }} style={btnOutline}>Hôm nay</button>
          <span style={{ fontSize: 11, fontWeight: 600, color: "#6B7280", background: "#F3F4F6", padding: "3px 9px", borderRadius: 20 }}>{monthCount} sự kiện</span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {lastSync && !loading && (
            <div style={{ fontSize: 11, color: "#9CA3AF", display: "flex", alignItems: "center", gap: 5 }}>
              <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#22C55E", display: "inline-block" }} />
              {lastSync.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}
            </div>
          )}
          {loading && <span style={{ fontSize: 11, color: "#9CA3AF" }}>⏳ Đang tải...</span>}
          {fetchErr && <span style={{ fontSize: 11, color: "#EF4444", maxWidth: 200, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={fetchErr}>⚠ {fetchErr}</span>}
          <button onClick={fetchCalendar} disabled={loading} style={{ ...btnOutline, display: "flex", alignItems: "center", gap: 5 }}>↻ Làm mới</button>
          <div style={{ display: "flex", background: "#F3F4F6", borderRadius: 8, padding: 3, gap: 2 }}>
            {[["month", "Tháng"], ["day", "Ngày"]].map(([v, l]) => (
              <button key={v} onClick={() => setView(v)} style={{ background: view === v ? "#fff" : "none", border: "none", color: view === v ? "#111827" : "#9CA3AF", padding: "5px 14px", borderRadius: 6, fontSize: 13, fontWeight: 500, boxShadow: view === v ? "0 1px 3px rgba(0,0,0,.09)" : "none" }}>{l}</button>
            ))}
          </div>
          {/* User badge */}
          <div style={{ display: "flex", alignItems: "center", gap: 8, background: "#F3F4F6", borderRadius: 8, padding: "5px 10px 5px 8px" }}>
            <div style={{ width: 24, height: 24, borderRadius: "50%", background: isAdmin ? "#1E40AF" : "#2563EB", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, color: "#fff", fontWeight: 700, flexShrink: 0 }}>
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, color: "#111827", lineHeight: 1.2 }}>{user.name}</div>
              <div style={{ fontSize: 10, color: "#6B7280" }}>{isAdmin ? "Admin" : "Thành viên"}</div>
            </div>
            {isAdmin && (
              <button onClick={() => setShowAdminPanel(v => !v)}
                style={{ background: showAdminPanel ? "#DBEAFE" : "none", border: `1px solid ${showAdminPanel ? "#93C5FD" : "#E5E7EB"}`, color: showAdminPanel ? "#2563EB" : "#9CA3AF", width: 24, height: 24, borderRadius: 6, fontSize: 11, display: "flex", alignItems: "center", justifyContent: "center" }}
                title="Cài đặt Admin">⚙</button>
            )}
            <button onClick={onLogout}
              style={{ background: "none", border: "1px solid #E5E7EB", color: "#9CA3AF", width: 24, height: 24, borderRadius: 6, fontSize: 11, display: "flex", alignItems: "center", justifyContent: "center" }}
              title="Đăng xuất">⏏</button>
          </div>
        </div>
      </div>

      {/* ADMIN PANEL */}
      {showAdminPanel && isAdmin && (
        <div style={{ background: "#F8FAFF", borderBottom: "1px solid #DBEAFE", padding: "12px 20px", flexShrink: 0 }}>
          <AdminReconfigure config={config} onSaved={cfg => { onConfigSaved(cfg); setShowAdminPanel(false); fetchCalendar(); }} />
        </div>
      )}

      {/* FILTER BAR */}
      <div style={{ background: "#fff", borderBottom: "1px solid #E5E7EB", padding: "0 14px", height: 44, display: "flex", alignItems: "center", gap: 6, flexShrink: 0, overflowX: "auto" }}>
        {/* Search box */}
        <div style={{ position: "relative", flexShrink: 0 }}>
          <span style={{ position: "absolute", left: 9, top: "50%", transform: "translateY(-50%)", fontSize: 13, color: "#9CA3AF", pointerEvents: "none" }}>🔍</span>
          <input
            value={searchText}
            onChange={e => setSearchText(e.target.value)}
            placeholder="Tìm sự kiện..."
            style={{ border: "1px solid #E5E7EB", background: "#F9FAFB", color: "#111827", padding: "5px 10px 5px 28px", borderRadius: 8, fontSize: 12, outline: "none", width: 160, fontFamily: "inherit" }}
          />
          {searchText && <button onClick={() => setSearchText("")} style={{ position: "absolute", right: 6, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", color: "#9CA3AF", fontSize: 14, lineHeight: 1, cursor: "pointer" }}>×</button>}
        </div>

        <div style={{ width: 1, height: 20, background: "#E5E7EB", flexShrink: 0 }} />

        {/* All button */}
        <button onClick={() => setFilterCat("all")}
          style={{ background: filterCat === "all" ? "#EFF6FF" : "none", border: `1px solid ${filterCat === "all" ? "#2563EB" : "#E5E7EB"}`, color: filterCat === "all" ? "#2563EB" : "#6B7280", padding: "3px 11px", borderRadius: 20, fontSize: 12, fontWeight: 500, whiteSpace: "nowrap", flexShrink: 0 }}>
          Tất cả
        </button>

        {/* Dynamic category chips from sheet data */}
        {dynamicCats.map(k => {
          const c = getCatStyle(k), on = filterCat === k;
          return (
            <button key={k} onClick={() => setFilterCat(on ? "all" : k)}
              style={{ background: on ? c.bg : "none", border: `1px solid ${on ? c.color : "#E5E7EB"}`, color: on ? c.color : "#6B7280", padding: "3px 11px", borderRadius: 20, fontSize: 12, fontWeight: 500, display: "flex", alignItems: "center", gap: 5, whiteSpace: "nowrap", flexShrink: 0 }}>
              <span style={{ width: 6, height: 6, borderRadius: "50%", background: c.dot, display: "inline-block" }} />
              {c.label}
            </button>
          );
        })}

        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 5, background: isAdmin ? "#FEF3C7" : "#EFF6FF", padding: "3px 10px", borderRadius: 20, flexShrink: 0 }}>
          <span style={{ fontSize: 11 }}>{isAdmin ? "🔑" : "👁"}</span>
          <span style={{ fontSize: 11, fontWeight: 600, color: isAdmin ? "#B45309" : "#2563EB" }}>{isAdmin ? "Admin · xem tất cả" : `Đang xem: ${user.name}`}</span>
        </div>
      </div>

      {/* BODY */}
      <div style={{ display: "flex", flex: 1, overflow: "hidden" }}>
        {view === "month" ? (
          <>
            {/* MONTH GRID */}
            <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", background: "#fff" }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", borderBottom: "1px solid #F3F4F6" }}>
                {DAYS.map((d, i) => (
                  <div key={d} style={{ textAlign: "center", padding: "9px 0 7px", fontSize: 11, fontWeight: 700, letterSpacing: ".7px", textTransform: "uppercase", color: (i === 0 || i === 6) ? "#FCA5A5" : "#9CA3AF" }}>{d}</div>
                ))}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", flex: 1, overflowY: "auto" }}>
                {cells.map(({ d, cur }, i) => {
                  const evts = evtsFor(d), shown = evts.slice(0, 3), extra = evts.length - 3;
                  const hov = hovCell === i;
                  return (
                    <div key={i}
                      style={{ borderRight: "1px solid #F3F4F6", borderBottom: "1px solid #F3F4F6", padding: "7px 5px 5px", cursor: cur ? "pointer" : "default", background: isToday(d) ? "#FAFBFF" : isSel(d) ? "#EFF6FF" : hov ? "#F9FAFB" : "#fff", opacity: cur ? 1 : .35, minHeight: 105, transition: "background .1s", pointerEvents: cur ? "auto" : "none" }}
                      onMouseEnter={() => setHovCell(i)} onMouseLeave={() => setHovCell(null)}
                      onClick={() => setSelDay(d)}>
                      <div style={{ fontSize: 13, fontWeight: isToday(d) || isSel(d) ? 600 : 500, color: isToday(d) ? "#fff" : isSel(d) ? "#2563EB" : cur ? "#374151" : "#9CA3AF", width: 26, height: 26, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: "50%", background: isToday(d) ? "#2563EB" : isSel(d) ? "#EFF6FF" : "none", marginBottom: 4 }}>
                        {d.getDate()}
                      </div>
                      {shown.map(evt => {
                        const c = getCatStyle(evt.category), eh = hovEvt === evt.id;
                        return (
                          <button key={evt.id}
                            style={{ padding: "2px 6px 2px 5px", borderRadius: 4, fontSize: 11, fontWeight: 500, marginBottom: 2, display: "flex", alignItems: "center", gap: 4, overflow: "hidden", border: "none", width: "100%", textAlign: "left", background: c.bg, color: c.color, filter: eh ? "brightness(.9)" : "none", transform: eh ? "translateX(1px)" : "none", transition: "all .1s" }}
                            onMouseEnter={e => { setHovEvt(evt.id); const r = e.currentTarget.getBoundingClientRect(); setTip({ show: true, x: r.right + 8, y: r.top, evt }); }}
                            onMouseLeave={() => { setHovEvt(null); setTip({ show: false }); }}
                            onClick={e => { e.stopPropagation(); setSelEvt(evt); }}>
                            <span style={{ width: 5, height: 5, borderRadius: "50%", background: c.dot, flexShrink: 0 }} />
                            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }}>{evt.title}</span>
                          </button>
                        );
                      })}
                      {extra > 0 && <div onClick={e => { e.stopPropagation(); setSelDay(d); setView("day"); }} style={{ fontSize: 11, color: "#9CA3AF", padding: "1px 4px", cursor: "pointer", fontWeight: 500 }}>+{extra} nữa</div>}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* SIDEBAR */}
            <div style={{ width: 272, borderLeft: "1px solid #E5E7EB", background: "#FAFBFD", display: "flex", flexDirection: "column", overflow: "hidden", flexShrink: 0 }}>
              <div style={{ padding: "16px 16px 12px", borderBottom: "1px solid #F3F4F6" }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: "#9CA3AF", letterSpacing: ".8px", textTransform: "uppercase", marginBottom: 2 }}>{DAYS_FULL[dayFull.getDay()]}</div>
                <div style={{ fontSize: 19, fontWeight: 700, color: "#111827", letterSpacing: "-.4px" }}>{dayFull.getDate()} {MONTHS[dayFull.getMonth()]}</div>
                <div style={{ fontSize: 11, color: "#9CA3AF", marginTop: 2 }}>{dayEvts.length} sự kiện</div>
              </div>
              <div style={{ flex: 1, overflowY: "auto", padding: "10px 12px" }}>
                {loading ? (
                  <div style={{ textAlign: "center", padding: "32px 0", color: "#9CA3AF", fontSize: 13 }}>⏳ Đang tải...</div>
                ) : dayEvts.length === 0 ? (
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: 130, color: "#D1D5DB", fontSize: 13, gap: 8 }}>
                    <span style={{ fontSize: 26 }}>📭</span><span>Không có sự kiện</span>
                  </div>
                ) : dayEvts.map(evt => {
                  const c = getCatStyle(evt.category), hov = hovEvt === `sb${evt.id}`;
                  return (
                    <div key={evt.id}
                      style={{ background: "#fff", border: `1px solid ${hov ? "#D1D5DB" : "#F3F4F6"}`, borderRadius: 10, padding: "10px 12px 10px 14px", marginBottom: 6, cursor: "pointer", boxShadow: hov ? "0 2px 8px rgba(0,0,0,.05)" : "none", transform: hov ? "translateX(1px)" : "none", transition: "all .12s", position: "relative", overflow: "hidden" }}
                      onMouseEnter={() => setHovEvt(`sb${evt.id}`)} onMouseLeave={() => setHovEvt(null)}
                      onClick={() => setSelEvt(evt)}>
                      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 3, background: c.color, borderRadius: "3px 0 0 3px" }} />
                      <div style={{ fontSize: 11, color: "#9CA3AF", marginBottom: 4, fontWeight: 500 }}>{evt.startTime === "00:00" ? "Cả ngày" : `${evt.startTime} – ${evt.endTime}`}</div>
                      <div style={{ fontSize: 13.5, fontWeight: 600, color: "#111827", marginBottom: 5, lineHeight: 1.35 }}>{evt.title}</div>
                      <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
                        <span style={{ fontSize: 10, fontWeight: 600, padding: "2px 7px", borderRadius: 20, background: c.bg, color: c.color }}>{c.label}</span>
                        <span style={{ fontSize: 11, color: "#9CA3AF" }}>{evt.assignee?.split(",").map(s => s.trim()).slice(0, 2).join(", ")}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        ) : (
          // DAY VIEW
          <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", background: "#fff" }}>
            <div style={{ padding: "18px 24px 14px", borderBottom: "1px solid #E5E7EB", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div>
                <div style={{ fontSize: 20, fontWeight: 700, color: "#111827", letterSpacing: "-.4px" }}>{DAYS_FULL[dayFull.getDay()]}, {dayFull.getDate()} {MONTHS[dayFull.getMonth()]} {dayFull.getFullYear()}</div>
                <div style={{ fontSize: 13, color: "#9CA3AF", marginTop: 2 }}>{evtsFor(dayFull).length} sự kiện</div>
              </div>
              <div style={{ display: "flex", gap: 4 }}>
                <button onClick={() => { const d = new Date(dayFull); d.setDate(d.getDate() - 1); setSelDay(d); }} style={btnOutline}>‹ Trước</button>
                <button onClick={() => { const d = new Date(dayFull); d.setDate(d.getDate() + 1); setSelDay(d); }} style={btnOutline}>Sau ›</button>
              </div>
            </div>
            <div style={{ flex: 1, overflowY: "auto", padding: "14px 24px" }}>
              {evtsFor(dayFull).length === 0 ? (
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: 180, color: "#D1D5DB", fontSize: 13, gap: 10 }}>
                  <span style={{ fontSize: 30 }}>📭</span><span>Không có sự kiện nào</span>
                </div>
              ) : evtsFor(dayFull).map(evt => {
                const c = getCatStyle(evt.category), hov = hovEvt === `dv${evt.id}`;
                return (
                  <div key={evt.id} style={{ display: "flex", gap: 14, marginBottom: 10, cursor: "pointer" }}
                    onMouseEnter={() => setHovEvt(`dv${evt.id}`)} onMouseLeave={() => setHovEvt(null)}
                    onClick={() => setSelEvt(evt)}>
                    <div style={{ width: 70, fontSize: 12, color: "#9CA3AF", paddingTop: 12, textAlign: "right", flexShrink: 0, fontWeight: 500 }}>{evt.startTime === "00:00" ? "Cả ngày" : evt.startTime}</div>
                    <div style={{ flex: 1, borderRadius: 10, padding: "11px 14px", borderLeft: `3px solid ${c.color}`, background: c.bg, transition: "all .15s", boxShadow: hov ? "0 2px 10px rgba(0,0,0,.07)" : "none", transform: hov ? "translateX(2px)" : "none" }}>
                      <div style={{ fontSize: 15, fontWeight: 600, color: "#111827", marginBottom: 3 }}>{evt.title}</div>
                      {evt.startTime !== "00:00" && <div style={{ fontSize: 12, fontWeight: 500, color: c.color, marginBottom: 5 }}>{evt.startTime} – {evt.endTime}</div>}
                      {evt.description && <div style={{ fontSize: 13, color: "#4B5563", lineHeight: 1.5, marginBottom: 8 }}>{evt.description}</div>}
                      <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                        <span style={{ fontSize: 10, fontWeight: 600, padding: "2px 7px", borderRadius: 20, background: "rgba(255,255,255,.8)", color: c.color }}>{c.label}</span>
                        {evt.assignee?.split(",").map((a, i) => { const n = a.trim(), ia = n.toLowerCase() === "all team"; return <span key={i} style={{ fontSize: 11, color: ia ? "#16A34A" : "#6B7280" }}>{ia ? "👥" : "👤"} {n}</span>; })}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* TOOLTIP */}
      {tip.show && tip.evt && (
        <div style={{ position: "fixed", background: "#1F2937", borderRadius: 10, padding: "10px 13px", width: 210, boxShadow: "0 8px 24px rgba(0,0,0,.18)", zIndex: 100, pointerEvents: "none", top: Math.min(tip.y, window.innerHeight - 140), left: Math.min(tip.x, window.innerWidth - 225) }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: "#F9FAFB", marginBottom: 3 }}>{tip.evt.title}</div>
          <div style={{ fontSize: 11, color: "#6B7280", marginBottom: tip.evt.description ? 5 : 0 }}>{tip.evt.startTime === "00:00" ? "Cả ngày" : `${tip.evt.startTime} – ${tip.evt.endTime}`}</div>
          {tip.evt.description && <div style={{ fontSize: 11, color: "#9CA3AF", lineHeight: 1.4 }}>{tip.evt.description.slice(0, 80)}{tip.evt.description.length > 80 ? "…" : ""}</div>}
        </div>
      )}

      {/* EVENT MODAL */}
      {selEvt && (() => {
        const c = getCatStyle(selEvt.category);
        return (
          <div style={{ position: "fixed", inset: 0, background: "rgba(17,24,39,.35)", backdropFilter: "blur(5px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 200 }} onClick={() => setSelEvt(null)}>
            <div style={{ background: "#fff", borderRadius: 16, width: 460, overflow: "hidden", boxShadow: "0 20px 50px rgba(0,0,0,.16)", border: "1px solid #E5E7EB", position: "relative" }} onClick={e => e.stopPropagation()}>
              <button onClick={() => setSelEvt(null)} style={{ position: "absolute", top: 14, right: 14, background: "#F3F4F6", border: "none", color: "#6B7280", width: 28, height: 28, borderRadius: 7, fontSize: 14, display: "flex", alignItems: "center", justifyContent: "center" }}>✕</button>
              <div style={{ padding: "20px 22px 16px", borderTop: `4px solid ${c.color}` }}>
                <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: ".8px", textTransform: "uppercase", color: c.color, marginBottom: 10, display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ width: 7, height: 7, borderRadius: "50%", background: c.color, display: "inline-block" }} />{c.label}
                </div>
                <div style={{ fontSize: 20, fontWeight: 700, color: "#111827", letterSpacing: "-.3px", marginBottom: 10, lineHeight: 1.3 }}>{selEvt.title}</div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "#6B7280", flexWrap: "wrap" }}>
                  <span>📅 {selEvt.date}</span>
                  {selEvt.startTime !== "00:00" && <><span>·</span><span>🕐 {selEvt.startTime} – {selEvt.endTime}</span></>}
                  {selEvt.startTime === "00:00" && <><span>·</span><span>Cả ngày</span></>}
                </div>
              </div>
              <div style={{ padding: "14px 22px 22px", borderTop: "1px solid #F3F4F6" }}>
                {selEvt.description && (
                  <div style={{ display: "flex", gap: 11, marginBottom: 16 }}>
                    <div style={{ color: "#9CA3AF", fontSize: 14, marginTop: 1 }}>📝</div>
                    <div>
                      <div style={{ fontSize: 10, fontWeight: 700, color: "#9CA3AF", letterSpacing: ".5px", textTransform: "uppercase", marginBottom: 4 }}>Mô tả</div>
                      <div style={{ fontSize: 14, color: "#111827", lineHeight: 1.55 }}>{selEvt.description}</div>
                    </div>
                  </div>
                )}
                <div style={{ display: "flex", gap: 11 }}>
                  <div style={{ color: "#9CA3AF", fontSize: 14, marginTop: 1 }}>👥</div>
                  <div>
                    <div style={{ fontSize: 10, fontWeight: 700, color: "#9CA3AF", letterSpacing: ".5px", textTransform: "uppercase", marginBottom: 6 }}>Người tham gia</div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                      {(selEvt.assignee || "").split(",").map((a, i) => { const n = a.trim(), ia = n.toLowerCase() === "all team"; return <span key={i} style={{ fontSize: 12, fontWeight: 600, padding: "3px 10px", borderRadius: 20, background: ia ? "#F0FDF4" : "#EFF6FF", color: ia ? "#16A34A" : "#2563EB", display: "flex", alignItems: "center", gap: 4 }}>{ia ? "👥" : "👤"} {n}</span>; })}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
//  SHARED MICRO-COMPONENTS
// ═══════════════════════════════════════════════════════════
const btnIcon = { background: "none", border: "1px solid #E5E7EB", color: "#374151", width: 30, height: 30, borderRadius: 7, fontSize: 14, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" };
const btnOutline = { background: "none", border: "1px solid #E5E7EB", color: "#374151", padding: "5px 13px", borderRadius: 7, fontSize: 13, fontWeight: 500, cursor: "pointer" };

const Label = ({ children }) => <div style={{ fontSize: 12, fontWeight: 600, color: "#374151", marginBottom: 5 }}>{children}</div>;
const Input = ({ style, ...p }) => <input style={{ width: "100%", border: "1px solid #E5E7EB", background: "#F9FAFB", color: "#111827", padding: "8px 12px", borderRadius: 8, fontSize: 13, outline: "none", marginBottom: 12, ...style }} {...p} />;
const BtnPrimary = ({ children, style, ...p }) => <button style={{ background: "#2563EB", border: "none", color: "#fff", padding: "8px 18px", borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: "pointer", opacity: p.disabled ? .5 : 1, ...style }} {...p}>{children}</button>;
const BtnSecondary = ({ children, style, ...p }) => <button style={{ background: "none", border: "1px solid #E5E7EB", color: "#374151", padding: "8px 14px", borderRadius: 8, fontSize: 13, fontWeight: 500, cursor: "pointer", ...style }} {...p}>{children}</button>;
const ErrBox = ({ children }) => <div style={{ background: "#FEF2F2", border: "1px solid #FECACA", borderRadius: 8, padding: "8px 12px", fontSize: 12, color: "#DC2626", marginBottom: 10 }}>⚠ {children}</div>;
const OkBox = ({ children }) => <div style={{ background: "#F0FDF4", border: "1px solid #BBF7D0", borderRadius: 8, padding: "8px 12px", fontSize: 12, color: "#16A34A", marginBottom: 10 }}>{children}</div>;
