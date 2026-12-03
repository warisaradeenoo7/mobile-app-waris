<?php
/**
 * php/process-form.php
 * ตัวรับและประมวลผลข้อมูลจาก Form ฝั่ง Server (Vanilla PHP Form Handler)
 *
 * หน้าที่หลัก:
 * 1. รับข้อมูลด้วยเมธอด POST ($_POST)
 * 2. ตรวจสอบความถูกต้องของข้อมูลฝั่ง Server (Server-side Validation)
 * 3. ป้องกัน XSS ด้วย htmlspecialchars() ผ่านฟังก์ชัน e() ก่อนแสดงผล HTML
 * 4. ส่งผลลัพธ์กลับได้ 2 รูปแบบ:
 *    - JSON (เมื่อเรียกผ่าน fetch() จากหน้าเว็บหลัก)
 *    - หน้าเว็บ HTML (เมื่อกดส่งฟอร์มตรงมายัง PHP หรือเปิดดูผลลัพธ์โดยตรง)
 *
 * ข้อกำหนดสำคัญ: ยังไม่มีการเชื่อมต่อ MySQL หรือฐานข้อมูลจริง
 * ข้อมูลที่ส่งมาจะถูกตรวจสอบและแสดงผลชั่วคราวในรอบคำขอ (Request) นี้เท่านั้น
 */

declare(strict_types=1);

date_default_timezone_set('Asia/Bangkok');

require_once __DIR__ . '/validation.php';

/**
 * ตรวจสอบว่าฝั่ง Client ต้องการผลลัพธ์แบบ JSON หรือ HTML
 */
function wants_json_response(): bool
{
    $mode = get_post_string($_POST, 'response_mode');
    if ($mode === 'json') {
        return true;
    }
    $accept = $_SERVER['HTTP_ACCEPT'] ?? '';
    return stripos($accept, 'application/json') !== false;
}

/**
 * สร้างบล็อก HTML สรุปข้อมูลที่ผู้ใช้ส่งมา (ทุกค่าผ่าน htmlspecialchars แล้ว)
 *
 * @param array<int, array{label: string, value: string}> $fields
 */
function build_summary_html(string $formTitle, array $fields, string $processedAt): string
{
    $rowsHtml = '';
    foreach ($fields as $item) {
        $label = e($item['label']);
        $value = e($item['value']);
        $rowsHtml .= '<div class="confirm-detail-row">'
            . '<span>' . $label . ':</span>'
            . '<strong>' . nl2br($value, false) . '</strong>'
            . '</div>';
    }

    return '<div class="php-summary-box">'
        . '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">'
        . '<strong style="font-size:13.5px;color:#0F172A;">🖥️ ผลตรวจจาก PHP Server: ' . e($formTitle) . '</strong>'
        . '<span class="badge badge-approved" style="font-size:10.5px;">✓ ผ่านการตรวจฝั่ง Server</span>'
        . '</div>'
        . '<div class="confirm-detail-list" style="font-size:12.5px;">' . $rowsHtml . '</div>'
        . '<div style="margin-top:8px;font-size:11.5px;color:#64748B;">'
        . 'เวลาประมวลผลบน Server: ' . e($processedAt)
        . '</div>'
        . '<div class="mock-notice-box" style="margin-top:10px;margin-bottom:0;">'
        . '<svg viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/></svg>'
        . '<div style="font-size:11.5px;">'
        . '<strong>หมายเหตุ:</strong> ข้อมูลถูกส่งมายัง PHP เพื่อตรวจสอบและแสดงผลเท่านั้น <strong>ยังไม่ได้บันทึกลงฐานข้อมูลจริง</strong> (ไม่มี MySQL)'
        . '</div>'
        . '</div>'
        . '</div>';
}

/**
 * แสดงหน้า HTML เต็มรูปแบบเมื่อส่งฟอร์มตรงมายังไฟล์ PHP นี้
 *
 * @param array<string, string> $errors
 * @param array<int, array{label: string, value: string}> $fields
 */
