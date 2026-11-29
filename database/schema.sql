CREATE DATABASE IF NOT EXISTS dw_car_rental
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE dw_car_rental;

CREATE TABLE IF NOT EXISTS cabang (
    id_cabang INT AUTO_INCREMENT PRIMARY KEY,
    nama_cabang VARCHAR(100) NOT NULL,
    alamat_cabang TEXT NOT NULL,
    no_telepon VARCHAR(20) NOT NULL,
    status_aktif ENUM('aktif', 'nonaktif') NOT NULL DEFAULT 'aktif'
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS admin (
    id_admin INT AUTO_INCREMENT PRIMARY KEY,
    nama_admin VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS pegawai (
    id_pegawai INT AUTO_INCREMENT PRIMARY KEY,
    id_cabang INT NOT NULL,
    nama_pegawai VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    no_telepon VARCHAR(20) NOT NULL,
    status_aktif ENUM('aktif', 'nonaktif') NOT NULL DEFAULT 'aktif',
    CONSTRAINT fk_pegawai_cabang
    FOREIGN KEY (id_cabang) REFERENCES cabang(id_cabang)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
) ENGINE=InnoDB;


-- 4. Tabel Pelanggan (Member)
CREATE TABLE IF NOT EXISTS pelanggan (
    id_pelanggan INT AUTO_INCREMENT PRIMARY KEY,
    verified_by_admin_id INT NULL,
    nik VARCHAR(20) NOT NULL UNIQUE,
    no_sim VARCHAR(25) UNIQUE NULL,
    nama_lengkap VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    no_telepon VARCHAR(20) NOT NULL,
    alamat TEXT NOT NULL,
    status_verifikasi ENUM('pending', 'verified', 'rejected') NOT NULL DEFAULT 'pending',
    tanggal_verifikasi DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_pelanggan_admin
        FOREIGN KEY (verified_by_admin_id) REFERENCES admin(id_admin)
        ON UPDATE CASCADE
        ON DELETE SET NULL
) ENGINE=InnoDB;
