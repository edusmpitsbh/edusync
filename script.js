/* ========================================================
   SCRIPT.JS - PORTAL EDUSYNC SMPIT SABILUL HAQ
======================================================== */
const API_URL = "https://script.google.com/macros/s/AKfycbx-0mPTIgUOcIJockj26TN3M-490tvUkw0ELEjms0vRd0NqBMCxiY_yG3sE1EaKnvTz/exec";

let loggedInOrtu = JSON.parse(localStorage.getItem("loggedInOrtu"));
let loggedInGuru = JSON.parse(localStorage.getItem("loggedInGuru"));

window.dataSiswaGlobal = [];
window.dashboardOrtuGlobal = null;
window.riwayatGuruGlobal = { akademik: [], tahfizh: [], kehadiran: [], adab: [] };
let activeRiwayatSubTab = "akademik";

document.addEventListener("DOMContentLoaded", () => {
  setupTabs();

  if (document.getElementById("formAkademik")) {
    setupFormSubmits();
  }

  // Halaman Dasbor Orang Tua
  if (document.getElementById("ortuDashboard")) {
    if (!loggedInOrtu) {
      window.location.href = "index.html";
    } else {
      document.getElementById("sapaanNamaSiswa").innerText = loggedInOrtu.Nama_Siswa;
      setupOrtuFilters();
      fetchDashboardOrtu();
      fetchPengumuman();
    }
  }

  // Halaman Dasbor Guru
  if (document.getElementById("guruDashboard")) {
    if (!loggedInGuru) {
      window.location.href = "index.html";
    } else {
      document.getElementById("sapaanNamaGuru").innerText = loggedInGuru.Nama_Guru;
      fetchInitDataGuru();
      fetchPengumuman();
      setupFilterSiswa();
      setupRiwayatGuruControls();

      const btnRiwayat = document.getElementById("btnTabRiwayat");
      if (btnRiwayat) {
        btnRiwayat.addEventListener("click", fetchRiwayatGuru);
      }
    }
  }

  // Pemicu tombol Reset Password di halaman login
  const btnReset = document.querySelector("#formResetPassword button");
  if (btnReset) {
    btnReset.addEventListener("click", window.submitResetPassword);
  }
});

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function logout() {
  localStorage.removeItem("loggedInOrtu");
  localStorage.removeItem("loggedInGuru");
  window.location.href = "index.html";
}

/* ==================== FUNGSI PENGUMUMAN ==================== */
async function fetchPengumuman() {
  try {
    const response = await fetch(API_URL, {
      method: "POST",
      body: JSON.stringify({ action: "getPengumuman" })
    });
    const res = await response.json();
    if (res.status === "success" && res.data.length > 0) {
      const board = document.getElementById("pengumumanBoard");
      const list = document.getElementById("listPengumuman");
      if (board && list) {
        list.innerHTML = "";
        res.data.forEach(item => {
          list.innerHTML += `<li style="margin-bottom: 8px;"><strong>${escapeHtml(item.Tanggal || "-")}:</strong> ${escapeHtml(item.Isi_Pengumuman || "-")}</li>`;
        });
        board.style.display = "block";
      }
    }
  } catch (err) {}
}

/* ==================== FUNGSI LOGIN & RESET PASSWORD ==================== */
let tempUserType = "";
let tempUserId = "";
let tempOldPass = "";

window.loginOrtu = async function() {
  const nisn = document.getElementById("ortuNisn").value;
  const password = document.getElementById("ortuPassword").value;
  if (!nisn || !password) { alert("NISN dan Password tidak boleh kosong!"); return; }

  const btn = document.getElementById("btnLoginOrtu");
  const originalText = btn.innerText;
  btn.innerText = "Memverifikasi..."; btn.disabled = true;

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      body: JSON.stringify({ action: "loginOrtu", nisn: nisn, password: password })
    });
    const res = await response.json();
    if (res.status === "success") {
      if (res.isDefaultPassword) {
        tempUserType = "ortu"; tempUserId = nisn; tempOldPass = password;
        document.getElementById("boxLoginMain").style.display = "none";
        document.getElementById("boxResetPassword").style.display = "block";
      } else {
        localStorage.setItem("loggedInOrtu", JSON.stringify(res.data));
        window.location.href = "ortu.html";
      }
    } else { alert(res.message); }
  } catch (err) { alert("Gagal terhubung ke server."); }
  finally { btn.innerText = originalText; btn.disabled = false; }
};

