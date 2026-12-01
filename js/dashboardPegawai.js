import {
    submitKonfirmasiPeminjaman,
    submitTindakanPengembalian,
    fetchDataDashboardPegawai,
    formatToRupiah,
    formatToTanggalID,
    formatToInputDate,
    getDetailFotoPeminjaman,
    logoutUser
} from './api.js';

// Navigasi & Keluar
const kelolaMobilButton = document.getElementById("kelola-mobil-btn");
const exitButton = document.getElementById('exit-button');

// Pop Up Tindakan (Pengembalian)
const popupOverlay = document.getElementById("popupOverlay");
const closePopUpButton = document.getElementById("closePopup");
const btnCancel = document.getElementById("cancelPopup");

// Pop Up Konfirmasi
const popupOverlayKonfirmasi = document.getElementById("popupOverlayKonfirmasi");
const closePopUpButtonKonfirmasi = document.getElementById("closePopupKonfirmasi");
const btnCancelkonfirmasi = document.getElementById("cancelPopupKonfirmasi");

// Pop Up Detail Selesai
const popupOverlayDetail = document.getElementById("popupOverlayDetail");
const closePopupDetail = document.getElementById("closePopupDetail");
const cancelPopupDetail = document.getElementById("cancelPopupDetail");

let listRecordsDashboardGlobal = [];

kelolaMobilButton.addEventListener('click', (e) => {
    e.preventDefault();
    window.location.href = '/kelola-mobil';
});

exitButton.type = 'button';
exitButton.addEventListener('click', async (e) => {
    e.preventDefault();
    e.stopPropagation();

    const confirmLogout = confirm("Apakah Anda yakin ingin keluar dari sistem?");
    if (!confirmLogout) return;

    if (exitButton.getAttribute('data-loading') === 'true') return;
    exitButton.setAttribute('data-loading', 'true');
    const originalHTML = exitButton.innerHTML;
    exitButton.innerText = "Keluar...";

    try {
        const res = await logoutUser();
        if (res.ok) {
            window.location.href = '/login';
        } else {
            alert("Gagal keluar dari server. Silahkan coba kembali.");
            exitButton.removeAttribute('data-loading');
            exitButton.innerHTML = originalHTML;
        }
    } catch (error) {
        console.error("Detail Error Jaringan: ", error);
        window.location.href = '/login';
    }
});

closePopUpButton.addEventListener('click', (e) => {
    e.preventDefault();
    popupOverlay.classList.remove("active");
});

btnCancel.addEventListener("click", (e) => {
    e.preventDefault();
    popupOverlay.classList.remove("active");
});

closePopUpButtonKonfirmasi.addEventListener('click', (e) => {
    e.preventDefault();
    popupOverlayKonfirmasi.classList.remove("active");
});

btnCancelkonfirmasi.addEventListener("click", (e) => {
    e.preventDefault();
    popupOverlayKonfirmasi.classList.remove("active");
});

closePopupDetail.addEventListener("click", () => {
    popupOverlayDetail.classList.remove("active");
});

cancelPopupDetail.addEventListener("click", () => {
    popupOverlayDetail.classList.remove("active");
});

document.addEventListener("DOMContentLoaded", () => {
    loadDataDashboard();
});

async function loadDataDashboard() {
    const tableBody = document.getElementById("table-body-peminjaman");
    if (!tableBody) return;

    try {
        const response = await fetchDataDashboardPegawai();

        if (response.status === 401) {
            alert("Akses ditolak. Silahkan login terlebih dahulu!");
            window.location.href = '/login';
            return;
        }

        const records = await response.json();
        listRecordsDashboardGlobal = records;
        tableBody.innerHTML = "";

        if (records.length === 0) {
            tableBody.innerHTML = `<tr><td colspan="7" style="text-align: center;">Tidak ada data peminjaman di cabang ini.</td></tr>`;
            return;
        }

        records.forEach((sewa, index) => {
            const row = document.createElement("tr");

            let statusHTML = "";
            let actionHTML = "";

            if (sewa.status === "Menunggu Verifikasi") {
                statusHTML = `<p id="waiting-status">Menunggu Konfirmasi</p>`;
                actionHTML = `<button type="button" class="action-button btn-konfirmasi-row" data-index="${index}">Konfirmasi</button>`;
            } else if (sewa.status === "Ongoing") {
                statusHTML = `<p id="rent-status">Dipinjam</p>`;
                actionHTML = `<button type="button" class="action-button btn-tindakan-row" data-index="${index}">Tindakan</button>`;
            } else if (sewa.status === "Selesai") {
                statusHTML = `<p id="returned-status">Dikembalikan</p>`;
                actionHTML = `<span class="btn-detail-selesai" data-index="${index}" style="color: #4caf50; font-weight: bold; padding-left: 10px; cursor: pointer;">✓ Selesai (Detail)</span>`;
            }

            row.innerHTML = `
                <td><strong>${sewa.nama}</strong></td>
                <td>${sewa.merek}</td>
                <td><code>${sewa.nopol}</code></td>
                <td>${formatToTanggalID(sewa.tglPeminjaman)}</td>
                <td>${formatToTanggalID(sewa.tglBatas)}</td>
                <td>${statusHTML}</td>
                <td>
                    <div class="action-btn-container">
                        ${actionHTML}
                    </div>
                </td>
            `;

            tableBody.appendChild(row);
        });

        initPopupTriggers();
    } catch (error) {
        console.error("Error pada loadDataDashboard: ", error);
        tableBody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: red;">Gagal memuat data dari server.</td></tr>`;
    }
}

