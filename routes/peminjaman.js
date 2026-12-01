const express = require('express');
const router = express.Router();
const { getPool } = require('../config/db');

router.use(express.json());
router.use(express.urlencoded({ extended: true }));

// Format tanggal lokal YYYY-MM-DD (menghindari pergeseran UTC dari toISOString)
function formatLocalDate(dateInput) {
    const d = new Date(dateInput);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

// Helper function process data dashboard
function formatDataDashboard(data) {
    return data.map(sewa => {
        let biayaSewa = parseInt(sewa.TotalBiaya, 10);
        let totalBiayaFinal = biayaSewa;
        let statusPeminjaman = "";
        let hitungTotalDenda = parseInt(sewa.TotalDenda, 10) || 0;

        if (sewa.TanggalKembali !== null) {
            statusPeminjaman = "Selesai";
            totalBiayaFinal = biayaSewa + hitungTotalDenda;
        } else if (sewa.IDPegawai === 5) {
            statusPeminjaman = "Menunggu Verifikasi";
            hitungTotalDenda = 0;
        } else {
            statusPeminjaman = "Ongoing";
        }

        return {
            nama: sewa.Nama,
            merek: sewa.NamaMerek,
            nopol: sewa.Nopol,
            tglPeminjaman: sewa.TanggalPeminjaman,
            tglBatas: sewa.TanggalBatasPengembalian,
            tglKembali: sewa.TanggalKembali,
            status: statusPeminjaman,
            totalBiaya: totalBiayaFinal,
            totalDenda: hitungTotalDenda,

            idMember: sewa.IDMember,
            kapasitas: sewa.Kapasitas,
            tahunMobil: sewa.TahunPembuatan,
            hargaSewaPerHari: sewa.HargaSewaMobil,
            namaCabang: sewa.NamaCabang,
            namaJalan: sewa.NamaJalan,
            namaTipe: sewa.NamaTipe,

            fotoDepanSebelum: sewa.FotoDepanSebelum,
            fotoBelakangSebelum: sewa.FotoBelakangSebelum,
            fotoKananSebelum: sewa.FotoKananSebelum,
            fotoKiriSebelum: sewa.FotoKiriSebelum,

            fotoDepanSesudah: sewa.FotoDepanSesudah,
            fotoBelakangSesudah: sewa.FotoBelakangSesudah,
            fotoKananSesudah: sewa.FotoKananSesudah,
            fotoKiriSesudah: sewa.FotoKiriSesudah
        };
    });
}

// Data dashboard Pegawai
async function queryDataDashboardPegawai(idPegawai) {
    const pool = getPool();

    const [resultCabang] = await pool.execute(
        `SELECT IDCabang FROM PEGAWAI WHERE IDUser = ?`,
        [idPegawai]
    );

    if (resultCabang.length === 0) {
        return [];
    }

    const idCabangPegawai = resultCabang[0].IDCabang;

    const queryDataDashboard = `
        SELECT 
            PEMINJAMAN.IDMember,
            \`USER\`.Nama,
            MEREK_MOBIL.NamaMerek,
            PEMINJAMAN.Nopol,
            PEMINJAMAN.TanggalPeminjaman,
            PEMINJAMAN.TanggalBatasPengembalian,
            PEMINJAMAN.TanggalKembali,
            PEMINJAMAN.TotalBiaya,
            PEMINJAMAN.TotalDenda, 
            PEMINJAMAN.IDPegawai,

            MOBIL.TahunPembuatan,
            TIPE_MOBIL.Kapasitas,
            MOBIL.HargaSewaMobil,
            CABANG.NamaCabang,
            CABANG.NamaJalan,
            TIPE_MOBIL.NamaTipe,

            (SELECT F.Gambar FROM FOTO F WHERE F.Nopol = PEMINJAMAN.Nopol AND F.IDMember = PEMINJAMAN.IDMember AND F.Kondisi = 0 AND F.Deskripsi LIKE '%Depan%' LIMIT 1) AS FotoDepanSebelum,
            (SELECT F.Gambar FROM FOTO F WHERE F.Nopol = PEMINJAMAN.Nopol AND F.IDMember = PEMINJAMAN.IDMember AND F.Kondisi = 0 AND F.Deskripsi LIKE '%Belakang%' LIMIT 1) AS FotoBelakangSebelum,
            (SELECT F.Gambar FROM FOTO F WHERE F.Nopol = PEMINJAMAN.Nopol AND F.IDMember = PEMINJAMAN.IDMember AND F.Kondisi = 0 AND F.Deskripsi LIKE '%Kanan%' LIMIT 1) AS FotoKananSebelum,
            (SELECT F.Gambar FROM FOTO F WHERE F.Nopol = PEMINJAMAN.Nopol AND F.IDMember = PEMINJAMAN.IDMember AND F.Kondisi = 0 AND F.Deskripsi LIKE '%Kiri%' LIMIT 1) AS FotoKiriSebelum,

            (SELECT F.Gambar FROM FOTO F WHERE F.Nopol = PEMINJAMAN.Nopol AND F.IDMember = PEMINJAMAN.IDMember AND F.Kondisi = 1 AND F.Deskripsi LIKE '%Depan%' LIMIT 1) AS FotoDepanSesudah,
            (SELECT F.Gambar FROM FOTO F WHERE F.Nopol = PEMINJAMAN.Nopol AND F.IDMember = PEMINJAMAN.IDMember AND F.Kondisi = 1 AND F.Deskripsi LIKE '%Belakang%' LIMIT 1) AS FotoBelakangSesudah,
            (SELECT F.Gambar FROM FOTO F WHERE F.Nopol = PEMINJAMAN.Nopol AND F.IDMember = PEMINJAMAN.IDMember AND F.Kondisi = 1 AND F.Deskripsi LIKE '%Kanan%' LIMIT 1) AS FotoKananSesudah,
            (SELECT F.Gambar FROM FOTO F WHERE F.Nopol = PEMINJAMAN.Nopol AND F.IDMember = PEMINJAMAN.IDMember AND F.Kondisi = 1 AND F.Deskripsi LIKE '%Kiri%' LIMIT 1) AS FotoKiriSesudah

        FROM PEMINJAMAN
            JOIN MEMBER ON PEMINJAMAN.IDMember = MEMBER.IDUser 
            JOIN \`USER\` ON \`USER\`.IDUser = MEMBER.IDUser 
            JOIN MOBIL ON PEMINJAMAN.Nopol = MOBIL.Nopol 
            JOIN MEREK_MOBIL ON MOBIL.IDMerek = MEREK_MOBIL.IDMerek 
            JOIN CABANG ON MOBIL.IDCabang = CABANG.IDCabang
            JOIN TIPE_MOBIL ON MOBIL.IDTipe = TIPE_MOBIL.IDTipe 
        WHERE MOBIL.IDCabang = ? 
        ORDER BY 
            CASE 
                WHEN PEMINJAMAN.IDPegawai = 5 AND PEMINJAMAN.TanggalKembali IS NULL THEN 1
                WHEN PEMINJAMAN.IDPegawai <> 5 AND PEMINJAMAN.TanggalKembali IS NULL THEN 2
                ELSE 3
            END ASC,
            PEMINJAMAN.TanggalPeminjaman DESC
    `;

    const [rows] = await pool.execute(queryDataDashboard, [idCabangPegawai]);
    return rows;
}

router.get('/peminjaman', async (req, res) => {
    try {
        if (!req.session || !req.session.idUser) {
            return res.status(401).json({
                error: "Akses ditolak. Anda harus login terlebih dahulu untuk melihat dashboard ini."
            });
        }

        const idPegawai = req.session.idUser;
        const records = await queryDataDashboardPegawai(idPegawai);
        const processedData = formatDataDashboard(records);

        return res.json(processedData);
    } catch (error) {
        console.error("Error fetching dashboard records:", error);
        return res.status(500).send("Failed to fetch car data");
    }
});

router.get('/get-riwayat-rental', async (req, res) => {
    try {
        const pool = getPool();
        const idUser = req.session.idUser;

        if (!idUser) {
            return res.status(401).json({ success: false, message: "Sesi habis." });
        }

        const [rows] = await pool.execute(`
            SELECT
                M.Nopol,
                MK.NamaMerek,
                P.TanggalPeminjaman,
                P.TanggalKembali,
                P.TanggalBatasPengembalian,
                P.TotalBiaya
            FROM PEMINJAMAN P
            JOIN MOBIL M ON P.Nopol = M.Nopol
            JOIN MEREK_MOBIL MK ON MK.IDMerek = M.IDMerek  
            WHERE P.IDMember = ?
        `, [idUser]);

        return res.json(rows);
    } catch (error) {
        console.error(error);
        return res.status(500).send("Gagal mengambil data riwayat rental");
    }
});

// Booking
router.post('/booking', async (req, res) => {
    const { startDate, endDate, nopolMobil, totalHarga } = req.body;
    const cleanTotalHarga = String(totalHarga).replace(/[^0-9]/g, '');
    const pool = getPool();
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const queryBooking = `
            INSERT INTO PEMINJAMAN (IDMember, Nopol, IDPegawai, TanggalPeminjaman, TanggalKembali, TanggalBatasPengembalian, TotalBiaya, TotalDenda)
            VALUES (?, ?, 5, ?, NULL, ?, ?, 0)
        `;

        await connection.execute(queryBooking, [
            req.session.idUser,
            nopolMobil,
            startDate,
            endDate,
            Number(cleanTotalHarga)
        ]);

        await connection.commit();

        return res.status(200).json({
            success: true,
            message: "Berhasil di booking"
        });
    } catch (error) {
        await connection.rollback();
        console.error(error);
        return res.status(500).json({ message: "Booking gagal" });
    } finally {
        connection.release();
    }
});