window.loginGuru = async function() {
  const niy = document.getElementById("guruNiy").value;
  const password = document.getElementById("guruPassword").value;
  if (!niy || !password) { alert("NIY dan Password tidak boleh kosong!"); return; }

  const btn = document.getElementById("btnLoginGuru");
  const originalText = btn.innerText;
  btn.innerText = "Memverifikasi..."; btn.disabled = true;

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      body: JSON.stringify({ action: "loginGuru", niy: niy, password: password })
    });
    const res = await response.json();
    if (res.status === "success") {
      if (res.isDefaultPassword) {
        tempUserType = "guru"; tempUserId = niy; tempOldPass = password;
        document.getElementById("boxLoginMain").style.display = "none";
        document.getElementById("boxResetPassword").style.display = "block";
      } else {
        localStorage.setItem("loggedInGuru", JSON.stringify(res.data));
        window.location.href = "guru.html";
      }
    } else { alert(res.message); }
  } catch (err) { alert("Gagal terhubung ke server."); }
  finally { btn.innerText = originalText; btn.disabled = false; }
};

window.submitResetPassword = async function() {
  const newPass = document.getElementById("newPassword").value;
  const confirmPass = document.getElementById("confirmPassword").value;

  if (!newPass || newPass.length < 6) {
    alert("Password baru minimal 6 karakter!"); return;
  }
  if (newPass !== confirmPass) {
    alert("Password baru dan konfirmasi tidak sama!"); return;
  }

  const btn = document.querySelector("#formResetPassword button");
  btn.innerText = "Menyimpan..."; btn.disabled = true;

  const payload = {
    action: tempUserType === "ortu" ? "changePasswordOrtu" : "changePasswordGuru",
    oldPassword: tempOldPass,
    newPassword: newPass
  };
  if (tempUserType === "ortu") payload.nisn = tempUserId;
  if (tempUserType === "guru") payload.niy = tempUserId;

  try {
    const response = await fetch(API_URL, { method: "POST", body: JSON.stringify(payload) });
    const res = await response.json();
    if (res.status === "success") {
      alert("Alhamdulillah, password berhasil diperbarui! Silakan login kembali dengan password baru Anda.");
      window.location.reload();
    } else {
      alert(res.message);
    }
  } catch (err) {
    alert("Terjadi kesalahan saat menyimpan password.");
  } finally {
    btn.innerText = "Simpan & Lanjutkan ke Dasbor"; btn.disabled = false;
  }
};

/* ==================== FUNGSI DASBOR WALI MURID ==================== */
async function fetchDashboardOrtu() {
  const loading = document.getElementById("loadingOrtu");
  if (loading) loading.style.display = "block";
  try {
    const response = await fetch(API_URL, {
      method: "POST",
      body: JSON.stringify({ action: "getDashboardOrtu", nisn: loggedInOrtu.NISN })
    });
    const res = await response.json();
    if (loading) loading.style.display = "none";
    if (res.status === "success") {
      window.dashboardOrtuGlobal = res;
      renderDashboardOrtu(res);
    } else {
      alert("Gagal memuat data: " + res.message);
    }
  } catch (err) {
    if (loading) loading.style.display = "none";
  }
}

function setupOrtuFilters() {
  const fMapel = document.getElementById("filterOrtuMapel");
  const fJenis = document.getElementById("filterOrtuJenis");
  const fGroup = document.getElementById("groupOrtuAkademik");
  const fAdab = document.getElementById("filterOrtuAdab");

  [fMapel, fJenis, fGroup].forEach(el => {
    if (el) el.addEventListener("change", renderOrtuAkademikTable);
  });
  if (fAdab) fAdab.addEventListener("change", renderOrtuAdabTable);
}

