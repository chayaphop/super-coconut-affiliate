// =========================================================================
// ไฟล์ตั้งค่าระบบ (นำค่าจาก Supabase มาใส่ตรงนี้)
// =========================================================================
const APP_CONFIG = {
    // 1. นำ URL จากหน้า Data API และ Publishable key จากหน้า API Keys ของ Supabase มาใส่
    SUPABASE_URL: 'https://vjkrsulvkgaomfzbnvdf.supabase.co',
    SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZqa3JzdWx2a2dhb21memJudmRmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU3NzE0OTgsImV4cCI6MjExMTM0NzQ5OH0.aDicvejXgUmedPMbE8REhXe2KvCCvZTNpt6IEeu8UCg',

    // 2. ตั้งค่าแบรนด์
    BRAND_NAME: 'Super Coconut',
    // หากมีลิงก์รูปโลโก้ ให้ใส่ URL แทนค่าว่าง เช่น 'https://example.com/logo.png'
    LOGO_URL: '', 

    // 3. จำนวนวันที่จดจำรหัสผู้แนะนำ (ค่าเริ่มต้น 30 วัน)
    REF_COOKIE_DAYS: 30
};

// สร้างตัวเชื่อมต่อ Supabase Client (ใช้ได้ทุกหน้า)
const supabaseClient = window.supabase.createClient(
    APP_CONFIG.SUPABASE_URL,
    APP_CONFIG.SUPABASE_ANON_KEY
);

// ฟังก์ชันช่วยเหลือสำหรับสร้างลิงก์แนะนำให้ชี้ไปยังหน้าแรก (index.html) เสมอ
function getReferralUrl(refCode) {
    const url = new URL(window.location.href);
    // ตัดชื่อไฟล์ท้าย URL ออกให้เหลือระดับโฟลเดอร์โปรเจกต์
    const basePath = url.pathname.substring(0, url.pathname.lastIndexOf('/') + 1);
    return `${url.origin}${basePath}index.html?ref=${encodeURIComponent(refCode)}`;
}

// ฟังก์ชันสร้าง QR Code และดาวน์โหลดเป็นไฟล์ PNG
function renderQRCode(containerId, textUrl) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';
    new QRCode(container, {
        text: textUrl,
        width: 180,
        height: 180,
        colorDark: '#18181B',
        colorLight: '#FFFFFF',
        correctLevel: QRCode.CorrectLevel.H
    });
}

function downloadQRCode(containerId, filename = 'super-coconut-qr.png') {
    const container = document.getElementById(containerId);
    const canvas = container.querySelector('canvas');
    const img = container.querySelector('img');
    
    let dataUrl = '';
    if (canvas) {
        dataUrl = canvas.toDataURL('image/png');
    } else if (img && img.src) {
        dataUrl = img.src;
    }

    if (dataUrl) {
        const link = document.createElement('a');
        link.href = dataUrl;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
}

// ฟังก์ชันแสดงข้อความแจ้งเตือน
function showAlert(elementId, message, type = 'success') {
    const el = document.getElementById(elementId);
    if (!el) return;
    el.textContent = message;
    el.className = `alert alert-${type}`;
    el.style.display = 'block';
    el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
