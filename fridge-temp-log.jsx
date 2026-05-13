import { useState, useEffect, useRef } from "react";

const ZONES = [
  { id: "fridge", label: "ตู้เย็น", icon: "❄️", min: 1, max: 8, unit: "°C" },
  { id: "freezer", label: "ช่องแช่แข็ง", icon: "🧊", min: -25, max: -15, unit: "°C" },
  { id: "veggie", label: "ช่องผักผลไม้", icon: "🥬", min: 4, max: 10, unit: "°C" },
];

const STATUS = (temp, zone) => {
  if (temp < zone.min) return { label: "เย็นเกิน", color: "#1e40af", bg: "#dbeafe" };
  if (temp > zone.max) return { label: "อุ่นเกิน", color: "#b91c1c", bg: "#fee2e2" };
  return { label: "ปกติ", color: "#166534", bg: "#dcfce7" };
};

const formatDate = (iso) => {
  const d = new Date(iso);
  return d.toLocaleDateString("th-TH", { day: "2-digit", month: "short" }) +
    " " + d.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" });
};

const STORAGE_KEY = "fridge-temp-logs";

export default function App() {
  const [logs, setLogs] = useState([]);
  const [zone, setZone] = useState("fridge");
  const [temp, setTemp] = useState("");
  const [note, setNote] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [saved, setSaved] = useState(false);
  const [view, setView] = useState("log"); // log | chart
  const [filterZone, setFilterZone] = useState("all");
  const chartRef = useRef(null);
  const chartInstance = useRef(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await window.storage.get(STORAGE_KEY);
        if (res?.value) setLogs(JSON.parse(res.value));
      } catch {}
      setLoaded(true);
    })();
  }, []);

  useEffect(() => {
    if (!loaded) return;
    (async () => {
      try { await window.storage.set(STORAGE_KEY, JSON.stringify(logs)); } catch {}
    })();
  }, [logs, loaded]);

  const handleAdd = () => {
    const t = parseFloat(temp);
    if (isNaN(t)) return;
    const entry = {
      id: Date.now(),
      zone,
      temp: t,
      note: note.trim(),
      ts: new Date().toISOString(),
    };
    setLogs((prev) => [entry, ...prev]);
    setTemp("");
    setNote("");
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  };

  const handleDelete = (id) => setLogs((prev) => prev.filter((l) => l.id !== id));

  const filtered = filterZone === "all" ? logs : logs.filter((l) => l.zone === filterZone);

  // Chart
  useEffect(() => {
    if (view !== "chart") return;
    const timeout = setTimeout(() => {
      if (!chartRef.current || !window.Chart) return;
      if (chartInstance.current) { chartInstance.current.destroy(); chartInstance.current = null; }
      const zoneColors = { fridge: "#3b82f6", freezer: "#8b5cf6", veggie: "#22c55e" };
      const datasets = ZONES.map((z) => {
        const zLogs = logs.filter((l) => l.zone === z.id).slice(0, 20).reverse();
        return {
          label: z.label,
          data: zLogs.map((l) => ({ x: new Date(l.ts).getTime(), y: l.temp })),
          borderColor: zoneColors[z.id],
          backgroundColor: zoneColors[z.id] + "22",
          tension: 0.35,
          pointRadius: 4,
          borderWidth: 2,
          fill: false,
        };
      }).filter((d) => d.data.length > 0);

      chartInstance.current = new window.Chart(chartRef.current, {
        type: "line",
        data: { datasets },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: {
              type: "time",
              time: { unit: "hour", displayFormats: { hour: "HH:mm" } },
              ticks: { color: "#6b7280", font: { size: 11 } },
              grid: { color: "rgba(0,0,0,0.06)" },
            },
            y: {
              ticks: { color: "#6b7280", font: { size: 11 }, callback: (v) => v + "°C" },
              grid: { color: "rgba(0,0,0,0.06)" },
            },
          },
        },
      });
    }, 100);
    return () => {
      clearTimeout(timeout);
      if (chartInstance.current) { chartInstance.current.destroy(); chartInstance.current = null; }
    };
  }, [view, logs]);

  const currentZone = ZONES.find((z) => z.id === zone);
  const latestByZone = ZONES.map((z) => ({ ...z, latest: logs.find((l) => l.zone === z.id) }));

  return (
    <div style={{ fontFamily: "'Sarabun', sans-serif", maxWidth: 680, margin: "0 auto", padding: "1rem 0.75rem" }}>
      <link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;500;600&display=swap" rel="stylesheet" />
      <script src="https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.js" />
      <script src="https://cdn.jsdelivr.net/npm/chartjs-adapter-date-fns@3.0.0/dist/chartjs-adapter-date-fns.bundle.min.js" />

      {/* Header */}
      <div style={{ marginBottom: "1.25rem" }}>
        <h2 style={{ fontSize: 20, fontWeight: 600, margin: 0, color: "var(--color-text-primary)" }}>
          🌡️ บันทึกอุณหภูมิตู้เย็น
        </h2>
        <p style={{ fontSize: 13, color: "var(--color-text-secondary)", margin: "4px 0 0" }}>
          ติดตามอุณหภูมิแต่ละช่องเพื่อความปลอดภัยของอาหาร
        </p>
      </div>

      {/* Summary Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, marginBottom: "1.25rem" }}>
        {latestByZone.map((z) => {
          const st = z.latest ? STATUS(z.latest.temp, z) : null;
          return (
            <div key={z.id} style={{ background: "var(--color-background-secondary)", borderRadius: "var(--border-radius-md)", padding: "0.75rem 1rem" }}>
              <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginBottom: 4 }}>{z.icon} {z.label}</div>
              <div style={{ fontSize: 22, fontWeight: 600, color: "var(--color-text-primary)" }}>
                {z.latest ? z.latest.temp.toFixed(1) + "°C" : "—"}
              </div>
              {st && (
                <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 99, background: st.bg, color: st.color, fontWeight: 500 }}>
                  {st.label}
                </span>
              )}
              {!z.latest && <span style={{ fontSize: 11, color: "var(--color-text-tertiary)" }}>ยังไม่มีข้อมูล</span>}
            </div>
          );
        })}
      </div>

      {/* Input Form */}
      <div style={{ background: "var(--color-background-primary)", border: "0.5px solid var(--color-border-tertiary)", borderRadius: "var(--border-radius-lg)", padding: "1rem 1.25rem", marginBottom: "1.25rem" }}>
        <div style={{ fontSize: 13, fontWeight: 500, color: "var(--color-text-secondary)", marginBottom: 12 }}>
          เพิ่มบันทึกใหม่
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }}>
          <div>
            <label style={{ fontSize: 12, color: "var(--color-text-secondary)", display: "block", marginBottom: 4 }}>ช่องตู้เย็น</label>
            <select value={zone} onChange={(e) => setZone(e.target.value)} style={{ width: "100%" }}>
              {ZONES.map((z) => <option key={z.id} value={z.id}>{z.icon} {z.label}</option>)}
            </select>
          </div>
          <div>
            <label style={{ fontSize: 12, color: "var(--color-text-secondary)", display: "block", marginBottom: 4 }}>
              อุณหภูมิ (°C) — ช่วงปกติ: {currentZone.min} ถึง {currentZone.max}°C
            </label>
            <input
              type="number"
              step="0.1"
              placeholder="เช่น 4.5"
              value={temp}
              onChange={(e) => setTemp(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAdd()}
              style={{ width: "100%", boxSizing: "border-box" }}
            />
          </div>
        </div>
        <div style={{ marginBottom: 10 }}>
          <label style={{ fontSize: 12, color: "var(--color-text-secondary)", display: "block", marginBottom: 4 }}>หมายเหตุ (ถ้ามี)</label>
          <input
            type="text"
            placeholder="เช่น หลังเปิดประตู 30 นาที"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleAdd()}
            style={{ width: "100%", boxSizing: "border-box" }}
          />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <button onClick={handleAdd} disabled={temp === ""} style={{ opacity: temp === "" ? 0.5 : 1 }}>
            + บันทึกอุณหภูมิ
          </button>
          {saved && <span style={{ fontSize: 13, color: "var(--color-text-success)" }}>✓ บันทึกแล้ว</span>}
        </div>
      </div>

      {/* View Toggle */}
      <div style={{ display: "flex", gap: 8, marginBottom: "1rem" }}>
        {[{ v: "log", label: "📋 ประวัติ" }, { v: "chart", label: "📈 กราฟ" }].map(({ v, label }) => (
          <button
            key={v}
            onClick={() => setView(v)}
            style={{ fontWeight: view === v ? 500 : 400, background: view === v ? "var(--color-background-secondary)" : "transparent" }}
          >
            {label}
          </button>
        ))}
        {view === "log" && (
          <select value={filterZone} onChange={(e) => setFilterZone(e.target.value)} style={{ marginLeft: "auto", fontSize: 13 }}>
            <option value="all">ทุกช่อง</option>
            {ZONES.map((z) => <option key={z.id} value={z.id}>{z.label}</option>)}
          </select>
        )}
      </div>

      {/* Log View */}
      {view === "log" && (
        <div>
          {filtered.length === 0 ? (
            <div style={{ textAlign: "center", color: "var(--color-text-tertiary)", padding: "2rem 0", fontSize: 14 }}>
              ยังไม่มีบันทึก — เริ่มเพิ่มอุณหภูมิได้เลย
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {filtered.map((l) => {
                const z = ZONES.find((z) => z.id === l.zone);
                const st = STATUS(l.temp, z);
                return (
                  <div key={l.id} style={{ display: "flex", alignItems: "center", gap: 12, background: "var(--color-background-primary)", border: "0.5px solid var(--color-border-tertiary)", borderRadius: "var(--border-radius-md)", padding: "0.65rem 1rem" }}>
                    <div style={{ fontSize: 18 }}>{z.icon}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <span style={{ fontSize: 15, fontWeight: 500, color: "var(--color-text-primary)" }}>{l.temp.toFixed(1)}°C</span>
                        <span style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>{z.label}</span>
                        <span style={{ fontSize: 11, padding: "1px 8px", borderRadius: 99, background: st.bg, color: st.color, fontWeight: 500 }}>{st.label}</span>
                      </div>
                      <div style={{ fontSize: 12, color: "var(--color-text-tertiary)", marginTop: 2 }}>
                        {formatDate(l.ts)}{l.note ? ` · ${l.note}` : ""}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )
}

import React from 'react'
</div>
  );
}

import React from 'react'
import ReactDOM from 'react-dom/client'

if (document.getElementById('root')) {
  ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  )
}