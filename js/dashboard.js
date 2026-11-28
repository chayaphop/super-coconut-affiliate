let allLeads = [];
let leadsChartInstance = null;

// แปลงรหัสสถานะเป็นภาษาไทย
function formatLeadStatus(status) {
    const map = {
        'new': '<span class="badge badge-new">ใหม่</span>',
        'contacted': '<span class="badge badge-contacted">ติดต่อแล้ว</span>',
        'closed': '<span class="badge badge-closed">ปิดการขาย</span>'
    };
    return map[status] || status;
}

// วาดกราฟ Chart.js (รายวัน / รายเดือน)
function renderLeadsChart(leads, mode = 'daily') {
    const ctx = document.getElementById('leadsChart').getContext('2d');
    if (leadsChartInstance) {
        leadsChartInstance.destroy();
    }

    const labels = [];
    const counts = [];
    const now = new Date();

    if (mode === 'daily') {
        // ย้อนหลัง 7 วัน
        for (let i = 6; i >= 0; i--) {
            const d = new Date(now);
            d.setDate(now.getDate() - i);
            const dateStr = d.toISOString().split('T')[0];
            labels.push(d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' }));
            const count = leads.filter(l => l.created_at.startsWith(dateStr)).length;
            counts.push(count);
        }
    } else {
        // ย้อนหลัง 6 เดือน
        for (let i = 5; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            labels.push(d.toLocaleDateString('th-TH', { month: 'short', year: '2-digit' }));
            const count = leads.filter(l => l.created_at.startsWith(ym)).length;
            counts.push(count);
        }
    }

    leadsChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'จำนวน Lead',
                data: counts,
                backgroundColor: '#FACC15',
                borderColor: '#18181B',
                borderWidth: 1,
                borderRadius: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: { beginAtZero: true, ticks: { stepSize: 1 } }
            },
            plugins: {
                legend: { display: false }
            }
        }
    });
}

// แสดงผลตาราง Lead
function renderLeadsTable(leads) {
    const tbody = document.getElementById('leads-table-body');
    if (leads.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: #64748B;">ยังไม่มีข้อมูล Lead</td></tr>';
        return;
    }

    tbody.innerHTML = leads.map(lead => {
        const dateFormatted = new Date(lead.created_at).toLocaleString('th-TH', {
            dateStyle: 'short', timeStyle: 'short'
        });
        return `
            <tr>
                <td>${dateFormatted}</td>
                <td><strong>${lead.shop_name}</strong></td>
                <td>${lead.first_name} ${lead.last_name}</td>
                <td>${lead.shop_type} (${lead.province})</td>
                <td>${formatLeadStatus(lead.status)}</td>
            </tr>
        `;
    }).join('');
}

// กรองตาราง Lead ตามช่องค้นหาและสถานะ
function filterAndRenderLeads() {
    const keyword = document.getElementById('search-lead').value.toLowerCase();
    const statusFilter = document.getElementById('filter-status').value;

    const filtered = allLeads.filter(l => {
        const matchText = `${l.shop_name} ${l.first_name} ${l.last_name} ${l.province}`.toLowerCase().includes(keyword);
        const matchStatus = statusFilter === 'all' || l.status === statusFilter;
        return matchText && matchStatus;
    });

    renderLeadsTable(filtered);
}