function renderDashboardOrtu(data) {
  // 1. Profil
  document.getElementById("profilNama").innerText = data.profil.Nama_Siswa || "-";
  document.getElementById("profilNisn").innerText = data.profil.NISN || "-";
  document.getElementById("profilKelas").innerText = data.profil.Kelas_Reguler || "-";
  document.getElementById("profilHalaqah").innerText = data.profil.Kelompok_Tahfizh || "-";
  if (document.getElementById("profilWaliKelas")) {
    document.getElementById("profilWaliKelas").innerText = data.profil.Wali_Kelas || "-";
  }

  // 2. Kartu Ringkasan Cepat
  const summaryBox = document.getElementById("summaryOrtu");
  if (summaryBox) {
    const nilaiNums = data.akademik.map(r => parseFloat(r.Nilai)).filter(n => !isNaN(n));
    const avg = nilaiNums.length > 0
      ? (nilaiNums.reduce((a, b) => a + b, 0) / nilaiNums.length).toFixed(1)
      : "-";
    document.getElementById("statRataNilai").innerText = avg;
    document.getElementById("statJumlahNilai").innerText = `${data.akademik.length} penilaian`;

    document.getElementById("statTotalTahfizh").innerText = data.tahfizh.length;

    let totS = 0, totI = 0, totA = 0;
    data.kehadiran.forEach(r => {
      totS += parseInt(r.Sakit || 0, 10) || 0;
      totI += parseInt(r.Izin || 0, 10) || 0;
      totA += parseInt(r.Alpa || 0, 10) || 0;
    });
    document.getElementById("statTotalAbsen").innerText = `${totS} / ${totI} / ${totA}`;

    const jmlPositif = data.adab.filter(r => String(r.Kategori || "").toLowerCase().includes("positif")).length;
    const jmlNegatif = data.adab.filter(r => String(r.Kategori || "").toLowerCase().includes("negatif")).length;
    document.getElementById("statTotalAdab").innerText = data.adab.length;
    document.getElementById("statDetailAdab").innerText = `${jmlPositif} positif, ${jmlNegatif} pembinaan`;

    summaryBox.style.display = "grid";
  }

  // 3. Isi Dropdown Filter Mapel Ortu
  const selMapel = document.getElementById("filterOrtuMapel");
  if (selMapel) {
    const mapelUnik = [...new Set(data.akademik.map(r => r.Mata_Pelajaran).filter(Boolean))].sort();
    selMapel.innerHTML = '<option value="">-- Semua Mata Pelajaran --</option>';
    mapelUnik.forEach(m => {
      selMapel.innerHTML += `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`;
    });
  }

  // 4. Render semua tabel
  renderOrtuAkademikTable();
  renderOrtuTahfizhTable(data.tahfizh);
  renderOrtuKehadiranTable(data.kehadiran);
  renderOrtuAdabTable();
}

function renderOrtuAkademikTable() {
  const tbody = document.getElementById("tbodyAkademik");
  if (!tbody || !window.dashboardOrtuGlobal) return;

  const filterMapel = document.getElementById("filterOrtuMapel")?.value || "";
  const filterJenis = document.getElementById("filterOrtuJenis")?.value || "";
  const modeTampil = document.getElementById("groupOrtuAkademik")?.value || "terbaru";

  let list = window.dashboardOrtuGlobal.akademik || [];
  if (filterMapel) list = list.filter(r => r.Mata_Pelajaran === filterMapel);
  if (filterJenis) list = list.filter(r => r.Jenis_Penilaian === filterJenis);

  if (list.length === 0) {
    tbody.innerHTML = "<tr><td colspan='6' style='text-align: center; color: var(--muted);'>Belum ada data sesuai filter.</td></tr>";
    return;
  }

  const buildRow = (row) => {
    const jenisBadge = String(row.Jenis_Penilaian || "").toLowerCase() === "sumatif"
      ? `<span class="badge badge-warning">${escapeHtml(row.Jenis_Penilaian)}</span>`
      : `<span class="badge badge-info">${escapeHtml(row.Jenis_Penilaian || "-")}</span>`;

    return `<tr>
      <td><small>${escapeHtml(row.Timestamp || "-")}</small></td>
      <td><strong>${escapeHtml(row.Mata_Pelajaran || "-")}</strong></td>
      <td>${escapeHtml(row.Materi || "-")}</td>
      <td>${jenisBadge}</td>
      <td><span class="badge badge-neutral" style="font-size: 0.85rem;">${escapeHtml(row.Nilai || "-")}</span></td>
      <td>${escapeHtml(row.Catatan_Guru || row.Nama_Guru || "-")}</td>
    </tr>`;
  };

  let html = "";
  if (modeTampil === "mapel") {
    const groups = {};
    list.forEach(r => {
      const key = r.Mata_Pelajaran || "Lainnya";
      if (!groups[key]) groups[key] = [];
      groups[key].push(r);
    });
    Object.keys(groups).sort().forEach(mapel => {
      html += `<tr class="group-header-row"><td colspan="6">📘 ${escapeHtml(mapel)} (${groups[mapel].length} penilaian)</td></tr>`;
      groups[mapel].forEach(r => { html += buildRow(r); });
    });
  } else {
    list.forEach(r => { html += buildRow(r); });
  }
  tbody.innerHTML = html;
}

