// รายชื่อ 77 จังหวัดของประเทศไทย
const THAI_PROVINCES = [
    "กรุงเทพมหานคร", "กระบี่", "กาญจนบุรี", "กาฬสินธุ์", "กำแพงเพชร", "ขอนแก่น", "จันทบุรี",
    "ฉะเชิงเทรา", "ชลบุรี", "ชัยนาท", "ชัยภูมิ", "ชุมพร", "เชียงราย", "เชียงใหม่", "ตรัง",
    "ตราด", "ตาก", "นครนายก", "นครปฐม", "นครพนม", "นครราชสีมา", "นครศรีธรรมราช", "นครสวรรค์",
    "นนทบุรี", "นราธิวาส", "น่าน", "บึงกาฬ", "บุรีรัมย์", "ปทุมธานี", "ประจวบคีรีขันธ์",
    "ปราจีนบุรี", "ปัตตานี", "พระนครศรีอยุธยา", "พะเยา", "พังงา", "พัทลุง", "พิจิตร",
    "พิษณุโลก", "เพชรบุรี", "เพชรบูรณ์", "แพร่", "ภูเก็ต", "มหาสารคาม", "มุกดาหาร", "แม่ฮ่องสอน",
    "ยโสธร", "ยะลา", "ร้อยเอ็ด", "ระนอง", "ระยอง", "ราชบุรี", "ลพบุรี", "ลำปาง", "ลำพูน",
    "เลย", "ศรีสะเกษ", "สกลนคร", "สงขลา", "สตูล", "สมุทรปราการ", "สมุทรสงคราม", "สมุทรสาคร",
    "สระแก้ว", "สระบุรี", "สิงห์บุรี", "สุโขทัย", "สุพรรณบุรี", "สุราษฎร์ธานี", "สุรินทร์",
    "หนองคาย", "หนองบัวลำภู", "อ่างทอง", "อำนาจเจริญ", "อุดรธานี", "อุตรดิตถ์", "อุทัยธานี", "อุบลราชธานี"
];

// บันทึกค่า Cookie และ LocalStorage 30 วัน
function saveRefCode(refCode) {
    const cleanCode = refCode.trim();
    if (!cleanCode) return;

    const expiryTime = Date.now() + (APP_CONFIG.REF_COOKIE_DAYS * 24 * 60 * 60 * 1000);
    const data = { code: cleanCode, expires: expiryTime };

    localStorage.setItem('sc_affiliate_ref', JSON.stringify(data));
    document.cookie = `sc_affiliate_ref=${encodeURIComponent(cleanCode)}; max-age=${APP_CONFIG.REF_COOKIE_DAYS * 86400}; path=/; SameSite=Lax`;
}

// ดึงรหัสผู้แนะนำที่ยังไม่หมดอายุ
function getSavedRefCode() {
    // 1. เช็กจาก localStorage ก่อน
    const raw = localStorage.getItem('sc_affiliate_ref');
    if (raw) {
        try {
            const parsed = JSON.parse(raw);
            if (parsed.expires > Date.now() && parsed.code) {
                return parsed.code;
            } else {
                localStorage.removeItem('sc_affiliate_ref');
            }
        } catch (e) {}
    }

    // 2. เช็กจาก Cookie สำรอง
    const match = document.cookie.match(new RegExp('(^| )sc_affiliate_ref=([^;]+)'));
    if (match) return decodeURIComponent(match[2]);

    return null;
}

// ทำงานทันทีเมื่อโหลดหน้า Landing Page
document.addEventListener('DOMContentLoaded', async () => {
    // เติมรายชื่อจังหวัดลงใน Dropdown
    const provinceSelect = document.getElementById('province');
    if (provinceSelect) {
        THAI_PROVINCES.forEach(prov => {
            const opt = document.createElement('option');
            opt.value = prov;
            opt.textContent = prov;
            provinceSelect.appendChild(opt);
        });
    }

    // เปิด/ปิดช่องเลือกประเภทอาหาร ตามประเภทร้านค้า
    const shopTypeSelect = document.getElementById('shop_type');
    const foodTypeSelect = document.getElementById('food_type');
    if (shopTypeSelect && foodTypeSelect) {
        shopTypeSelect.addEventListener('change', () => {
            if (shopTypeSelect.value === 'ร้านอาหาร / คาเฟ่') {
                foodTypeSelect.disabled = false;
            } else {
                foodTypeSelect.value = '';
                foodTypeSelect.disabled = true;
            }
        });
    }

    // ตรวจสอบพารามิเตอร์ ?ref= บน URL
    const urlParams = new URLSearchParams(window.location.search);
    const refFromUrl = urlParams.get('ref');

    if (refFromUrl) {
        saveRefCode(refFromUrl);
        // นับคลิก (ป้องกันการนับซ้ำใน session เดียวกันหากกด Refresh หน้าเว็บ)
        const sessionKey = `clicked_${refFromUrl}`;
        if (!sessionStorage.getItem(sessionKey)) {
            sessionStorage.setItem(sessionKey, '1');
            await supabaseClient.rpc('record_click', {
                p_ref_code: refFromUrl.trim(),
                p_user_agent: navigator.userAgent
            });
        }
    }

    // แสดงรหัสผู้แนะนำให้เห็นเล็กๆ ด้านบนฟอร์ม (ถ้ามี)
    const activeRef = getSavedRefCode();
    if (activeRef) {
        const refBadge = document.getElementById('ref-badge');
        const displayRef = document.getElementById('display-ref-code');
        if (refBadge && displayRef) {
            displayRef.textContent = activeRef;
            refBadge.style.display = 'block';
        }
    }

    // จัดการเมื่อกดส่งฟอร์ม Lead
    const leadForm = document.getElementById('lead-form');
    if (leadForm) {
        leadForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = document.getElementById('submit-btn');
            btn.disabled = true;
            btn.textContent = 'กำลังส่งข้อมูล...';

            const payload = {
                p_ref_code: getSavedRefCode() || '',
                p_first_name: document.getElementById('first_name').value.trim(),
                p_last_name: document.getElementById('last_name').value.trim(),
                p_phone: document.getElementById('phone').value.trim(),
                p_line_id: document.getElementById('line_id').value.trim(),
                p_shop_name: document.getElementById('shop_name').value.trim(),
                p_shop_type: document.getElementById('shop_type').value,
                p_food_type: document.getElementById('food_type').value,
                p_province: document.getElementById('province').value,
                p_notes: document.getElementById('notes').value.trim()
            };

            const { data, error } = await supabaseClient.rpc('submit_lead', payload);

            btn.disabled = false;
            btn.textContent = 'ส่งรายละเอียด ↗';

            if (error) {
                showAlert('form-alert', 'เกิดข้อผิดพลาดในการส่งข้อมูล: ' + error.message, 'error');
                return;
            }

            if (data && data.success) {
                showAlert('form-alert', data.message, 'success');
                leadForm.reset();
                foodTypeSelect.disabled = true;
            } else {
                showAlert('form-alert', data?.message || 'ไม่สามารถส่งข้อมูลได้', 'error');
            }
        });
    }
});
