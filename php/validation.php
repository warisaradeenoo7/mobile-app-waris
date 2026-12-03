<?php
/**
 * php/validation.php
 * ไฟล์รวมฟังก์ชันตรวจสอบความถูกต้องของข้อมูลฝั่ง Server (Server-side Validation)
 * และฟังก์ชันป้องกัน XSS ด้วย htmlspecialchars สำหรับแสดงผลใน HTML
 *
 * หมายเหตุ: ใช้ Vanilla PHP เท่านั้น ไม่ใช้ Framework และยังไม่มีการเชื่อมต่อฐานข้อมูล MySQL
 */

/**
 * ป้องกัน XSS โดยแปลงอักขระพิเศษใน HTML เช่น < > " ' &
 * ต้องเรียกใช้ทุกครั้งก่อนนำข้อความที่ผู้ใช้กรอกไปแสดงใน HTML
 */
function e(string $value): string
{
    return htmlspecialchars($value, ENT_QUOTES, 'UTF-8');
}

/**
 * ดึงค่าข้อความจาก $_POST อย่างปลอดภัย พร้อมตัดช่องว่างหัว-ท้าย
 */
function get_post_string(array $source, string $key): string
{
    if (!isset($source[$key]) || is_array($source[$key])) {
        return '';
    }
    return trim((string) $source[$key]);
}

/**
 * นับความยาวข้อความภาษาไทย/UTF-8 อย่างถูกต้อง
 */
function str_len_utf8(string $value): int
{
    if (function_exists('mb_strlen')) {
        return mb_strlen($value, 'UTF-8');
    }
    return strlen($value);
}

/**
 * ตรวจสอบรูปแบบวันที่ YYYY-MM-DD
 */
function is_valid_date_ymd(string $date): bool
{
    if ($date === '') {
        return false;
    }
    $dt = DateTime::createFromFormat('Y-m-d', $date);
    return $dt !== false && $dt->format('Y-m-d') === $date;
}

/**
 * ตรวจสอบข้อมูลฟอร์มเข้าสู่ระบบ (Login)
 *
 * @return array{isValid: bool, errors: array<string, string>, clean: array<string, string>}
 */
function validate_login_form(array $post): array
{
    $errors = [];
    $identifier = get_post_string($post, 'identifier');
    $password = isset($post['password']) && !is_array($post['password']) ? (string) $post['password'] : '';

    if ($identifier === '') {
        $errors['identifier'] = 'กรุณากรอกอีเมลหรือรหัสนักเรียน/ผู้ใช้';
    }

    if (trim($password) === '') {
        $errors['password'] = 'กรุณากรอกรหัสผ่าน';
    }

    return [
        'isValid' => count($errors) === 0,
        'errors' => $errors,
        'clean' => [
            'identifier' => $identifier,
            'password' => $password,
        ],
    ];
}

/**
 * ตรวจสอบข้อมูลฟอร์มสมัครบัญชีผู้ใช้ (Register)
 *
 * @return array{isValid: bool, errors: array<string, string>, clean: array<string, string>}
 */