function renderOrtuTahfizhTable(list) {
  const tbody = document.getElementById("tbodyTahfizh");
  if (!tbody) return;
  if (!list || list.length === 0) {
    tbody.innerHTML = "<tr><td colspan='4' style='text-align: center; color: var(--muted);'>Belum ada data.</td></tr>";
    return;
  }
  tbody.innerHTML = list.map(row => `<tr>
    <td><small>${escapeHtml(row.Timestamp || "-")}</small></td>
    <td><span class="badge badge-success">Pekan ${escapeHtml(row.Pekan_Ke || "-")}</span></td>
    <td><strong>${escapeHtml(row.Capaian || "-")}</strong></td>
    <td>${escapeHtml(row.Catatan_Guru || "-")}</td>
  </tr>`).join("");
}

function renderOrtuKehadiranTable(list) {
  const tbody = document.getElementById("tbodyKehadiran");
  if (!tbody) return;
  if (!list || list.length === 0) {
    tbody.innerHTML = "<tr><td colspan='5' style='text-align: center; color: var(--muted);'>Belum ada data.</td></tr>";
    return;
  }
  tbody.innerHTML = list.map(row => `<tr>
    <td><small>${escapeHtml(row.Timestamp || "-")}</small></td>
    <td><span class="badge badge-info">Pekan ${escapeHtml(row.Pekan_Ke || "-")}</span></td>
    <td><span class="badge badge-warning">${escapeHtml(row.Sakit || "0")}</span></td>
    <td><span class="badge badge-info">${escapeHtml(row.Izin || "0")}</span></td>
    <td><span class="badge badge-danger">${escapeHtml(row.Alpa || "0")}</span></td>
  </tr>`).join("");
}

function renderOrtuAdabTable() {
  const tbody = document.getElementById("tbodyAdab");
  if (!tbody || !window.dashboardOrtuGlobal) return;

  const filterKat = document.getElementById("filterOrtuAdab")?.value || "";
  let list = window.dashboardOrtuGlobal.adab || [];
  if (filterKat) {
    list = list.filter(r => String(r.Kategori || "").toLowerCase().includes(filterKat.toLowerCase()));
  }

  if (list.length === 0) {
    tbody.innerHTML = "<tr><td colspan='4' style='text-align: center; color: var(--muted);'>Belum ada data sesuai filter.</td></tr>";
    return;
  }

  tbody.innerHTML = list.map(row => {
    const isPositif = String(row.Kategori || "").toLowerCase().includes("positif");
    const katBadge = isPositif
      ? `<span class="badge badge-success">${escapeHtml(row.Kategori)}</span>`
      : `<span class="badge badge-danger">${escapeHtml(row.Kategori || "-")}</span>`;

    return `<tr>
      <td><small>${escapeHtml(row.Tanggal || row.Timestamp || "-")}</small></td>
      <td>${katBadge}</td>
      <td>${escapeHtml(row.Catatan_Perilaku || "-")}</td>
      <td>${escapeHtml(row.Nama_Pelapor || "-")}</td>
    </tr>`;
  }).join("");
}

/* ==================== FUNGSI DASBOR GURU & FILTER INPUT ==================== */
async function fetchInitDataGuru() {
  try {
    const response = await fetch(API_URL, {
      method: "POST",
      body: JSON.stringify({ action: "getInitDataGuru", niy: loggedInGuru.NIY })
    });
    const res = await response.json();
    if (res.status === "success") {
      window.dataSiswaGlobal = res.siswaList;
      populateGuruDropdowns(res.penugasan);
    }
  } catch (err) {
    console.error("Gagal memuat data awal guru:", err);
  }
}