function render_html_page(
    string $pageTitle,
    bool $isSuccess,
    string $message,
    array $errors,
    string $summaryHtml,
    string $processedAt
): void {
    header('Content-Type: text/html; charset=UTF-8');
    ?>
<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title><?= e($pageTitle) ?> - ระบบสมัครสมาชิกชมรม (PHP)</title>
  <link rel="stylesheet" href="../css/style.css">
  <link rel="stylesheet" href="../css/components.css">
  <link rel="stylesheet" href="../css/responsive.css">
</head>
<body class="mode-mobile">
  <div class="prototype-banner">
    <span class="prototype-badge">PHP HANDLER</span>
    <span><strong>โหมดประมวลผลฝั่ง Server (Vanilla PHP):</strong> ตรวจสอบและแสดงผลข้อมูลจากฟอร์มชั่วคราว ยังไม่มีการเชื่อมต่อฐานข้อมูล MySQL</span>
  </div>

  <div class="app-container" style="padding: 18px 16px 32px;">
    <div class="page-header" style="margin-bottom: 14px;">
      <h2 class="page-title"><?= e($pageTitle) ?></h2>
      <p class="page-subtitle">ผลลัพธ์การรับและตรวจสอบข้อมูลจาก <code>php/process-form.php</code></p>
    </div>

    <div class="card" style="margin-bottom: 14px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;">
        <span style="font-weight:700;font-size:14px;">สถานะการตรวจสอบฝั่ง Server</span>
        <?php if ($isSuccess): ?>
          <span class="badge badge-approved">✓ ข้อมูลถูกต้อง</span>
        <?php else: ?>
          <span class="badge badge-rejected">✕ พบข้อผิดพลาด</span>
        <?php endif; ?>
      </div>
      <p style="font-size:13.5px;color:var(--text-main);line-height:1.5;"><?= e($message) ?></p>
      <p style="font-size:12px;color:var(--text-muted);margin-top:6px;">เวลาประมวลผล: <?= e($processedAt) ?></p>
    </div>

    <?php if (count($errors) > 0): ?>
      <div class="card" style="border-left: 4px solid var(--accent-red); margin-bottom: 14px;">
        <h3 style="font-size:14px;font-weight:700;color:var(--accent-red);margin-bottom:8px;">รายการข้อมูลที่ต้องแก้ไข</h3>
        <ul style="padding-left:18px;font-size:13px;color:var(--text-main);display:flex;flex-direction:column;gap:4px;">
          <?php foreach ($errors as $field => $errorMsg): ?>
            <li><strong><?= e((string) $field) ?>:</strong> <?= e($errorMsg) ?></li>
          <?php endforeach; ?>
        </ul>
      </div>
    <?php endif; ?>

    <?php if ($summaryHtml !== ''): ?>
      <div class="card" style="margin-bottom: 16px;">
        <?= $summaryHtml ?>
      </div>
    <?php endif; ?>

    <a href="../index.html" class="btn btn-primary btn-full" style="border-radius:9999px;background:#EE5253;border-color:#EE5253;">
      ← กลับไปหน้าระบบสมัครสมาชิกชมรม
    </a>
  </div>
</body>
</html>
    <?php
}

// ============================================================================
// จุดเริ่มต้นการประมวลผลคำขอ (Request Entry Point)
// ============================================================================

$processedAt = date('Y-m-d H:i:s');

