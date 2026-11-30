const express = require('express');
const router = express.Router();
const { getPool } = require('../config/db');

// validasi akun dalam login
async function verifyUserLogin(emailInput, passwordInput) {
    const pool = getPool();

    const queryText = `
        SELECT IDUser, Nama, AlamatEmail, UserPassword, \`Role\`
        FROM \`USER\`
        WHERE AlamatEmail = ? AND UserPassword = ?
    `;

    const [rows] = await pool.execute(queryText, [emailInput, passwordInput]);
    return rows;
}

async function getIDCabangPegawai(idUser) {
    const pool = getPool();

    const query = `
        SELECT IDCabang
        FROM PEGAWAI
        WHERE IDUser = ?
    `;

    const [rows] = await pool.execute(query, [idUser]);
    return rows;
}

// masukkan data member ke dalam db
async function executeUserRegistration(userData) {
    const { nama, jenisKelamin, tanggalLahir, email, phone, noSIM, password } = userData;
    const pool = getPool();
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const userQuery = `
            INSERT INTO \`USER\` (Nama, TanggalLahir, JenisKelamin, AlamatEmail, UserPassword, NomorTelp, \`Role\`)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `;
        const [userResult] = await connection.execute(userQuery, [
            nama,
            tanggalLahir,
            jenisKelamin,
            email,
            password,
            phone,
            0
        ]);

        const newUserID = userResult.insertId;

        await connection.execute(
            'INSERT INTO MEMBER (IDUser, NoSIM) VALUES (?, ?)',
            [newUserID, noSIM]
        );

        await connection.commit();
        return true;
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

// register
router.post('/register', async (req, res) => {
    try {
        await executeUserRegistration(req.body);
        return res.status(201).json({ message: 'Registration Success!' });
    } catch (error) {
        console.error('Registration Error Context:', error);
        return res.status(500).json({ message: 'Registration Failed...' });
    }
});

// login
router.post('/login', async (req, res) => {
    const { emailInput, passwordInput } = req.body;

    if (!emailInput || !passwordInput) {
        return res.status(400).json({ success: false, message: 'Email atau password kosong.' });
    }

    try {
        const records = await verifyUserLogin(emailInput, passwordInput);
        if (records.length === 0) {
            return res.status(401).json({ success: false, message: 'Email atau password salah.' });
        }

        const user = records[0];
        const roleValue = Buffer.isBuffer(user.Role) ? user.Role[0] : Number(user.Role);
        const userRole = roleValue === 0 ? 'member' : 'pegawai';

        req.session.idUser = user.IDUser;
        req.session.role = userRole;
        req.session.nama = user.Nama;

        if (userRole === 'pegawai') {
            const cabangRows = await getIDCabangPegawai(user.IDUser);
            req.session.idCabang = cabangRows[0]?.IDCabang || '-';
        } else {
            req.session.idCabang = '-';
        }

        req.session.save((err) => {
            if (err) {
                console.error("Gagal mengunci session di RAM:", err);
                return res.status(500).json({ success: false, message: 'Gagal menginisialisasi sesi login.' });
            }

            return res.status(200).json({
                success: true,
                message: `Login berhasil! Selamat datang kembali, ${user.Nama}.`,
                redirectUrl: userRole === 'pegawai' ? 'dashboard-pegawai' : 'dashboard-member',
                user: { id: user.IDUser, name: user.Nama, role: userRole }
            });
        });
    } catch (error) {
        console.error('Login Error:', error);
        return res.status(500).json({ success: false, message: 'Internal server error.' });
    }
});

// logout
router.post('/logout', (req, res) => {
    console.log("=== PROSES LOGOUT ===");
    console.log("Isi req.session saat ini:", req.session);

    if (req.session !== undefined && typeof req.session.destroy === 'function') {
        req.session.destroy((err) => {
            if (err) {
                console.error("Gagal menghancurkan session di RAM server:", err);
                return res.status(500).json({
                    success: false,
                    message: "Error internal server."
                });
            }

            res.clearCookie('connect.sid', { path: '/' });
            console.log("Sesi berhasil dihancurkan & cookie dibersihkan.");
            return res.status(200).json({
                success: true,
                message: "Logout berhasil"
            });
        });
    } else {
        console.log("Sesi memang sudah tidak aktif dari awal.");
        res.clearCookie('connect.sid', { path: '/' });
        return res.status(200).json({
            success: true,
            message: "Tidak ada session aktif yang perlu dihapus."
        });
    }
});

module.exports = router;