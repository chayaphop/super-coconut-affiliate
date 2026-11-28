// ฟังก์ชันสุ่มรหัส Affiliate 6 หลัก (ตัวอักษรพิมพ์ใหญ่+เล็ก+ตัวเลข คล้าย VOROy5 ในภาพ)
function generateRefCode(length = 6) {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
    let result = '';
    for (let i = 0; i < length; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
}

document.addEventListener('DOMContentLoaded', () => {
    // 1. จัดการหน้าลงทะเบียน (register.html)
    const registerForm = document.getElementById('register-form');
    if (registerForm) {
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = document.getElementById('reg-btn');
            btn.disabled = true;
            btn.textContent = 'กำลังสร้างบัญชี...';

            const email = document.getElementById('reg_email').value.trim();
            const password = document.getElementById('reg_password').value;
            const firstName = document.getElementById('reg_first_name').value.trim();
            const lastName = document.getElementById('reg_last_name').value.trim();
            const nickname = document.getElementById('reg_nickname').value.trim();
            const phone = document.getElementById('reg_phone').value.trim();
            const lineId = document.getElementById('reg_line_id').value.trim();
            const businessType = document.getElementById('reg_business_type').value;

            // สมัครสมาชิกผ่าน Supabase Auth
            const { data: authData, error: authError } = await supabaseClient.auth.signUp({
                email,
                password
            });

            if (authError) {
                btn.disabled = false;
                btn.textContent = 'สมัครสมาชิกและรับลิงก์แนะนำทันที';
                showAlert('reg-alert', 'สมัครสมาชิกไม่สำเร็จ: ' + authError.message, 'error');
                return;
            }

            const userId = authData.user?.id;
            if (!userId) {
                btn.disabled = false;
                showAlert('reg-alert', 'กรุณาตรวจสอบอีเมลเพื่อยืนยันการสมัคร หรือปิด Confirm Email ใน Supabase', 'error');
                return;
            }

            // สุ่มรหัสแนะนำและบันทึกลงตาราง affiliates (ลองสุ่มใหม่หากรหัสซ้ำ)
            let refCode = '';
            let inserted = false;
            for (let attempt = 0; attempt < 5; attempt++) {
                refCode = generateRefCode(6);
                const { error: dbError } = await supabaseClient.from('affiliates').insert([{
                    id: userId,
                    ref_code: refCode,
                    first_name: firstName,
                    last_name: lastName,
                    nickname: nickname,
                    email: email,
                    phone: phone,
                    line_id: lineId,
                    business_type: businessType
                }]);

                if (!dbError) {
                    inserted = true;
                    break;
                }
            }

            if (!inserted) {
                btn.disabled = false;
                showAlert('reg-alert', 'ไม่สามารถสร้างรหัสแนะนำได้ กรุณาลองใหม่อีกครั้ง', 'error');
                return;
            }

            // แสดงผลลัพธ์ลิงก์และ QR Code ทันที
            const fullRefUrl = getReferralUrl(refCode);
            document.getElementById('register-card').classList.add('hidden');
            document.getElementById('success-card').classList.remove('hidden');
            document.getElementById('created-ref-code').textContent = refCode;
            document.getElementById('created-ref-link').value = fullRefUrl;

            renderQRCode('reg-qrcode', fullRefUrl);

            // ปุ่มคัดลอกลิงก์
            document.getElementById('copy-link-btn').addEventListener('click', () => {
                navigator.clipboard.writeText(fullRefUrl);
                document.getElementById('copy-link-btn').textContent = 'คัดลอกแล้ว!';
                setTimeout(() => {
                    document.getElementById('copy-link-btn').textContent = 'คัดลอกลิงก์';
                }, 2000);
            });

            // ปุ่มดาวน์โหลด QR Code (PNG)
            document.getElementById('download-qr-btn').addEventListener('click', () => {
                downloadQRCode('reg-qrcode', `QR-${refCode}.png`);
            });
        });
    }

    // 2. จัดการหน้าเข้าสู่ระบบ (login.html)
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = document.getElementById('login-btn');
            btn.disabled = true;
            btn.textContent = 'กำลังตรวจสอบ...';

            const email = document.getElementById('login_email').value.trim();
            const password = document.getElementById('login_password').value;

            const { data, error } = await supabaseClient.auth.signInWithPassword({
                email,
                password
            });

            if (error) {
                btn.disabled = false;
                btn.textContent = 'เข้าสู่ระบบ';
                showAlert('login-alert', 'อีเมลหรือรหัสผ่านไม่ถูกต้อง', 'error');
                return;
            }

            // ตรวจสอบสิทธิ์ว่าเป็น Admin หรือ Affiliate ทั่วไป
            const { data: profile } = await supabaseClient
                .from('affiliates')
                .select('role, status')
                .eq('id', data.user.id)
                .single();

            if (profile?.role === 'admin') {
                window.location.href = 'admin.html';
            } else {
                window.location.href = 'dashboard.html';
            }
        });
    }
});