function initPopupTriggers() {
    document.querySelectorAll('.btn-konfirmasi-row').forEach(btn => {
        btn.addEventListener("click", (e) => {
            e.preventDefault();
            const idx = e.currentTarget.getAttribute("data-index");
            const dataSewaLengkap = listRecordsDashboardGlobal[idx];
            if (dataSewaLengkap) {
                openPopUpKonfirmasi(dataSewaLengkap);
            }
        });
    });

    document.querySelectorAll('.btn-tindakan-row').forEach(btn => {
        btn.addEventListener("click", (e) => {
            e.preventDefault();
            const idx = e.currentTarget.getAttribute("data-index");
            const dataSewaLengkap = listRecordsDashboardGlobal[idx];
            if (dataSewaLengkap) {
                openPopUpTindakan(dataSewaLengkap);
            }
        });
    });

    document.querySelectorAll('.btn-detail-selesai').forEach(span => {
        span.addEventListener('click', (e) => {
            const idx = e.currentTarget.getAttribute('data-index');
            const dataSewa = listRecordsDashboardGlobal[idx];
            if (dataSewa) {
                openPopUpDetailSelesai(dataSewa);
            }
        });
    });
}

export function openPopUpKonfirmasi(data) {
    const overlayKonfirmasi = document.getElementById("popupOverlayKonfirmasi");
    if (!overlayKonfirmasi) return;

    overlayKonfirmasi.querySelector('#popup-title').innerText = data.merek;
    overlayKonfirmasi.querySelector('#popup-nopol').innerText = `Plat no: ${data.nopol}`;
    overlayKonfirmasi.querySelector('#popup-cabang').innerText = `Cabang: ${data.namaCabang}, ${data.namaJalan}`;
    overlayKonfirmasi.querySelector('#popup-harga-sewa').innerText = `Harga / Hari: ${formatToRupiah(data.hargaSewaPerHari)}`;

    overlayKonfirmasi.querySelector('#popup-kapasitas').innerText = `${data.kapasitas} Kursi`;
    overlayKonfirmasi.querySelector('#popup-tahun-keluaran').innerText = data.tahunMobil;
    overlayKonfirmasi.querySelector('#popup-tipe').innerText = data.namaTipe;

    overlayKonfirmasi.querySelector('#nama-penyewa').value = data.nama;
    overlayKonfirmasi.querySelector('#tanggal-sewa').value = formatToInputDate(data.tglPeminjaman);
    overlayKonfirmasi.querySelector('#tanggal-kembali').value = formatToInputDate(data.tglBatas);

    overlayKonfirmasi.querySelector('#foto-depan-sebelum').value = "";
    overlayKonfirmasi.querySelector('#foto-belakang-sebelum').value = "";
    overlayKonfirmasi.querySelector('#foto-kanan-sebelum').value = "";
    overlayKonfirmasi.querySelector('#foto-kiri-sebelum').value = "";

    overlayKonfirmasi.classList.add("active");

    const formKonfirmasi = overlayKonfirmasi.querySelector('.popup-form');
    formKonfirmasi.onsubmit = async function (e) {
        e.preventDefault();
        if (!formKonfirmasi.reportValidity()) return;
        await submitKonfirmasi(data);
    };
}