function populateGuruDropdowns(penugasan) {
  const selMapel = document.getElementById("akademikMapel");
  if (selMapel) {
    selMapel.innerHTML = '<option value="">-- Pilih Mata Pelajaran --</option>';
    penugasan.mapelUmum.forEach(p => {
      selMapel.innerHTML += `<option value="${escapeHtml(p.mapel)}">${escapeHtml(p.mapel)} (Kelas ${escapeHtml(p.kelas)})</option>`;
    });
  }

  const kelasDiampu = [...new Set(penugasan.mapelUmum.map(p => p.kelas))].filter(Boolean).sort();
  const halaqahDiampu = penugasan.kelompokTahfizh || [];
  const semuaKelas = [...new Set(window.dataSiswaGlobal.map(s => s.Kelas_Reguler))].filter(Boolean).sort();

  ["akademikKelas", "kehadiranKelas"].forEach(id => {
    const sel = document.getElementById(id);
    if (sel) {
      if (kelasDiampu.length === 0) {
        sel.innerHTML = '<option value="">-- Tidak ada jam mengajar --</option>';
        sel.disabled = true;
      } else {
        sel.innerHTML = '<option value="">-- Pilih Kelas --</option>';
        kelasDiampu.forEach(k => sel.innerHTML += `<option value="${escapeHtml(k)}">${escapeHtml(k)}</option>`);
        sel.disabled = false;
      }
    }
  });

  const selAdab = document.getElementById("adabKelas");
  if (selAdab) {
    selAdab.innerHTML = '<option value="">-- Pilih Kelas --</option>';
    semuaKelas.forEach(k => selAdab.innerHTML += `<option value="${escapeHtml(k)}">${escapeHtml(k)}</option>`);
  }

  const selTahfizh = document.getElementById("tahfizhKelas");
  const btnSubmitTahfizh = document.querySelector("#formTahfizh button[type='submit']");

  if (selTahfizh) {
    if (halaqahDiampu.length === 0) {
      selTahfizh.innerHTML = '<option value="">-- Anda tidak mengampu Tahfizh --</option>';
      selTahfizh.disabled = true;
      if (btnSubmitTahfizh) btnSubmitTahfizh.disabled = true;
    } else {
      selTahfizh.innerHTML = '<option value="">-- Pilih Kelompok --</option>';
      halaqahDiampu.forEach(h => selTahfizh.innerHTML += `<option value="${escapeHtml(h)}">${escapeHtml(h)}</option>`);
      selTahfizh.disabled = false;
      if (btnSubmitTahfizh) btnSubmitTahfizh.disabled = false;
    }
  }

  ["akademikSiswa", "tahfizhSiswa", "kehadiranSiswa", "adabSiswa"].forEach(id => {
    const sel = document.getElementById(id);
    if (sel) sel.innerHTML = '<option value="">-- Pilih Kelas Terlebih Dahulu --</option>';
  });
}

function setupFilterSiswa() {
  const applyFilter = (kelasId, siswaId, isTahfizh) => {
    const selKelas = document.getElementById(kelasId);
    const selSiswa = document.getElementById(siswaId);

    if (selKelas && selSiswa) {
      selKelas.addEventListener("change", () => {
        const val = selKelas.value;
        selSiswa.innerHTML = '<option value="">-- Pilih Siswa --</option>';
        if (!val) {
          selSiswa.innerHTML = '<option value="">-- Pilih Kelas Terlebih Dahulu --</option>';
          return;
        }
        const filtered = window.dataSiswaGlobal.filter(s =>
          isTahfizh ? s.Kelompok_Tahfizh === val : s.Kelas_Reguler === val
        );
        filtered.forEach(s => {
          selSiswa.innerHTML += `<option value="${escapeHtml(s.NISN)}">${escapeHtml(s.Nama_Siswa)}</option>`;
        });
      });
    }
  };
  applyFilter("akademikKelas", "akademikSiswa", false);
  applyFilter("kehadiranKelas", "kehadiranSiswa", false);
  applyFilter("adabKelas", "adabSiswa", false);
  applyFilter("tahfizhKelas", "tahfizhSiswa", true);
}

function setupFormSubmits() {
  const formAkademik = document.getElementById("formAkademik");
  if (formAkademik) {
    formAkademik.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        action: "inputAkademik",
        nisn: document.getElementById("akademikSiswa").value,
        mapel: document.getElementById("akademikMapel").value,
        materi: document.getElementById("akademikMateri").value,
        jenisPenilaian: document.getElementById("akademikJenis").value,
        nilai: document.getElementById("akademikNilai").value,
        semester: document.getElementById("akademikSemester").value,
        catatanGuru: document.getElementById("akademikCatatan").value,
        niyGuru: loggedInGuru.NIY
      };
      await sendDataForm(payload, "formAkademik");
    });
  }

  const formTahfizh = document.getElementById("formTahfizh");
  if (formTahfizh) {
    formTahfizh.addEventListener("submit", async (e) => {
      e.preventDefault();
      const selSiswa = document.getElementById("tahfizhSiswa");
      const payload = {
        action: "inputTahfizh",
        nisn: selSiswa.value,
        namaSiswa: selSiswa.options[selSiswa.selectedIndex].text,
        pekanKe: document.getElementById("tahfizhPekan").value,
        capaian: document.getElementById("tahfizhCapaian").value,
        catatanGuru: document.getElementById("tahfizhCatatan").value
      };
      await sendDataForm(payload, "formTahfizh");
    });
  }

  const formKehadiran = document.getElementById("formKehadiran");
  if (formKehadiran) {
    formKehadiran.addEventListener("submit", async (e) => {
      e.preventDefault();
      const selSiswa = document.getElementById("kehadiranSiswa");
      const payload = {
        action: "inputKehadiran",
        nisn: selSiswa.value,
        namaSiswa: selSiswa.options[selSiswa.selectedIndex].text,
        pekanKe: document.getElementById("kehadiranPekan").value,
        sakit: document.getElementById("kehadiranSakit").value,
        izin: document.getElementById("kehadiranIzin").value,
        alpa: document.getElementById("kehadiranAlpa").value
      };
      await sendDataForm(payload, "formKehadiran");
    });
  }

  const formAdab = document.getElementById("formAdab");
  if (formAdab) {
    formAdab.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        action: "inputAdab",
        tanggal: document.getElementById("adabTanggal").value,
        nisn: document.getElementById("adabSiswa").value,
        kategori: document.getElementById("adabKategori").value,
        catatanPerilaku: document.getElementById("adabCatatan").value,
        niyPelapor: loggedInGuru.NIY
      };
      await sendDataForm(payload, "formAdab");
    });
  }
}

