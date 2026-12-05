import { getUserProfile, updateUserProfile } from './api.js';

function setupProfilModal() {
    const triggerBtn = document.getElementById('btn-profil-saya');
    if (!triggerBtn) return;

    // 1. Suntikkan HTML modal ke body (jika belum ada)
    if (!document.getElementById('globalProfilOverlay')) {
        const modalHTML = `
            <div class="profil-overlay" id="globalProfilOverlay">
                <div class="profil-container">
                    <div class="profil-header">
                        <h2 id="global-profil-title">Edit Profil</h2>
                        <button type="button" class="profil-close-btn" id="globalCloseProfil">&times;</button>
                    </div>

                    <form class="profil-form" id="globalFormProfil">
                        <div class="profil-group">
                            <label for="global-profil-nama">Nama Lengkap</label>
                            <input type="text" id="global-profil-nama" required>
                        </div>

                        <div class="profil-group">
                            <label for="global-profil-tgl">Tanggal Lahir</label>
                            <input type="date" id="global-profil-tgl" required>
                        </div>

                        <div class="profil-group">
                            <label for="global-profil-jk">Jenis Kelamin</label>
                            <select id="global-profil-jk" required>
                                <option value="M">Laki-laki</option>
                                <option value="F">Perempuan</option>
                            </select>
                        </div>

                        <div class="profil-group">
                            <label for="global-profil-email">Alamat Email</label>
                            <input type="email" id="global-profil-email" required>
                        </div>

                        <div class="profil-group">
                            <label for="global-profil-telp">Nomor Telepon</label>
                            <input type="tel" id="global-profil-telp" required>
                        </div>

                        <div class="profil-group" id="global-group-nosim" style="display: none;">
                            <label for="global-profil-nosim">Nomor SIM</label>
                            <input type="text" id="global-profil-nosim">
                        </div>

                        <div class="profil-group" id="global-group-cabang" style="display: none;">
                            <label for="global-profil-cabang">Cabang Penugasan</label>
                            <select id="global-profil-cabang"></select>
                        </div>

                        <hr class="profil-divider">

                        <div class="profil-group">
                            <label for="global-profil-pass-lama">Password Lama (Kosongkan jika tidak diubah)</label>
                            <input type="password" id="global-profil-pass-lama" placeholder="Masukkan password lama">
                        </div>

                        <div class="profil-group">
                            <label for="global-profil-pass-baru">Password Baru (Opsional)</label>
                            <input type="password" id="global-profil-pass-baru" maxlength="50" placeholder="Masukkan password baru">
                        </div>

                        <div class="profil-actions">
                            <button type="button" class="profil-btn-cancel" id="globalCancelProfil">Batal</button>
                            <button type="submit" class="profil-btn-submit" id="globalSaveProfil">Simpan Perubahan</button>
                        </div>
                    </form>
                </div>
            </div>
        `;
        document.body.insertAdjacentHTML('beforeend', modalHTML);
    }

    const overlay = document.getElementById('globalProfilOverlay');
    const form = document.getElementById('globalFormProfil');
    let currentRole = null;
    let initialCabangId = null;

    // 2. Event klik tombol Profil Saya di sidebar
    triggerBtn.type = 'button';
    triggerBtn.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();

        try {
            const res = await getUserProfile();

            if (res.status === 401) {
                alert('Sesi Anda telah berakhir. Silakan login kembali.');
                window.location.href = '/login';
                return;
            }

            if (!res.success) {
                alert(res.message || 'Gagal memuat data profil.');
                return;
            }

            currentRole = res.role;
            const { profile, cabangList } = res;

            document.getElementById('global-profil-title').innerText =
                currentRole === 'pegawai' ? 'Edit Profil Pegawai' : 'Edit Profil Member';
            document.getElementById('global-profil-nama').value = profile.Nama || '';
            document.getElementById('global-profil-tgl').value = profile.TanggalLahir || '';
            document.getElementById('global-profil-jk').value = profile.JenisKelamin || 'M';
            document.getElementById('global-profil-email').value = profile.AlamatEmail || '';
            document.getElementById('global-profil-telp').value = profile.NomorTelp || '';

            const groupSim = document.getElementById('global-group-nosim');
            const inputSim = document.getElementById('global-profil-nosim');
            const groupCabang = document.getElementById('global-group-cabang');
            const selectCabang = document.getElementById('global-profil-cabang');

            if (currentRole === 'member') {
                groupSim.style.display = 'flex';
                inputSim.required = true;
                inputSim.value = profile.NoSIM || '';
                groupCabang.style.display = 'none';
            } else {
                groupSim.style.display = 'none';
                inputSim.required = false;
                groupCabang.style.display = 'flex';
                initialCabangId = Number(profile.IDCabang);

                selectCabang.innerHTML = '';
                (cabangList || []).forEach(cabang => {
                    const isSelected = Number(cabang.IDCabang) === initialCabangId;
                    selectCabang.add(new Option(cabang.NamaCabang, cabang.IDCabang, isSelected, isSelected));
                });
            }

            document.getElementById('global-profil-pass-lama').value = '';
            document.getElementById('global-profil-pass-baru').value = '';

            overlay.classList.add('active');
        } catch (error) {
            console.error('Error mengambil data profil:', error);
            alert('Terjadi kesalahan saat mengambil data profil.');
        }
    });

    const closeModal = () => overlay.classList.remove('active');
    document.getElementById('globalCloseProfil').addEventListener('click', closeModal);
    document.getElementById('globalCancelProfil').addEventListener('click', closeModal);

    // 3. Submit perubahan profil
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btnSave = document.getElementById('globalSaveProfil');

        const payload = {
            nama: document.getElementById('global-profil-nama').value.trim(),
            tanggalLahir: document.getElementById('global-profil-tgl').value,
            jenisKelamin: document.getElementById('global-profil-jk').value,
            alamatEmail: document.getElementById('global-profil-email').value.trim(),
            nomorTelp: document.getElementById('global-profil-telp').value.trim(),
            passwordLama: document.getElementById('global-profil-pass-lama').value,
            passwordBaru: document.getElementById('global-profil-pass-baru').value
        };

        if (currentRole === 'member') {
            payload.noSIM = document.getElementById('global-profil-nosim').value.trim();
        } else {
            payload.idCabang = Number(document.getElementById('global-profil-cabang').value);
        }

        btnSave.disabled = true;
        btnSave.innerText = 'Menyimpan...';

        try {
            const res = await updateUserProfile(payload);
            if (res.success) {
                alert(res.message);
                closeModal();

                // Jika pegawai mengganti cabang tugas, refresh halaman agar data peminjaman/mobil menyesuaikan
                if (currentRole === 'pegawai' && payload.idCabang !== initialCabangId) {
                    window.location.reload();
                }
            } else {
                alert(res.message || 'Gagal memperbarui profil.');
            }
        } catch (error) {
            console.error('Error menyimpan profil:', error);
            alert('Terjadi kesalahan koneksi saat menyimpan data.');
        } finally {
            btnSave.disabled = false;
            btnSave.innerText = 'Simpan Perubahan';
        }
    });
}

// Jalankan otomatis saat DOM siap
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setupProfilModal);
} else {
    setupProfilModal();
}