// Query Konfirmasi
async function querySubmitKonfirmasi(idPegawaiAktif, nopol, idMember, tglPeminjaman, fotoDepan, fotoBelakang, fotoKanan, fotoKiri) {
    const pool = getPool();
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const cleanDate = formatLocalDate(tglPeminjaman);

        const queryUpdate = `
            UPDATE PEMINJAMAN
            SET IDPegawai = ?
            WHERE Nopol = ?
            AND IDMember = ?
            AND TanggalPeminjaman = ?
            AND TanggalKembali IS NULL
        `;
        const [updateResult] = await connection.execute(queryUpdate, [
            idPegawaiAktif,
            nopol,
            idMember,
            cleanDate
        ]);

        if (updateResult.affectedRows === 0) {
            throw new Error(`Transaksi tidak ditemukan untuk Nopol ${nopol}, IDMember ${idMember}, Tanggal ${cleanDate}`);
        }

        const fotoArray = [
            { url: fotoDepan, desc: 'Foto Depan Sebelum Sewa' },
            { url: fotoBelakang, desc: 'Foto Belakang Sebelum Sewa' },
            { url: fotoKanan, desc: 'Foto Kanan Sebelum Sewa' },
            { url: fotoKiri, desc: 'Foto Kiri Sebelum Sewa' }
        ];

        const queryInsertFoto = `
            INSERT INTO FOTO (IDMember, IDPegawai, Nopol, Gambar, Kondisi, Deskripsi)
            VALUES (?, ?, ?, ?, ?, ?)
        `;

        for (let i = 0; i < fotoArray.length; i++) {
            if (fotoArray[i].url) {
                await connection.execute(queryInsertFoto, [
                    idMember,
                    idPegawaiAktif,
                    nopol,
                    fotoArray[i].url,
                    0,
                    fotoArray[i].desc
                ]);
            }
        }

        await connection.commit();
        return { success: true };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

router.post('/konfirmasi', async (req, res) => {
    const {
        nopol,
        idMember,
        tglPeminjaman,
        fotoDepan,
        fotoBelakang,
        fotoKanan,
        fotoKiri
    } = req.body;

    const idPegawaiAktif = req.session.idUser;
    if (!idPegawaiAktif) {
        return res.status(401).json({ success: false, message: "Sesi habis, silahkan login kembali." });
    }

    if (!nopol || !idMember || !tglPeminjaman) {
        return res.status(400).json({ success: false, message: "Parameter transaksi tidak lengkap." });
    }

    try {
        await querySubmitKonfirmasi(
            idPegawaiAktif,
            nopol,
            parseInt(idMember, 10),
            tglPeminjaman,
            fotoDepan,
            fotoBelakang,
            fotoKanan,
            fotoKiri
        );
        return res.status(200).json({
            success: true,
            message: "Transaksi peminjaman berhasil dikonfirmasi ke status Ongoing."
        });
    } catch (error) {
        console.error("MySQL Error [Konfirmasi]:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Gagal memperbarui database status peminjaman."
        });
    }
});

