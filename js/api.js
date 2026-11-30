export function formatToRupiah(money) {
    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: '0'
    }).format(money);
};

export function formatToTanggalID(date) {
    return new Date(date).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
    });
}

/**
 * Destroy Session Saat Logout
 */

export async function logoutUser() {
    try {
        const response = await fetch('/api/logout', {
            method: 'POST'
        });

        if (!response.ok) {
            throw new Error(`Gagal destroy session. Status: ${response.status}`);
        }

        return response;
    } catch (error) {
        console.error("Error pada Scripts/api.js (logoutUser): ", error);
        throw error;
    }
}