async function sendDataForm(payload, formId) {
  const btn = document.querySelector(`#${formId} button[type="submit"]`);
  const originalText = btn.innerText;
  btn.innerText = "Menyimpan Data..."; btn.disabled = true;
  try {
    const response = await fetch(API_URL, {
      method: "POST",
      body: JSON.stringify(payload)
    });
    const res = await response.json();
    alert(res.message);
    if (res.status === "success") {
      document.getElementById(formId).reset();
      const selects = document.querySelectorAll(`#${formId} select`);
      selects.forEach(sel => {
        if (sel.id.includes("Siswa")) sel.innerHTML = '<option value="">-- Pilih Kelas Terlebih Dahulu --</option>';
      });
    }
  } catch (err) { alert("Terjadi kesalahan jaringan."); }
  finally { btn.innerText = originalText; btn.disabled = false; }
}

/* ==================== RIWAYAT GURU TERORGANISIR & HAPUS MANDIRI ==================== */
function setupRiwayatGuruControls() {
  const subBtns = document.querySelectorAll("#riwayatSubTabs .sub-tab-btn");
  subBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      subBtns.forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      activeRiwayatSubTab = btn.getAttribute("data-subtab");
      populateRiwayatKelasFilter();
      renderRiwayatGuruTable();
    });
  });

  const selKelas = document.getElementById("filterRiwayatKelas");
  if (selKelas) selKelas.addEventListener("change", renderRiwayatGuruTable);

  const searchBox = document.getElementById("searchRiwayatGuru");
  if (searchBox) searchBox.addEventListener("input", renderRiwayatGuruTable);
}

async function fetchRiwayatGuru() {
  const container = document.getElementById("riwayatTableContainer");
  if (container) {
    container.innerHTML = "<p style='text-align:center; padding: 20px; color: var(--muted);'>Memuat data riwayat...</p>";
  }

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      body: JSON.stringify({ action: "getRiwayatGuru", niy: loggedInGuru.NIY })
    });
    const res = await response.json();
    if (res.status === "success") {
      // Beri indeks unik agar aman saat difilter lalu dihapus
      window.riwayatGuruGlobal = {
        akademik: (res.riwayat.akademik || []).map((item, idx) => ({ ...item, _idx: idx })),
        tahfizh: (res.riwayat.tahfizh || []).map((item, idx) => ({ ...item, _idx: idx })),
        kehadiran: (res.riwayat.kehadiran || []).map((item, idx) => ({ ...item, _idx: idx })),
        adab: (res.riwayat.adab || []).map((item, idx) => ({ ...item, _idx: idx }))
      };

      // Update angka counter pada sub-tab
      document.getElementById("countRiwayatAkademik").innerText = window.riwayatGuruGlobal.akademik.length;
      document.getElementById("countRiwayatTahfizh").innerText = window.riwayatGuruGlobal.tahfizh.length;
      document.getElementById("countRiwayatKehadiran").innerText = window.riwayatGuruGlobal.kehadiran.length;
      document.getElementById("countRiwayatAdab").innerText = window.riwayatGuruGlobal.adab.length;

      populateRiwayatKelasFilter();
      renderRiwayatGuruTable();
    } else if (container) {
      container.innerHTML = `<p style='text-align:center; color: var(--danger); padding: 20px;'>${escapeHtml(res.message)}</p>`;
    }
  } catch (err) {
    if (container) {
      container.innerHTML = "<p style='text-align:center; color: var(--danger); padding: 20px;'>Gagal memuat riwayat. Periksa koneksi internet.</p>";
    }
  }
}