export function openPopUpTindakan(data) {
    if (!popupOverlay) return;

    popupOverlay.querySelector('#popup-title').innerText = data.merek;
    popupOverlay.querySelector('#popup-nopol').innerText = `Plat no: ${data.nopol}`;
    popupOverlay.querySelector('#popup-cabang').innerText = `Cabang: ${data.namaCabang}, ${data.namaJalan}`;
    popupOverlay.querySelector('#popup-harga-sewa').innerText = `Harga / Hari: ${formatToRupiah(data.hargaSewaPerHari)}`;

    popupOverlay.querySelector('#popup-kapasitas').innerText = `${data.kapasitas} Kursi`;
    popupOverlay.querySelector('#popup-tahun-keluaran').innerText = data.tahunMobil;
    popupOverlay.querySelector('#popup-tipe').innerText = data.namaTipe;

    popupOverlay.querySelector('#nama-penyewa').value = data.nama;
    popupOverlay.querySelector('#tanggal-sewa').value = formatToInputDate(data.tglPeminjaman);
    popupOverlay.querySelector('#tanggal-kembali').value = formatToInputDate(data.tglBatas);

    let hariTerlambat = 0;
    if (data.tglBatas) {
        const now = new Date();
        const batas = new Date(data.tglBatas);
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const startOfBatas = new Date(batas.getFullYear(), batas.getMonth(), batas.getDate());
        const selisihMs = startOfToday - startOfBatas;
        if (selisihMs > 0) {
            hariTerlambat = Math.round(selisihMs / (1000 * 60 * 60 * 24));
        }
    }

    const hitungTotalDenda = (data.hargaSewaPerHari * 10 / 100.0) * hariTerlambat;

    popupOverlay.querySelector('#jumlah-terlambat').value = `${hariTerlambat} Hari`;
    popupOverlay.querySelector('#total-denda').value = formatToRupiah(hitungTotalDenda || 0);

    popupOverlay.querySelector('#foto-depan-sesudah').value = "";
    popupOverlay.querySelector('#foto-belakang-sesudah').value = "";
    popupOverlay.querySelector('#foto-kanan-sesudah').value = "";
    popupOverlay.querySelector('#foto-kiri-sesudah').value = "";

    const formTindakan = popupOverlay.querySelector('.popup-form');
    formTindakan.onsubmit = async function (e) {
        e.preventDefault();
        if (!formTindakan.reportValidity()) return;
        await submitTindakan(data, hitungTotalDenda);
    };

    popupOverlay.classList.add("active");
}

function formatKeTanggalLokal(dateString) {
    if (!dateString) return "-";
    const d = new Date(dateString);
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
}

export async function openPopUpDetailSelesai(data) {
    popupOverlayDetail.classList.add("active");

    popupOverlayDetail.querySelector('#popup-title').innerText = data.merek;
    popupOverlayDetail.querySelector('#popup-nopol').innerText = `Plat no: ${data.nopol}`;
    popupOverlayDetail.querySelector('#popup-cabang').innerText = `Cabang: ${data.namaCabang}`;
    popupOverlayDetail.querySelector('#popup-harga-sewa').innerText = `Harga / Hari: ${formatToRupiah(data.hargaSewaPerHari)}`;
    popupOverlayDetail.querySelector('#popup-kapasitas').innerText = `${data.kapasitas} Kursi`;
    popupOverlayDetail.querySelector('#popup-tahun-keluaran').innerText = data.tahunMobil;
    popupOverlayDetail.querySelector('#popup-tipe').innerText = data.namaTipe;
    popupOverlayDetail.querySelector('#nama-penyewa').value = data.nama;

    const tglPinjamFormatted = formatKeTanggalLokal(data.tglPeminjaman);
    const tglBatasFormatted = formatKeTanggalLokal(data.tglBatas);
    popupOverlayDetail.querySelector('#tanggal-sewa').value = `(${tglPinjamFormatted}) - (${tglBatasFormatted})`;
    popupOverlayDetail.querySelector('#tanggal-kembali').value = formatToInputDate(data.tglKembali);

    let hariTerlambat = 0;
    if (data.tglKembali && data.tglBatas) {
        const kembali = new Date(data.tglKembali);
        const batas = new Date(data.tglBatas);
        const startKembali = new Date(kembali.getFullYear(), kembali.getMonth(), kembali.getDate());
        const startBatas = new Date(batas.getFullYear(), batas.getMonth(), batas.getDate());
        const selisihMs = startKembali - startBatas;
        if (selisihMs > 0) {
            hariTerlambat = Math.round(selisihMs / (1000 * 60 * 60 * 24));
        }
    }
    popupOverlayDetail.querySelector('#jumlah-terlambat').value = `${hariTerlambat} Hari`;
    popupOverlayDetail.querySelector('#total-denda').value = formatToRupiah(data.totalDenda || 0);

    const elTotalBiaya = popupOverlayDetail.querySelector('#total-biaya');
    if (elTotalBiaya) elTotalBiaya.value = formatToRupiah(data.totalBiaya || 0);

    const fotoIds = [
        '#detail-foto-depan-sebelum', '#detail-foto-belakang-sebelum',
        '#detail-foto-kanan-sebelum', '#detail-foto-kiri-sebelum',
        '#detail-foto-depan-sesudah', '#detail-foto-belakang-sesudah',
        '#detail-foto-kanan-sesudah', '#detail-foto-kiri-sesudah'
    ];
    fotoIds.forEach(id => {
        popupOverlayDetail.querySelector(id).value = "Memuat foto...";
    });

    try {
        const result = await getDetailFotoPeminjaman(data.nopol, data.idMember);
        const fotoSebelum = result.data.filter(f => f.Kondisi === 0 || f.Kondisi === false);
        const fotoSesudah = result.data.filter(f => f.Kondisi === 1 || f.Kondisi === true);

        const cari = (arr, keyword) => {
            const found = arr.find(f => f.Deskripsi && f.Deskripsi.toLowerCase().includes(keyword));
            return found ? found.Gambar : "Tidak ada dokumentasi.";
        };

        popupOverlayDetail.querySelector('#detail-foto-depan-sebelum').value = cari(fotoSebelum, 'depan');
        popupOverlayDetail.querySelector('#detail-foto-belakang-sebelum').value = cari(fotoSebelum, 'belakang');
        popupOverlayDetail.querySelector('#detail-foto-kanan-sebelum').value = cari(fotoSebelum, 'kanan');
        popupOverlayDetail.querySelector('#detail-foto-kiri-sebelum').value = cari(fotoSebelum, 'kiri');

        popupOverlayDetail.querySelector('#detail-foto-depan-sesudah').value = cari(fotoSesudah, 'depan');
        popupOverlayDetail.querySelector('#detail-foto-belakang-sesudah').value = cari(fotoSesudah, 'belakang');
        popupOverlayDetail.querySelector('#detail-foto-kanan-sesudah').value = cari(fotoSesudah, 'kanan');
        popupOverlayDetail.querySelector('#detail-foto-kiri-sesudah').value = cari(fotoSesudah, 'kiri');
    } catch (error) {
        console.error("Gagal memuat foto detail:", error);
        fotoIds.forEach(id => {
            popupOverlayDetail.querySelector(id).value = "Gagal memuat foto.";
        });
    }
}

