const express = require('express');
const router = express.Router();
const path = require('path');
const { getPool } = require('../config/db');
const { formatToRupiah } = require('../js/api');

router.use(express.urlencoded({ extended: true }));

// cek apakah pegawai
const cekPegawai = (req, res, next) => {
    if (!req.session.role || req.session.role !== 'pegawai') {
        return res.status(403).json({
            success: false,
            message: 'Akses ditolak. Hanya pegawai yang boleh menambahkan data Mobil!'
        });
    }

    next();
};

// mengambil data mobil
router.get('/get-data-mobil', async (req, res) => {
    try {
        const pool = getPool();

        const [rows] = await pool.execute(`
            SELECT 
                M.Nopol, 
                M.IDCabang,
                MK.NamaMerek, 
                T.NamaTipe, 
                T.Kapasitas, 
                M.HargaSewaMobil, 
                M.TahunPembuatan, 
                M.isActive,
                M.updatedAt,
                M.version,
                C.NamaCabang, 
                C.NamaJalan,
                C.AlamatEmail,
                C.NoTelp,
                CASE 
                    WHEN EXISTS (
                        SELECT 1 FROM PEMINJAMAN P 
                        WHERE P.Nopol = M.Nopol AND P.TanggalKembali IS NULL
                    ) THEN 0 
                    ELSE 1 
                END AS isAvailable
            FROM MOBIL M
            JOIN MEREK_MOBIL MK ON M.IDMerek = MK.IDMerek
            JOIN TIPE_MOBIL T ON M.IDTipe = T.IDTipe 
            JOIN CABANG C ON M.IDCabang = C.IDCabang
            WHERE M.isActive = 1
        `);

        return res.json(rows);
    } catch (error) {
        console.error(error);
        return res.status(500).send("Gagal mengambil data mobil");
    }
});

// booking mobil dari katalog member
router.post('/booking-mobil', async (req, res) => {
    if (!req.session.idUser || req.session.role !== 'member') {
        return res.status(401).json({
            success: false,
            message: 'Silakan login sebagai member terlebih dahulu.'
        });
    }

    const { nopol, tanggalMulai, tanggalKembali, totalBiaya } = req.body;

    if (!nopol || !tanggalMulai || !tanggalKembali || !totalBiaya) {
        return res.status(400).json({
            success: false,
            message: 'Data booking tidak lengkap.'
        });
    }

    try {
        const pool = getPool();

        // Pastikan mobil tidak sedang dipinjam
        const [cekPinjam] = await pool.execute(
            'SELECT IDPinjam FROM PEMINJAMAN WHERE Nopol = ? AND TanggalKembali IS NULL',
            [nopol]
        );

        if (cekPinjam.length > 0) {
            return res.status(409).json({
                success: false,
                message: 'Maaf, mobil ini baru saja dibooking oleh pengguna lain.'
            });
        }

        // IDPegawai = 5 (SISTEM AUTOMATION) untuk status Menunggu Verifikasi
        await pool.execute(
            `INSERT INTO PEMINJAMAN 
                (IDMember, Nopol, IDPegawai, TanggalPeminjaman, TanggalKembali, TanggalBatasPengembalian, TotalBiaya, TotalDenda)
            VALUES 
                (?, ?, 5, ?, NULL, ?, ?, 0)`,
            [req.session.idUser, nopol, tanggalMulai, tanggalKembali, Number(totalBiaya)]
        );

        return res.status(201).json({
            success: true,
            message: 'Booking berhasil dibuat! Menunggu verifikasi pegawai.'
        });
    } catch (error) {
        console.error('Error booking mobil:', error);
        return res.status(500).json({
            success: false,
            message: 'Terjadi kesalahan pada server saat memproses booking.'
        });
    }
});

// menambahkan data mobil yang baru
router.post('/add-data-mobil', cekPegawai, async (req, res) => {
    const { nopol, tipe, merek, kapasitas, tahunPembuatan, hargaSewa } = req.body;

    const idCabangPegawai = req.session.idCabang;
    console.log(idCabangPegawai);

    if (idCabangPegawai === '-') {
        return res.status(403).json({
            success: false,
            message: 'Anda tidak memiliki hak akses pegawai untuk menambahkan data mobil.'
        });
    }

    const pool = getPool();
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        // cari id merek dulu
        const [resIDMerek] = await connection.execute(
            'SELECT IDMerek FROM MEREK_MOBIL WHERE NamaMerek = ?',
            [merek]
        );

        let idMerekFinal;
        if (resIDMerek.length === 0) {
            const [resInsIDMerek] = await connection.execute(
                'INSERT INTO MEREK_MOBIL (NamaMerek) VALUES (?)',
                [merek]
            );
            idMerekFinal = resInsIDMerek.insertId;
        } else {
            idMerekFinal = resIDMerek[0].IDMerek;
        }

        // cari id tipe dulu
        const [resIDTipe] = await connection.execute(
            'SELECT IDTipe FROM TIPE_MOBIL WHERE NamaTipe = ? AND Kapasitas = ?',
            [tipe, parseInt(kapasitas, 10)]
        );

        let idTipeFinal;
        if (resIDTipe.length === 0) {
            const [resInsTipe] = await connection.execute(
                'INSERT INTO TIPE_MOBIL (NamaTipe, Kapasitas) VALUES (?, ?)',
                [tipe, parseInt(kapasitas, 10)]
            );
            idTipeFinal = resInsTipe.insertId;
        } else {
            idTipeFinal = resIDTipe[0].IDTipe;
        }

        const hargaSewaClean = String(hargaSewa).replace(/\./g, '');

        const queryDataMobil = `
            INSERT INTO MOBIL (Nopol, IDTipe, IDMerek, HargaSewaMobil, TahunPembuatan, IDCabang)
            VALUES (?, ?, ?, ?, ?, ?)
        `;

        await connection.execute(queryDataMobil, [
            nopol,
            idTipeFinal,
            idMerekFinal,
            parseFloat(hargaSewaClean),
            parseInt(tahunPembuatan, 10),
            parseInt(idCabangPegawai, 10)
        ]);

        await connection.commit();

        return res.status(201).json({
            success: true,
            message: 'Mobil baru sukses didaftarkan di cabang Anda!'
        });
    } catch (error) {
        await connection.rollback();
        console.error(error);
        return res.status(500).json({
            success: false,
            message: error.message
        });
    } finally {
        connection.release();
    }
});

