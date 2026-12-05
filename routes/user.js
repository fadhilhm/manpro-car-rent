const express = require('express');
const router = express.Router();
const { getPool } = require('../config/db');

function requireAuth(req, res, next) {
    if (!req.session || !req.session.idUser) {
        return res.status(401).json({
            success: false,
            message: 'Sesi telah berakhir atau Anda belum login.'
        });
    }
    next();
}

router.get('/profile', requireAuth, async (req, res) => {
    const { idUser, role } = req.session;
    const pool = getPool();

    try {
        if (role === 'member') {
            const query = `
                SELECT 
                    u.IDUser,
                    u.Nama,
                    DATE_FORMAT(u.TanggalLahir, '%Y-%m-%d') AS TanggalLahir,
                    u.JenisKelamin,
                    u.AlamatEmail,
                    u.NomorTelp,
                    m.NoSIM
                FROM \`USER\` u
                INNER JOIN MEMBER m ON u.IDUser = m.IDUser
                WHERE u.IDUser = ?
            `;
            const [rows] = await pool.execute(query, [idUser]);

            if (rows.length === 0) {
                return res.status(404).json({ success: false, message: 'Data member tidak ditemukan.' });
            }

            return res.status(200).json({
                success: true,
                role: 'member',
                profile: rows[0]
            });

        } else if (role === 'pegawai') {
            const query = `
                SELECT 
                    u.IDUser,
                    u.Nama,
                    DATE_FORMAT(u.TanggalLahir, '%Y-%m-%d') AS TanggalLahir,
                    u.JenisKelamin,
                    u.AlamatEmail,
                    u.NomorTelp,
                    p.IDCabang,
                    c.NamaCabang
                FROM \`USER\` u
                INNER JOIN PEGAWAI p ON u.IDUser = p.IDUser
                INNER JOIN CABANG c ON p.IDCabang = c.IDCabang
                WHERE u.IDUser = ?
            `;
            const [rows] = await pool.execute(query, [idUser]);

            if (rows.length === 0) {
                return res.status(404).json({ success: false, message: 'Data pegawai tidak ditemukan.' });
            }

            const [cabangList] = await pool.execute(
                'SELECT IDCabang, NamaCabang FROM CABANG ORDER BY NamaCabang ASC'
            );

            return res.status(200).json({
                success: true,
                role: 'pegawai',
                profile: rows[0],
                cabangList
            });
        }

        return res.status(400).json({ success: false, message: 'Role pengguna tidak valid.' });
    } catch (error) {
        console.error('Error GET /api/user/profile:', error);
        return res.status(500).json({ success: false, message: 'Gagal mengambil data profil.' });
    }
});

router.put('/profile', requireAuth, async (req, res) => {
    const { idUser, role } = req.session;
    const {
        nama,
        tanggalLahir,
        jenisKelamin,
        alamatEmail,
        nomorTelp,
        noSIM,          
        idCabang,       
        passwordLama,   
        passwordBaru    
    } = req.body;

    if (!nama || !tanggalLahir || !jenisKelamin || !alamatEmail || !nomorTelp) {
        return res.status(400).json({
            success: false,
            message: 'Nama, tanggal lahir, jenis kelamin, email, dan nomor telepon wajib diisi.'
        });
    }

    if (role === 'member' && !noSIM) {
        return res.status(400).json({
            success: false,
            message: 'Nomor SIM wajib diisi untuk member.'
        });
    }

    const pool = getPool();
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [emailCheck] = await connection.execute(
            'SELECT IDUser FROM `USER` WHERE AlamatEmail = ? AND IDUser != ?',
            [alamatEmail, idUser]
        );
        if (emailCheck.length > 0) {
            await connection.rollback();
            return res.status(409).json({
                success: false,
                message: 'Alamat email sudah digunakan oleh akun lain.'
            });
        }

        if (passwordBaru && passwordBaru.trim() !== '') {
            if (!passwordLama) {
                await connection.rollback();
                return res.status(400).json({
                    success: false,
                    message: 'Masukkan password lama untuk mengubah password.'
                });
            }

            const [userRows] = await connection.execute(
                'SELECT UserPassword FROM `USER` WHERE IDUser = ?',
                [idUser]
            );

            if (userRows.length === 0 || userRows[0].UserPassword !== passwordLama) {
                await connection.rollback();
                return res.status(400).json({
                    success: false,
                    message: 'Password lama tidak sesuai.'
                });
            }

            await connection.execute(
                `UPDATE \`USER\`
                 SET Nama = ?, TanggalLahir = ?, JenisKelamin = ?, AlamatEmail = ?, NomorTelp = ?, UserPassword = ?
                 WHERE IDUser = ?`,
                [nama, tanggalLahir, jenisKelamin, alamatEmail, nomorTelp, passwordBaru, idUser]
            );
        } else {
            await connection.execute(
                `UPDATE \`USER\`
                 SET Nama = ?, TanggalLahir = ?, JenisKelamin = ?, AlamatEmail = ?, NomorTelp = ?
                 WHERE IDUser = ?`,
                [nama, tanggalLahir, jenisKelamin, alamatEmail, nomorTelp, idUser]
            );
        }

        if (role === 'member') {
            await connection.execute(
                'UPDATE MEMBER SET NoSIM = ? WHERE IDUser = ?',
                [noSIM, idUser]
            );
        } else if (role === 'pegawai' && idCabang) {
            await connection.execute(
                'UPDATE PEGAWAI SET IDCabang = ? WHERE IDUser = ?',
                [idCabang, idUser]
            );
        }

        await connection.commit();

        req.session.nama = nama;
        if (role === 'pegawai' && idCabang) {
            req.session.idCabang = Number(idCabang);
        }

        req.session.save((err) => {
            if (err) {
                console.error('Gagal memperbarui session:', err);
            }
            return res.status(200).json({
                success: true,
                message: 'Data profil berhasil diperbarui!'
            });
        });

    } catch (error) {
        await connection.rollback();
        console.error('Error PUT /api/user/profile:', error);
        return res.status(500).json({
            success: false,
            message: 'Terjadi kesalahan saat menyimpan perubahan profil.'
        });
    } finally {
        connection.release();
    }
});

module.exports = router;