async function submitKonfirmasi(dataPeminjaman) {
    const btnSubmit = document.getElementById("submitPopupKonfirmasi");
    const popupKonfirmasi = document.getElementById("popupOverlayKonfirmasi");

    const dataPayload = {
        nopol: dataPeminjaman.nopol,
        idMember: parseInt(dataPeminjaman.idMember, 10),
        tglPeminjaman: dataPeminjaman.tglPeminjaman,
        fotoDepan: popupKonfirmasi.querySelector('#foto-depan-sebelum').value,
        fotoBelakang: popupKonfirmasi.querySelector('#foto-belakang-sebelum').value,
        fotoKanan: popupKonfirmasi.querySelector('#foto-kanan-sebelum').value,
        fotoKiri: popupKonfirmasi.querySelector('#foto-kiri-sebelum').value
    };

    if (btnSubmit) btnSubmit.disabled = true;

    try {
        const result = await submitKonfirmasiPeminjaman(dataPayload);

        if (result && result.success) {
            alert("Peminjaman berhasil dikonfirmasi! Status berubah menjadi 'Dipinjam' (Ongoing).");
            popupKonfirmasi.classList.remove("active");
            await loadDataDashboard();
        } else {
            alert(`Gagal konfirmasi: ${result?.message || 'Respons server tidak valid'}`);
        }
    } catch (error) {
        console.error("Error pada proses submit konfirmasi:", error);
        alert("Terjadi kesalahan koneksi atau internal server.");
    } finally {
        if (btnSubmit) btnSubmit.disabled = false;
    }
}

async function submitTindakan(dataSewa, totalDenda = 0) {
    const btnSubmit = document.getElementById("btn-submit-tindakan");
    const popupTindakan = document.getElementById("popupOverlay");

    const data = {
        nopol: dataSewa.nopol,
        idMember: parseInt(dataSewa.idMember, 10),
        tglPeminjaman: dataSewa.tglPeminjaman,
        totalDenda: totalDenda,
        fotoDepan: document.getElementById('foto-depan-sesudah').value,
        fotoBelakang: document.getElementById('foto-belakang-sesudah').value,
        fotoKanan: document.getElementById('foto-kanan-sesudah').value,
        fotoKiri: document.getElementById('foto-kiri-sesudah').value
    };

    if (btnSubmit) btnSubmit.disabled = true;

    try {
        const result = await submitTindakanPengembalian(data);
        if (result && result.success) {
            alert("Mobil berhasil dikembalikan! Status transaksi bergeser ke Selesai.");
            popupTindakan.classList.remove("active");
            await loadDataDashboard();
        } else {
            alert(`Gagal mengembalikan mobil: ${result?.message || 'Respons server tidak valid'}`);
        }
    } catch (err) {
        console.error("Error submitTindakan:", err);
        alert("Gagal memproses pengembalian di sistem.");
    } finally {
        if (btnSubmit) btnSubmit.disabled = false;
    }
}