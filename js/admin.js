let adminAffiliates = [];
let adminLeads = [];
let adminClicks = [];

// ฟังก์ชันดาวน์โหลดไฟล์ CSV รองรับภาษาไทย (ใส่ BOM UTF-8)
function downloadCSV(filename, rows) {
    const csvContent = '\uFEFF' + rows.map(e => 
        e.map(cell => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')
    ).join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// อนุมัติหรือระงับ Affiliate
async function toggleAffiliateStatus(id, currentStatus) {
    const newStatus = currentStatus === 'active' ? 'suspended' : 'active';
    const confirmMsg = newStatus === 'suspended' 
        ? 'ยืนยันการระงับการใช้งาน Affiliate รายนี้?' 
        : 'ยืนยันการเปิดใช้งาน Affiliate รายนี้?';

    if (!confirm(confirmMsg)) return;

    const { error } = await supabaseClient
        .from('affiliates')
        .update({ status: newStatus })
        .eq('id', id);

    if (error) {
        alert('เกิดข้อผิดพลาด: ' + error.message);
    } else {
        loadAdminData();
    }
}

// เปลี่ยนสถานะ Lead (ใหม่ / ติดต่อแล้ว / ปิดการขาย)
async function updateLeadStatus(leadId, newStatus) {
    const { error } = await supabaseClient
        .from('leads')
        .update({ status: newStatus })
        .eq('id', leadId);

    if (error) {
        alert('อัปเดตสถานะไม่สำเร็จ: ' + error.message);
    } else {
        loadAdminData();
    }
}

async function loadAdminData() {
    // ดึงข้อมูลทั้งหมดพร้อมกัน
    const [affRes, leadsRes, clicksRes] = await Promise.all([
        supabaseClient.from('affiliates').select('*').order('created_at', { ascending: false }),
        supabaseClient.from('leads').select('*').order('created_at', { ascending: false }),
        supabaseClient.from('clicks').select('ref_code')
    ]);

    adminAffiliates = affRes.data || [];
    adminLeads = leadsRes.data || [];
    adminClicks = clicksRes.data || [];

    // อัปเดตการ์ดสรุป
    document.getElementById('adm-total-aff').textContent = adminAffiliates.length;
    document.getElementById('adm-total-clicks').textContent = adminClicks.length;
    document.getElementById('adm-total-leads').textContent = adminLeads.length;
    document.getElementById('adm-closed-leads').textContent = adminLeads.filter(l => l.status === 'closed').length;

    // 1. วาดตาราง Affiliate
    const affTbody = document.getElementById('admin-aff-tbody');
    affTbody.innerHTML = adminAffiliates.map(aff => {
        const clicks = adminClicks.filter(c => c.ref_code === aff.ref_code).length;
        const leads = adminLeads.filter(l => l.ref_code === aff.ref_code).length;
        const conv = clicks > 0 ? ((leads / clicks) * 100).toFixed(1) : '0.0';

        const statusBadge = aff.status === 'active'
            ? '<span class="badge badge-active">ใช้งาน</span>'
            : '<span class="badge badge-suspended">ระงับ</span>';

        const actionBtn = aff.status === 'active'
            ? `<button onclick="toggleAffiliateStatus('${aff.id}', 'active')" class="btn btn-danger btn-sm">ระงับ</button>`
            : `<button onclick="toggleAffiliateStatus('${aff.id}', 'suspended')" class="btn btn-success btn-sm">อนุมัติ</button>`;

        const bankInfo = aff.bank_name ? `${aff.bank_name} (${aff.bank_account_no})` : '-';

        return `
            <tr>
                <td><strong>${aff.ref_code}</strong></td>
                <td>${aff.first_name} ${aff.last_name} ${aff.nickname ? `(${aff.nickname})` : ''}</td>
                <td>${aff.phone} ${aff.line_id ? `/ ${aff.line_id}` : ''}</td>
                <td>${clicks}</td>
                <td>${leads}</td>
                <td>${conv}%</td>
                <td>${bankInfo}</td>
                <td>${statusBadge}</td>
                <td>${actionBtn}</td>
            </tr>
        `;
    }).join('');

    // 2. วาดตาราง Lead ทั้งหมด
    const leadsTbody = document.getElementById('admin-leads-tbody');
    leadsTbody.innerHTML = adminLeads.map(lead => {
        const dateStr = new Date(lead.created_at).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' });
        return `
            <tr>
                <td>${dateStr}</td>
                <td><strong>${lead.ref_code || 'Direct'}</strong></td>
                <td>${lead.shop_name}</td>
                <td>${lead.first_name} ${lead.last_name}<br><small>${lead.phone}</small></td>
                <td>${lead.shop_type}<br><small>${lead.province}</small></td>
                <td style="max-width: 200px; white-space: normal;">${lead.notes || '-'}</td>
                <td>
                    <select onchange="updateLeadStatus('${lead.id}', this.value)" style="padding: 0.35rem; font-size: 0.85rem;">
                        <option value="new" ${lead.status === 'new' ? 'selected' : ''}>ใหม่</option>
                        <option value="contacted" ${lead.status === 'contacted' ? 'selected' : ''}>ติดต่อแล้ว</option>
                        <option value="closed" ${lead.status === 'closed' ? 'selected' : ''}>ปิดการขาย</option>
                    </select>
                </td>
            </tr>
        `;
    }).join('');
}

document.addEventListener('DOMContentLoaded', async () => {
    // ตรวจสอบสิทธิ์ Admin
    const { data: { session } } = await supabaseClient.auth.getSession();
    if (!session) {
        window.location.href = 'login.html';
        return;
    }

    const { data: profile } = await supabaseClient
        .from('affiliates')
        .select('role')
        .eq('id', session.user.id)
        .single();

    if (profile?.role !== 'admin') {
        alert('คุณไม่มีสิทธิ์เข้าถึงหน้านี้');
        window.location.href = 'dashboard.html';
        return;
    }

    document.getElementById('admin-logout-btn').addEventListener('click', async () => {
        await supabaseClient.auth.signOut();
        window.location.href = 'login.html';
    });

    await loadAdminData();

    // Export Affiliate CSV
    document.getElementById('export-aff-csv').addEventListener('click', () => {
        const header = ['รหัสแนะนำ', 'ชื่อ', 'นามสกุล', 'ชื่อเล่น', 'อีเมล', 'เบอร์โทร', 'LINE ID', 'คลิก', 'Lead', 'ธนาคาร', 'เลขบัญชี', 'ชื่อบัญชี', 'สถานะ'];
        const rows = adminAffiliates.map(a => {
            const clicks = adminClicks.filter(c => c.ref_code === a.ref_code).length;
            const leads = adminLeads.filter(l => l.ref_code === a.ref_code).length;
            return [a.ref_code, a.first_name, a.last_name, a.nickname, a.email, a.phone, a.line_id, clicks, leads, a.bank_name, a.bank_account_no, a.bank_account_name, a.status];
        });
        downloadCSV('super-coconut-affiliates.csv', [header, ...rows]);
    });

    // Export Leads CSV
    document.getElementById('export-leads-csv').addEventListener('click', () => {
        const header = ['วันเวลา', 'รหัสผู้แนะนำ', 'ชื่อร้านค้า', 'ชื่อ', 'นามสกุล', 'เบอร์โทร', 'LINE ID', 'ประเภทร้านค้า', 'ประเภทอาหาร', 'จังหวัด', 'รายละเอียด', 'สถานะ'];
        const rows = adminLeads.map(l => [
            new Date(l.created_at).toLocaleString('th-TH'),
            l.ref_code || 'Direct', l.shop_name, l.first_name, l.last_name,
            l.phone, l.line_id, l.shop_type, l.food_type, l.province, l.notes, l.status
        ]);
        downloadCSV('super-coconut-leads.csv', [header, ...rows]);
    });
});