// ป้องกันการเปิดไฟล์ตรงๆ ด้วยเมธอด GET โดยไม่ส่งฟอร์ม
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    $msg = 'กรุณาส่งข้อมูลผ่านแบบฟอร์ม (HTTP POST) จากหน้า index.html เพื่อทดสอบตัวรับข้อมูล PHP';
    if (wants_json_response()) {
        http_response_code(405);
        header('Content-Type: application/json; charset=UTF-8');
        echo json_encode([
            'success' => false,
            'message' => $msg,
            'errors' => [],
            'processed_at' => $processedAt,
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    http_response_code(405);
    render_html_page('ไม่รองรับเมธอด GET', false, $msg, [], '', $processedAt);
    exit;
}

$formType = get_post_string($_POST, 'form_type');
$formTitle = 'แบบฟอร์มระบบชมรม';
$validation = [
    'isValid' => false,
    'errors' => ['form_type' => 'ไม่พบประเภทฟอร์มที่รองรับ'],
    'clean' => [],
];
$displayFields = [];

switch ($formType) {
    case 'login':
        $formTitle = 'เข้าสู่ระบบ (Login)';
        $validation = validate_login_form($_POST);
        $clean = $validation['clean'];
        $displayFields = [
            ['label' => 'อีเมล / รหัสนักเรียน', 'value' => $clean['identifier']],
            ['label' => 'รหัสผ่าน', 'value' => $clean['password'] !== '' ? '•••••••• (ซ่อนรหัสผ่านเพื่อความปลอดภัย)' : '-'],
        ];
        break;

    case 'register':
        $formTitle = 'สมัครบัญชีผู้ใช้ (Register)';
        $validation = validate_register_form($_POST);
        $clean = $validation['clean'];
        $displayFields = [
            ['label' => 'ชื่อ - สกุล', 'value' => $clean['name']],
            ['label' => 'รหัสนักเรียน - นักศึกษา', 'value' => $clean['student_id']],
            ['label' => 'อีเมล', 'value' => $clean['email']],
            ['label' => 'รหัสผ่าน', 'value' => '•••••••• (ผ่านการตรวจความยาวแล้ว ไม่แสดงข้อความจริง)'],
        ];
        break;

    case 'apply':
        $formTitle = 'ใบสมัครเข้าชมรม (Club Application)';
        $validation = validate_apply_form($_POST);
        $clean = $validation['clean'];
        $displayFields = [
            ['label' => 'ชมรมที่สมัคร', 'value' => $clean['club_name']],
            ['label' => 'ชื่อ - นามสกุล', 'value' => $clean['name']],
            ['label' => 'รหัสนักเรียน', 'value' => $clean['student_id']],
            ['label' => 'ระดับชั้น / ห้อง', 'value' => $clean['class_level']],
            ['label' => 'เบอร์โทรศัพท์', 'value' => $clean['phone']],
            ['label' => 'อีเมล', 'value' => $clean['email']],
            ['label' => 'เหตุผลในการสมัคร', 'value' => $clean['reason']],
            ['label' => 'การยอมรับเงื่อนไข', 'value' => in_array($clean['terms_accepted'], ['1', 'on', 'true'], true) ? 'ยอมรับเงื่อนไขแล้ว' : 'ยังไม่ยอมรับ'],
        ];
        break;

    case 'edit_profile':
        $formTitle = 'แก้ไขข้อมูลส่วนตัว (Edit Profile)';
        $validation = validate_profile_form($_POST);
        $clean = $validation['clean'];
        $displayFields = [
            ['label' => 'เบอร์โทรศัพท์ติดต่อ', 'value' => $clean['phone']],
            ['label' => 'อีเมล', 'value' => $clean['email']],
            ['label' => 'ระดับชั้น / ห้อง', 'value' => $clean['class_level']],
        ];
        break;

    case 'admin_edit_member':
        $formTitle = 'ผู้ดูแลแก้ไขข้อมูลสมาชิก (Admin Edit Member)';
        $validation = validate_profile_form($_POST);
        $clean = $validation['clean'];
        $displayFields = [
            ['label' => 'ชื่อสมาชิก', 'value' => $clean['student_name'] !== '' ? $clean['student_name'] : '-'],
            ['label' => 'รหัสนักเรียน', 'value' => $clean['student_id'] !== '' ? $clean['student_id'] : '-'],
            ['label' => 'เบอร์โทรศัพท์ติดต่อ', 'value' => $clean['phone']],
            ['label' => 'อีเมล', 'value' => $clean['email']],
            ['label' => 'ระดับชั้น / ห้อง', 'value' => $clean['class_level']],
        ];
        break;

    case 'club_settings':
        $formTitle = 'ตั้งค่าการรับสมัครชมรม (Club Settings)';
        $validation = validate_club_settings_form($_POST);
        $clean = $validation['clean'];
        $statusLabel = $clean['status'] === 'open' ? 'เปิดรับสมัคร' : 'ปิดรับสมัคร';
        $displayFields = [
            ['label' => 'ชมรม', 'value' => $clean['club_name']],
            ['label' => 'วันเริ่มต้นรับสมัคร', 'value' => $clean['start_date']],
            ['label' => 'วันสิ้นสุดรับสมัคร', 'value' => $clean['end_date']],
            ['label' => 'จำนวนสมาชิกสูงสุด', 'value' => $clean['quota'] . ' คน'],
            ['label' => 'สถานะที่ตั้งค่า', 'value' => $statusLabel],
        ];
        break;

    default:
        $validation = [
            'isValid' => false,
            'errors' => ['form_type' => 'ไม่รู้จักประเภทฟอร์ม: ' . ($formType !== '' ? $formType : '(ว่าง)')],
            'clean' => [],
        ];
        break;
}

$isSuccess = (bool) $validation['isValid'];
$errors = $validation['errors'];
$summaryHtml = $isSuccess ? build_summary_html($formTitle, $displayFields, $processedAt) : '';

$responseMessage = $isSuccess
    ? 'PHP ตรวจสอบข้อมูลเรียบร้อยแล้ว (ข้อมูลถูกแสดงผลชั่วคราว ไม่ได้บันทึกลงฐานข้อมูลจริง)'
    : 'ข้อมูลบางส่วนไม่ผ่านการตรวจสอบฝั่ง Server กรุณาตรวจสอบและกรอกใหม่อีกครั้ง';

if (wants_json_response()) {
    if (!$isSuccess) {
        http_response_code(422);
    }
    header('Content-Type: application/json; charset=UTF-8');

    // แปลงค่าที่จะส่งกลับสำหรับแสดงผลด้วย htmlspecialchars ด้วยเช่นกัน
    $escapedFields = array_map(static function (array $item): array {
        return [
            'label' => e($item['label']),
            'value' => e($item['value']),
        ];
    }, $displayFields);

    echo json_encode([
        'success' => $isSuccess,
        'form_type' => $formType,
        'form_title' => $formTitle,
        'message' => $responseMessage,
        'errors' => $errors,
        'received_fields' => $escapedFields,
        'summary_html' => $summaryHtml,
        'processed_at' => $processedAt,
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

if (!$isSuccess) {
    http_response_code(422);
}
render_html_page($formTitle, $isSuccess, $responseMessage, $errors, $summaryHtml, $processedAt);