document.addEventListener('DOMContentLoaded', async () => {
    // 1. ตรวจสอบการล็อกอิน
    const { data: { session } } = await supabaseClient.auth.getSession();
    if (!session) {
        window.location.href = 'login.html';
        return;
    }

    // ปุ่มออกจากระบบ
    document.getElementById('logout-btn').addEventListener('click', async () => {
        await supabaseClient.auth.signOut();
        window.location.href = 'login.html';
    });

    // 2. ดึงข้อมูลโปรไฟล์ Affiliate
    const { data: profile, error: profErr } = await supabaseClient
        .from('affiliates')
        .select('*')
        .eq('id', session.user.id)
        .single();

    if (profErr || !profile) {
        alert('ไม่พบข้อมูลโปรไฟล์ Affiliate');
        return;
    }

    document.getElementById('user-greeting').textContent = `สวัสดี, ${profile.first_name} (${profile.ref_code})`;
    if (profile.role === 'admin') {
        document.getElementById('admin-nav-link').classList.remove('hidden');
    }

    if (profile.status === 'suspended') {
        showAlert('status-banner', 'บัญชีของคุณถูกระงับการใช้งานชั่วคราว กรุณาติดต่อผู้ดูแลระบบ', 'error');
    }

    // 3. แสดงลิงก์แนะนำ + QR Code
    const refUrl = getReferralUrl(profile.ref_code);
    document.getElementById('dash-ref-code').textContent = profile.ref_code;
    document.getElementById('dash-ref-link').value = refUrl;
    renderQRCode('dash-qrcode', refUrl);

    document.getElementById('dash-copy-btn').addEventListener('click', () => {
        navigator.clipboard.writeText(refUrl);
        document.getElementById('dash-copy-btn').textContent = 'คัดลอกแล้ว!';
        setTimeout(() => document.getElementById('dash-copy-btn').textContent = 'คัดลอก', 2000);
    });

    document.getElementById('dash-download-qr').addEventListener('click', () => {
        downloadQRCode('dash-qrcode', `QR-${profile.ref_code}.png`);
    });

    // 4. เติมข้อมูลธนาคารเดิมที่มีอยู่
    document.getElementById('comm-rate-label').textContent = profile.commission_rate || 5;
    document.getElementById('bank_name').value = profile.bank_name || '';
    document.getElementById('bank_account_no').value = profile.bank_account_no || '';
    document.getElementById('bank_account_name').value = profile.bank_account_name || '';

    document.getElementById('bank-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const { error } = await supabaseClient
            .from('affiliates')
            .update({
                bank_name: document.getElementById('bank_name').value.trim(),
                bank_account_no: document.getElementById('bank_account_no').value.trim(),
                bank_account_name: document.getElementById('bank_account_name').value.trim()
            })
            .eq('id', profile.id);

        if (error) {
            showAlert('bank-alert', 'บันทึกไม่สำเร็จ: ' + error.message, 'error');
        } else {
            showAlert('bank-alert', 'อัปเดตข้อมูลบัญชีธนาคารเรียบร้อยแล้ว', 'success');
        }
    });

    // 5. ดึงจำนวนคลิกทั้งหมดของรหัสนี้
    const { count: clickCount } = await supabaseClient
        .from('clicks')
        .select('*', { count: 'exact', head: true })
        .eq('ref_code', profile.ref_code);

    // 6. ดึงรายการ Lead ทั้งหมดของรหัสนี้
    const { data: leads } = await supabaseClient
        .from('leads')
        .select('*')
        .eq('ref_code', profile.ref_code)
        .order('created_at', { ascending: false });

    allLeads = leads || [];
    const totalClicks = clickCount || 0;
    const totalLeads = allLeads.length;

    // คำนวณ Lead เดือนนี้
    const currentYM = new Date().toISOString().slice(0, 7);
    const monthLeads = allLeads.filter(l => l.created_at.startsWith(currentYM)).length;

    // คำนวณอัตราแปลง (Conversion Rate)
    const convRate = totalClicks > 0 ? ((totalLeads / totalClicks) * 100).toFixed(1) : '0.0';

    document.getElementById('stat-clicks').textContent = totalClicks.toLocaleString();
    document.getElementById('stat-leads').textContent = totalLeads.toLocaleString();
    document.getElementById('stat-month-leads').textContent = monthLeads.toLocaleString();
    document.getElementById('stat-conversion').textContent = `${convRate}%`;

    // แสดงกราฟและตาราง
    renderLeadsChart(allLeads, 'daily');
    renderLeadsTable(allLeads);

    // Event Listeners สำหรับเปลี่ยนโหมดกราฟและค้นหา
    document.getElementById('chart-mode').addEventListener('change', (e) => {
        renderLeadsChart(allLeads, e.target.value);
    });
    document.getElementById('search-lead').addEventListener('input', filterAndRenderLeads);
    document.getElementById('filter-status').addEventListener('change', filterAndRenderLeads);
});
