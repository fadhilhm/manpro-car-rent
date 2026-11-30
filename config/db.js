const mysql = require('mysql2/promise');

const dbConfig = {
    host: 'localhost',
    user: 'adminTester',
    password: 'admin1234',
    database: 'CarRentalDB',
    port: 3307,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
};

let pool;

async function connectMySQL() {
    try {
        console.log("Connecting to MySQL...");
        pool = mysql.createPool(dbConfig);

        // Test connection on startup
        const connection = await pool.getConnection();
        connection.release();

        console.log("Connected to MySQL!");
        return pool;
    } catch (error) {
        console.error("Database connection failed :(\n", error);
        throw error;
    }
}

function getPool() {
    if (!pool) throw new Error("Database not connected :(");
    return pool;
}

module.exports = { connectMySQL, getPool };