function populateRiwayatKelasFilter() {
  const sel = document.getElementById("filterRiwayatKelas");
  if (!sel) return;

  const list = window.riwayatGuruGlobal[activeRiwayatSubTab] || [];
  const isTahfizh = activeRiwayatSubTab === "tahfizh";
  const labelSemua = isTahfizh ? "-- Semua Kelompok Tahfizh --" : "-- Semua Kelas --";

  const keys = [...new Set(list.map(item =>
    isTahfizh ? (item.Kelompok_Tahfizh || "Tanpa Kelompok") : (item.Kelas_Reguler || "Tanpa Kelas")
  ))].sort();

  const prevVal = sel.value;
  sel.innerHTML = `<option value="">${labelSemua}</option>`;
  keys.forEach(k => {
    sel.innerHTML += `<option value="${escapeHtml(k)}">${escapeHtml(k)}</option>`;
  });
  if (keys.includes(prevVal)) sel.value = prevVal;
}

function renderRiwayatGuruTable() {
  const container = document.getElementById("riwayatTableContainer");
  if (!container) return;

  const jenis = activeRiwayatSubTab;
  const isTahfizh = jenis === "tahfizh";
  const filterKelas = document.getElementById("filterRiwayatKelas")?.value || "";
  const keyword = (document.getElementById("searchRiwayatGuru")?.value || "").trim().toLowerCase();

  let list = window.riwayatGuruGlobal[jenis] || [];

  // Filter kelas / kelompok
  if (filterKelas) {
    list = list.filter(item => {
      const k = isTahfizh ? (item.Kelompok_Tahfizh || "Tanpa Kelompok") : (item.Kelas_Reguler || "Tanpa Kelas");
      return k === filterKelas;
    });
  }

  // Filter kata kunci pencarian
  if (keyword) {
    list = list.filter(item => {
      const text = [
        item.Nama_Siswa, item.NISN, item.Mata_Pelajaran, item.Materi,
        item.Capaian, item.Catatan_Guru, item.Kategori, item.Catatan_Perilaku
      ].join(" ").toLowerCase();
      return text.includes(keyword);
    });
  }

  if (list.length === 0) {
    container.innerHTML = "<p style='text-align:center; color: var(--muted); padding: 24px;'>Belum ada data riwayat untuk filter ini.</p>";
    return;
  }

  // Kelompokkan per kelas / kelompok tahfizh
  const groups = {};
  list.forEach(item => {
    const groupKey = isTahfizh ? (item.Kelompok_Tahfizh || "Tanpa Kelompok") : (item.Kelas_Reguler || "Tanpa Kelas");
    if (!groups[groupKey]) groups[groupKey] = [];
    groups[groupKey].push(item);
  });

  // Header kolom per jenis
  const headersMap = {
    akademik: ["Waktu Input", "Siswa", "Mapel & Materi", "Nilai", "Aksi"],
    tahfizh: ["Waktu Input", "Siswa", "Pekan & Capaian", "Catatan / Predikat", "Aksi"],
    kehadiran: ["Waktu Input", "Siswa", "Pekan", "S / I / A", "Aksi"],
    adab: ["Tanggal", "Siswa", "Kategori", "Catatan Perilaku", "Aksi"]
  };

  let thead = "<thead><tr>" + headersMap[jenis].map(h => `<th>${h}</th>`).join("") + "</tr></thead>";
  let tbody = "<tbody>";

  Object.keys(groups).sort().forEach(groupName => {
    const items = groups[groupName];
    const icon = isTahfizh ? "📖" : "🏫";
    tbody += `<tr class="group-header-row"><td colspan="5">${icon} ${escapeHtml(groupName)} (${items.length} data)</td></tr>`;

    items.forEach(row => {
      const btnHapus = `<button type="button" class="btn-delete-sm" onclick="hapusRiwayat('${jenis}', ${row._idx}, this)">🗑️ Hapus</button>`;

      if (jenis === "akademik") {
        tbody += `<tr>
          <td><small>${escapeHtml(row.Timestamp || "-")}</small></td>
          <td><strong>${escapeHtml(row.Nama_Siswa || row.NISN)}</strong></td>
          <td>${escapeHtml(row.Mata_Pelajaran || "-")} <span class="badge badge-info">${escapeHtml(row.Jenis_Penilaian || "-")}</span><br><small style="color:var(--muted);">${escapeHtml(row.Materi || "-")}</small></td>
          <td><strong>${escapeHtml(row.Nilai || "-")}</strong></td>
          <td>${btnHapus}</td>
        </tr>`;
      } else if (jenis === "tahfizh") {
        tbody += `<tr>
          <td><small>${escapeHtml(row.Timestamp || "-")}</small></td>
          <td><strong>${escapeHtml(row.Nama_Siswa || row.NISN)}</strong></td>
          <td><span class="badge badge-success">Pekan ${escapeHtml(row.Pekan_Ke || "-")}</span><br><small>${escapeHtml(row.Capaian || "-")}</small></td>
          <td>${escapeHtml(row.Catatan_Guru || "-")}</td>
          <td>${btnHapus}</td>
        </tr>`;
      } else if (jenis === "kehadiran") {
        tbody += `<tr>
          <td><small>${escapeHtml(row.Timestamp || "-")}</small></td>
          <td><strong>${escapeHtml(row.Nama_Siswa || row.NISN)}</strong></td>
          <td><span class="badge badge-info">Pekan ${escapeHtml(row.Pekan_Ke || "-")}</span></td>
          <td>
            <span class="badge badge-warning">S: ${escapeHtml(row.Sakit || "0")}</span>
            <span class="badge badge-info">I: ${escapeHtml(row.Izin || "0")}</span>
            <span class="badge badge-danger">A: ${escapeHtml(row.Alpa || "0")}</span>
          </td>
          <td>${btnHapus}</td>
        </tr>`;
      } else if (jenis === "adab") {
        const isPositif = String(row.Kategori || "").toLowerCase().includes("positif");
        const katBadge = isPositif
          ? `<span class="badge badge-success">${escapeHtml(row.Kategori)}</span>`
          : `<span class="badge badge-danger">${escapeHtml(row.Kategori || "-")}</span>`;
        tbody += `<tr>
          <td><small>${escapeHtml(row.Tanggal || row.Timestamp || "-")}</small></td>
          <td><strong>${escapeHtml(row.Nama_Siswa || row.NISN)}</strong></td>
          <td>${katBadge}</td>
          <td>${escapeHtml(row.Catatan_Perilaku || "-")}</td>
          <td>${btnHapus}</td>
        </tr>`;
      }
    });
  });

  tbody += "</tbody>";
  container.innerHTML = `<table>${thead}${tbody}</table>`;
}