// Query Tindakan Pengembalian
async function querySubmitTindakan(nopol, idMember, tglPeminjaman, totalDenda, idPegawaiAktif, fotoDepan, fotoBelakang, fotoKanan, fotoKiri) {
    const pool = getPool();
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const cleanDatePeminjaman = formatLocalDate(tglPeminjaman);
        const cleanDateKembali = formatLocalDate(new Date());

        const queryUpdatePeminjaman = `
            UPDATE PEMINJAMAN
            SET 
                TanggalKembali = ?,
                TotalDenda = ?
            WHERE Nopol = ?
            AND IDMember = ?
            AND TanggalPeminjaman = ?
            AND TanggalKembali IS NULL
        `;
        const [updateResult] = await connection.execute(queryUpdatePeminjaman, [
            cleanDateKembali,
            totalDenda,
            nopol,
            idMember,
            cleanDatePeminjaman
        ]);

        if (updateResult.affectedRows === 0) {
            throw new Error(`Transaksi aktif tidak ditemukan untuk Nopol ${nopol}, IDMember ${idMember}, Tanggal ${cleanDatePeminjaman}`);
        }

        const fotoArray = [
            { url: fotoDepan, desc: 'Foto Depan Sesudah Sewa' },
            { url: fotoBelakang, desc: 'Foto Belakang Sesudah Sewa' },
            { url: fotoKanan, desc: 'Foto Kanan Sesudah Sewa' },
            { url: fotoKiri, desc: 'Foto Kiri Sesudah Sewa' }
        ];

        const queryInsertFoto = `
            INSERT INTO FOTO (IDMember, IDPegawai, Nopol, Gambar, Kondisi, Deskripsi)
            VALUES (?, ?, ?, ?, ?, ?)
        `;

        for (let i = 0; i < fotoArray.length; i++) {
            if (fotoArray[i].url) {
                await connection.execute(queryInsertFoto, [
                    idMember,
                    idPegawaiAktif,
                    nopol,
                    fotoArray[i].url,
                    1,
                    fotoArray[i].desc
                ]);
            }
        }

        await connection.commit();
        return updateResult;
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

router.post('/tindakan', async (req, res) => {
    const {
        nopol,
        idMember,
        tglPeminjaman,
        totalDenda,
        fotoDepan,
        fotoBelakang,
        fotoKanan,
        fotoKiri
    } = req.body;

    const idPegawaiAktif = req.session.idUser;

    if (!idPegawaiAktif) {
        return res.status(401).json({ success: false, message: "Sesi habis, silakan login kembali." });
    }
    if (!nopol || !idMember || !tglPeminjaman) {
        return res.status(400).json({ success: false, message: "Parameter tidak lengkap." });
    }

    try {
        await querySubmitTindakan(
            nopol,
            parseInt(idMember, 10),
            tglPeminjaman,
            parseFloat(totalDenda) || 0,
            idPegawaiAktif,
            fotoDepan,
            fotoBelakang,
            fotoKanan,
            fotoKiri
        );

        return res.status(200).json({
            success: true,
            message: "Mobil berhasil dikembalikan dan denda dicatat!"
        });
    } catch (error) {
        console.error("MySQL Error [Tindakan]:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Gagal menyimpan data pengembalian ke database."
        });
    }
});

// Query Detail Foto
async function queryGetDetailFoto(nopol, idMember) {
    const pool = getPool();
    const [rows] = await pool.execute(`
        SELECT Gambar, Kondisi, Deskripsi 
        FROM FOTO
        WHERE Nopol = ? AND IDMember = ?
        ORDER BY Kondisi ASC, IDFoto ASC
    `, [nopol, idMember]);
    return rows;
}

router.get('/detail-foto', async (req, res) => {
    const { nopol, idMember } = req.query;
    const idPegawaiAktif = req.session.idUser;

    if (!idPegawaiAktif) {
        return res.status(401).json({ success: false, message: "Sesi habis, silakan login kembali." });
    }
    if (!nopol || !idMember) {
        return res.status(400).json({ success: false, message: "Parameter query (nopol/idMember) tidak lengkap." });
    }

    try {
        const daftarFoto = await queryGetDetailFoto(nopol, parseInt(idMember, 10));
        return res.status(200).json({ success: true, data: daftarFoto });
    } catch (error) {
        console.error("MySQL Error [Get Detail Foto]:", error);
        return res.status(500).json({
            success: false,
            message: "Gagal menarik data dokumentasi foto dari database."
        });
    }
});

module.exports = router;