function validate_register_form(array $post): array
{
    $errors = [];
    $name = get_post_string($post, 'name');
    $studentId = get_post_string($post, 'student_id');
    $email = get_post_string($post, 'email');
    $password = isset($post['password']) && !is_array($post['password']) ? (string) $post['password'] : '';
    $confirmPassword = isset($post['confirm_password']) && !is_array($post['confirm_password']) ? (string) $post['confirm_password'] : '';

    if ($name === '') {
        $errors['name'] = 'กรุณากรอกชื่อ-นามสกุล';
    } elseif (str_len_utf8($name) < 3) {
        $errors['name'] = 'ชื่อ-นามสกุลต้องมีความยาวอย่างน้อย 3 ตัวอักษร';
    }

    if ($studentId === '') {
        $errors['student_id'] = 'กรุณากรอกรหัสนักเรียน/นักศึกษา';
    } elseif (!preg_match('/^[0-9a-zA-Z-]{4,15}$/', $studentId)) {
        $errors['student_id'] = 'รหัสนักเรียนต้องเป็นตัวเลขหรือตัวอักษร 4-15 หลัก';
    }

    if ($email === '') {
        $errors['email'] = 'กรุณากรอกอีเมล';
    } elseif (filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
        $errors['email'] = 'รูปแบบอีเมลไม่ถูกต้อง (เช่น example@school.ac.th)';
    }

    if ($password === '') {
        $errors['password'] = 'กรุณากรอกรหัสผ่าน';
    } elseif (str_len_utf8($password) < 6) {
        $errors['password'] = 'รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร';
    }

    if ($confirmPassword === '') {
        $errors['confirm_password'] = 'กรุณากรอกยืนยันรหัสผ่าน';
    } elseif ($password !== $confirmPassword) {
        $errors['confirm_password'] = 'รหัสผ่านทั้งสองช่องไม่ตรงกัน';
    }

    return [
        'isValid' => count($errors) === 0,
        'errors' => $errors,
        'clean' => [
            'name' => $name,
            'student_id' => $studentId,
            'email' => $email,
            'password' => $password,
            'confirm_password' => $confirmPassword,
        ],
    ];
}

/**
 * ตรวจสอบข้อมูลฟอร์มใบสมัครเข้าชมรม (Club Application)
 *
 * @return array{isValid: bool, errors: array<string, string>, clean: array<string, string>}
 */
function validate_apply_form(array $post): array
{
    $errors = [];
    $clubId = get_post_string($post, 'club_id');
    $clubName = get_post_string($post, 'club_name');
    $name = get_post_string($post, 'name');
    $studentId = get_post_string($post, 'student_id');
    $classLevel = get_post_string($post, 'class_level');
    $rawPhone = get_post_string($post, 'phone');
    $cleanPhone = preg_replace('/[^0-9]/', '', $rawPhone) ?? '';
    $email = get_post_string($post, 'email');
    $reason = get_post_string($post, 'reason');
    $termsAccepted = get_post_string($post, 'terms_accepted');

    if ($name === '') {
        $errors['name'] = 'กรุณากรอกชื่อ-นามสกุลผู้สมัคร';
    }

    if ($studentId === '') {
        $errors['student_id'] = 'กรุณากรอกรหัสนักเรียน/นักศึกษา';
    } elseif (!preg_match('/^[0-9a-zA-Z-]{4,15}$/', $studentId)) {
        $errors['student_id'] = 'รหัสนักเรียนต้องเป็นตัวเลขหรือตัวอักษร 4-15 หลัก';
    }

    if ($classLevel === '') {
        $errors['class_level'] = 'กรุณากรอกระดับชั้น/ห้อง (เช่น ม.5/2)';
    }

    if ($cleanPhone === '') {
        $errors['phone'] = 'กรุณากรอกเบอร์โทรศัพท์ติดต่อ';
    } elseif (!preg_match('/^0[0-9]{8,9}$/', $cleanPhone)) {
        $errors['phone'] = 'เบอร์โทรศัพท์ต้องเป็นตัวเลข 9-10 หลัก (เช่น 0812345678)';
    }

    if ($email === '') {
        $errors['email'] = 'กรุณากรอกอีเมลติดต่อ';
    } elseif (filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
        $errors['email'] = 'รูปแบบอีเมลไม่ถูกต้อง';
    }

    if ($reason === '') {
        $errors['reason'] = 'กรุณาระบุเหตุผลและความสนใจในการเข้าร่วมชมรม';
    } elseif (str_len_utf8($reason) < 15) {
        $errors['reason'] = 'กรุณาระบุเหตุผลอย่างน้อย 15 ตัวอักษรเพื่อประกอบการพิจารณา';
    }

    if (!in_array($termsAccepted, ['1', 'on', 'true'], true)) {
        $errors['terms_accepted'] = 'กรุณาทำเครื่องหมายยอมรับเงื่อนไขการสมัคร';
    }

    return [
        'isValid' => count($errors) === 0,
        'errors' => $errors,
        'clean' => [
            'club_id' => $clubId,
            'club_name' => $clubName !== '' ? $clubName : ($clubId !== '' ? $clubId : 'ไม่ได้ระบุชมรม'),
            'name' => $name,
            'student_id' => $studentId,
            'class_level' => $classLevel,
            'phone' => $rawPhone,
            'email' => $email,
            'reason' => $reason,
            'terms_accepted' => $termsAccepted,
        ],
    ];
}