window.hapusRiwayat = async function(jenis, idx, btnEl) {
  const item = (window.riwayatGuruGlobal[jenis] || []).find(r => r._idx === idx);
  if (!item) return;

  const labelRingkas = jenis === "akademik"
    ? `nilai ${item.Mata_Pelajaran} (${item.Nilai})`
    : jenis === "tahfizh"
    ? `setoran tahfizh Pekan ${item.Pekan_Ke}`
    : jenis === "kehadiran"
    ? `rekap kehadiran Pekan ${item.Pekan_Ke}`
    : `catatan adab (${item.Kategori})`;

  const yakin = confirm(`Yakin ingin menghapus ${labelRingkas} milik ${item.Nama_Siswa}?\n\nData yang sudah dihapus tidak dapat dikembalikan.`);
  if (!yakin) return;

  const originalText = btnEl.innerText;
  btnEl.innerText = "Menghapus...";
  btnEl.disabled = true;

  const payload = {
    action: "deleteRiwayat",
    jenis: jenis,
    niy: loggedInGuru.NIY,
    nisn: item.NISN,
    timestamp: jenis === "adab" ? (item.Tanggal || item.Timestamp) : item.Timestamp,
    detail: jenis === "adab" ? (item.Catatan_Perilaku || "") : ""
  };

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      body: JSON.stringify(payload)
    });
    const res = await response.json();
    alert(res.message);
    if (res.status === "success") {
      await fetchRiwayatGuru(); // Segarkan tabel otomatis
    } else {
      btnEl.innerText = originalText;
      btnEl.disabled = false;
    }
  } catch (err) {
    alert("Gagal menghapus data karena masalah jaringan.");
    btnEl.innerText = originalText;
    btnEl.disabled = false;
  }
};

/* ==================== FUNGSI BANTUAN (TAB NAVIGASI) ==================== */
function setupTabs() {
  const tabBtns = document.querySelectorAll(".tab-btn");
  tabBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      const container = btn.closest(".container, .auth-wrapper") || document.body;
      container.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
      container.querySelectorAll(".tab-pane").forEach(p => {
        p.style.display = "none";
        p.classList.add("hidden");
      });

      btn.classList.add("active");
      const targetId = btn.getAttribute("data-target");
      if (targetId) {
        const targetPane = document.getElementById(targetId);
        if (targetPane) {
          targetPane.style.display = "block";
          targetPane.classList.remove("hidden");
        }
      }
    });
  });
}