// delete mobil
router.delete('/delete-mobil/:nopol', async (req, res) => {
    const nopol = req.params.nopol;
    const version = req.query.version;
    console.log(nopol, version);

    const pool = getPool();
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const query = `
            UPDATE MOBIL
            SET isActive = 0,
                updatedAt = NOW(),
                version = version + 1
            WHERE Nopol = ? AND version = ?
        `;

        const [result] = await connection.execute(query, [
            nopol,
            parseInt(version, 10)
        ]);

        if (result.affectedRows === 0) {
            await connection.rollback();
            return res.status(409).json({
                success: false,
                message: 'bad request'
            });
        }

        await connection.commit();

        return res.status(200).json({
            success: true,
            message: 'Berhasil'
        });
    } catch (error) {
        await connection.rollback();
        console.error(error);
        return res.status(500).json({ message: 'internal problem' });
    } finally {
        connection.release();
    }
});

// update mobil
router.put('/update-data-mobil', async (req, res) => {
    const { nopol, merek, tipe, kapasitas, tahunPembuatan, hargaSewa, version } = req.body;
    console.log(req.body);

    const pool = getPool();
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        // cek apakah idmerek sudah ada
        const [resMerek] = await connection.execute(
            'SELECT IDMerek FROM MEREK_MOBIL WHERE NamaMerek = ?',
            [merek]
        );

        let idMerekFinal;
        if (resMerek.length === 0) {
            const [insMerek] = await connection.execute(
                'INSERT INTO MEREK_MOBIL (NamaMerek) VALUES (?)',
                [merek]
            );
            idMerekFinal = insMerek.insertId;
        } else {
            idMerekFinal = resMerek[0].IDMerek;
        }

        // cek apakah idtipe sudah ada
        const [resTipe] = await connection.execute(
            'SELECT IDTipe FROM TIPE_MOBIL WHERE NamaTipe = ? AND Kapasitas = ?',
            [tipe, parseInt(kapasitas, 10)]
        );

        let idTipeFinal;
        if (resTipe.length === 0) {
            const [insTipe] = await connection.execute(
                'INSERT INTO TIPE_MOBIL (NamaTipe, Kapasitas) VALUES (?, ?)',
                [tipe, parseInt(kapasitas, 10)]
            );
            idTipeFinal = insTipe.insertId;
        } else {
            idTipeFinal = resTipe[0].IDTipe;
        }

        const hargaSewaClean = String(hargaSewa).replace(/\./g, '');

        const queryUpdate = `
            UPDATE MOBIL
            SET 
                IDMerek = ?,
                IDTipe = ?,
                HargaSewaMobil = ?,
                TahunPembuatan = ?,
                updatedAt = NOW(),
                version = version + 1
            WHERE 
                Nopol = ? 
                AND version = ?
        `;

        const [result] = await connection.execute(queryUpdate, [
            idMerekFinal,
            idTipeFinal,
            parseFloat(hargaSewaClean),
            parseInt(tahunPembuatan, 10),
            nopol,
            parseInt(version, 10)
        ]);

        if (result.affectedRows === 0) {
            await connection.rollback();
            return res.status(409).json({ success: false, message: 'Conflict, gagal update' });
        }

        await connection.commit();

        return res.status(200).json({ success: true, message: 'Berhasil di update' });
    } catch (error) {
        await connection.rollback();
        console.error(error);
        return res.status(500).json({ success: false, message: 'Internal Error.' });
    } finally {
        connection.release();
    }
});

router.get('/cabang', async (req, res) => {
    try {
        const pool = getPool();
        const [rows] = await pool.execute(
            'SELECT IDCabang, NamaCabang, NamaJalan, AlamatEmail, NoTelp FROM CABANG ORDER BY IDCabang ASC'
        );

        return res.status(200).json({
            success: true,
            data: rows
        });
    } catch (error) {
        console.error('Error GET /api/mobil/cabang:', error);
        return res.status(500).json({
            success: false,
            message: 'Gagal mengambil daftar cabang.'
        });
    }
});

module.exports = router;