/**
 * ตรวจสอบข้อมูลฟอร์มแก้ไขข้อมูลติดต่อ / แก้ไขข้อมูลสมาชิก
 *
 * @return array{isValid: bool, errors: array<string, string>, clean: array<string, string>}
 */
function validate_profile_form(array $post): array
{
    $errors = [];
    $rawPhone = get_post_string($post, 'phone');
    $cleanPhone = preg_replace('/[^0-9]/', '', $rawPhone) ?? '';
    $email = get_post_string($post, 'email');
    $classLevel = get_post_string($post, 'class_level');

    if ($cleanPhone === '') {
        $errors['phone'] = 'กรุณากรอกเบอร์โทรศัพท์';
    } elseif (!preg_match('/^0[0-9]{8,9}$/', $cleanPhone)) {
        $errors['phone'] = 'เบอร์โทรศัพท์ต้องเป็นตัวเลข 9-10 หลัก';
    }

    if ($email === '') {
        $errors['email'] = 'กรุณากรอกอีเมล';
    } elseif (filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
        $errors['email'] = 'รูปแบบอีเมลไม่ถูกต้อง';
    }

    if ($classLevel === '') {
        $errors['class_level'] = 'กรุณากรอกระดับชั้น/ห้อง';
    }

    return [
        'isValid' => count($errors) === 0,
        'errors' => $errors,
        'clean' => [
            'phone' => $rawPhone,
            'email' => $email,
            'class_level' => $classLevel,
            'student_id' => get_post_string($post, 'student_id'),
            'student_name' => get_post_string($post, 'student_name'),
        ],
    ];
}

/**
 * ตรวจสอบข้อมูลฟอร์มตั้งค่าช่วงเวลาและโควตาการรับสมัคร (FR-11)
 *
 * @return array{isValid: bool, errors: array<string, string>, clean: array<string, string>}
 */
function validate_club_settings_form(array $post): array
{
    $errors = [];
    $clubId = get_post_string($post, 'club_id');
    $clubName = get_post_string($post, 'club_name');
    $startDate = get_post_string($post, 'start_date');
    $endDate = get_post_string($post, 'end_date');
    $quotaRaw = get_post_string($post, 'quota');
    $status = get_post_string($post, 'status');

    if ($clubId === '') {
        $errors['club_id'] = 'กรุณาเลือกชมรมที่ต้องการตั้งค่า';
    }

    if (!is_valid_date_ymd($startDate)) {
        $errors['start_date'] = 'กรุณาระบุวันเริ่มต้นรับสมัครให้ถูกต้อง';
    }

    if (!is_valid_date_ymd($endDate)) {
        $errors['end_date'] = 'กรุณาระบุวันสิ้นสุดรับสมัครให้ถูกต้อง';
    } elseif (is_valid_date_ymd($startDate) && $startDate > $endDate) {
        $errors['end_date'] = 'วันสิ้นสุดต้องไม่น้อยกว่าวันเริ่มต้น';
    }

    $quota = filter_var($quotaRaw, FILTER_VALIDATE_INT);
    if ($quota === false || $quota <= 0 || $quota > 500) {
        $errors['quota'] = 'จำนวนสมาชิกสูงสุดต้องเป็นตัวเลขระหว่าง 1 ถึง 500';
    }

    if (!in_array($status, ['open', 'closed'], true)) {
        $errors['status'] = 'สถานะการรับสมัครไม่ถูกต้อง';
    }

    return [
        'isValid' => count($errors) === 0,
        'errors' => $errors,
        'clean' => [
            'club_id' => $clubId,
            'club_name' => $clubName !== '' ? $clubName : $clubId,
            'start_date' => $startDate,
            'end_date' => $endDate,
            'quota' => $quota !== false ? (string) $quota : $quotaRaw,
            'status' => $status,
        ],
    ];
}
