/**
 * validation.js - การตรวจสอบความถูกต้องของแบบฟอร์ม (Form Validation)
 * ออกแบบตาม NFR-02 และ NFR-04: ตรวจสอบช่องที่จำเป็น รูปแบบอีเมล ข้อมูลซ้ำ และแสดงข้อความเตือนชัดเจน
 */

const FormValidator = {
  // กฎการตรวจสอบรูปแบบ
  patterns: {
    email: /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
    phone: /^0[0-9]{8,9}$/, // รองรับเบอร์มือถือไทย 10 หลัก หรือเบอร์บ้าน 9 หลัก
    studentId: /^[0-9a-zA-Z-]{4,15}$/
  },

  // ล้างข้อผิดพลาดในอินพุต
  clearError(inputElement, errorElement) {
    if (inputElement) {
      inputElement.classList.remove("input-error");
    }
    if (errorElement) {
      errorElement.textContent = "";
      errorElement.style.display = "";
      errorElement.classList.remove("visible", "show");
    }
  },

  // แสดงข้อผิดพลาดที่อินพุต
  showError(inputElement, errorElement, message) {
    if (inputElement) {
      inputElement.classList.add("input-error");
    }
    if (errorElement) {
      errorElement.textContent = message;
      errorElement.style.display = "";
      errorElement.classList.add("visible");
    }
  },

  // ตรวจสอบแบบฟอร์มเข้าสู่ระบบ (หน้าจอ 1)
  validateLogin(identifier, password) {
    const errors = {};
    if (!identifier || !identifier.trim()) {
      errors.identifier = "กรุณากรอกอีเมลหรือรหัสนักเรียน/ผู้ใช้";
    }
    if (!password || !password.trim()) {
      errors.password = "กรุณากรอกรหัสผ่าน";
    }
    return {
      isValid: Object.keys(errors).length === 0,
      errors
    };
  },

  // ตรวจสอบแบบฟอร์มสมัครบัญชีผู้ใช้ (หน้าจอ 2)
  validateRegister({ name, studentId, email, password, confirmPassword }) {
    const errors = {};

    // 1. ตรวจสอบชื่อ-นามสกุล
    if (!name || !name.trim()) {
      errors.name = "กรุณากรอกชื่อ-นามสกุล";
    } else if (name.trim().length < 3) {
      errors.name = "ชื่อ-นามสกุลต้องมีความยาวอย่างน้อย 3 ตัวอักษร";
    }

    // 2. ตรวจสอบรหัสนักเรียน/นักศึกษา
    if (!studentId || !studentId.trim()) {
      errors.studentId = "กรุณากรอกรหัสนักเรียน/นักศึกษา";
    } else if (!this.patterns.studentId.test(studentId.trim())) {
      errors.studentId = "รหัสนักเรียนต้องเป็นตัวเลขหรือตัวอักษร 4-15 หลัก";
    }

    // 3. ตรวจสอบอีเมล
    if (!email || !email.trim()) {
      errors.email = "กรุณากรอกอีเมล";
    } else if (!this.patterns.email.test(email.trim())) {
      errors.email = "รูปแบบอีเมลไม่ถูกต้อง (เช่น example@school.ac.th)";
    }

    // 4. ตรวจสอบรหัสผ่าน
    if (!password) {
      errors.password = "กรุณากรอกรหัสผ่าน";
    } else if (password.length < 6) {
      errors.password = "รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร";
    }

    // 5. ตรวจสอบยืนยันรหัสผ่าน
    if (!confirmPassword) {
      errors.confirmPassword = "กรุณากรอกยืนยันรหัสผ่าน";
    } else if (password !== confirmPassword) {
      errors.confirmPassword = "รหัสผ่านทั้งสองช่องไม่ตรงกัน";
    }

    return {
      isValid: Object.keys(errors).length === 0,
      errors
    };
  },

  // ตรวจสอบแบบฟอร์มใบสมัครชมรม (หน้าจอ 5)
  validateApplication({ name, studentId, classLevel, phone, email, reason }) {
    const errors = {};

    if (!name || !name.trim()) {
      errors.name = "กรุณากรอกชื่อ-นามสกุลผู้สมัคร";
    }

    if (!studentId || !studentId.trim()) {
      errors.studentId = "กรุณากรอกรหัสนักเรียน/นักศึกษา";
    }

    if (!classLevel || !classLevel.trim()) {
      errors.classLevel = "กรุณากรอกระดับชั้น/ห้อง (เช่น ม.5/2)";
    }

    const cleanPhone = (phone || "").replace(/[^0-9]/g, "");
    if (!cleanPhone) {
      errors.phone = "กรุณากรอกเบอร์โทรศัพท์ติดต่อ";
    } else if (!this.patterns.phone.test(cleanPhone)) {
      errors.phone = "เบอร์โทรศัพท์ต้องเป็นตัวเลข 9-10 หลัก (เช่น 0812345678)";
    }

    if (!email || !email.trim()) {
      errors.email = "กรุณากรอกอีเมลติดต่อ";
    } else if (!this.patterns.email.test(email.trim())) {
      errors.email = "รูปแบบอีเมลไม่ถูกต้อง";
    }

    if (!reason || !reason.trim()) {
      errors.reason = "กรุณาระบุเหตุผลและความสนใจในการเข้าร่วมชมรม";
    } else if (reason.trim().length < 15) {
      errors.reason = "กรุณาระบุเหตุผลอย่างน้อย 15 ตัวอักษรเพื่อประกอบการพิจารณา";
    }

    return {
      isValid: Object.keys(errors).length === 0,
      errors
    };
  },

  // ตรวจสอบแบบฟอร์มแก้ไขข้อมูลส่วนตัว (หน้าจอ 7/เมนูข้อมูลส่วนตัว)
  validateProfileUpdate({ phone, email, name, classLevel }) {
    const errors = {};

    if (name !== undefined && !name.trim()) {
      errors.name = "ชื่อ-นามสกุลต้องไม่ว่างเปล่า";
    }

    if (email !== undefined) {
      if (!email.trim()) {
        errors.email = "กรุณากรอกอีเมล";
      } else if (!this.patterns.email.test(email.trim())) {
        errors.email = "รูปแบบอีเมลไม่ถูกต้อง";
      }
    }

    if (phone !== undefined) {
      const cleanPhone = phone.replace(/[^0-9]/g, "");
      if (!cleanPhone) {
        errors.phone = "กรุณากรอกเบอร์โทรศัพท์";
      } else if (!this.patterns.phone.test(cleanPhone)) {
        errors.phone = "เบอร์โทรศัพท์ต้องเป็นตัวเลข 9-10 หลัก";
      }
    }

    if (classLevel !== undefined && !classLevel.trim()) {
      errors.classLevel = "กรุณากรอกระดับชั้น/ห้อง";
    }

    return {
      isValid: Object.keys(errors).length === 0,
      errors
    };
  },

  // ตรวจสอบการตั้งค่าช่วงเวลาและโควตารับสมัคร (หน้าจอ 11 - FR-11)
  validateClubSettings({ startDate, endDate, quota }) {
    const errors = {};
    if (!startDate) {
      errors.startDate = "กรุณาระบุวันเริ่มต้นรับสมัคร";
    }
    if (!endDate) {
      errors.endDate = "กรุณาระบุวันสิ้นสุดรับสมัคร";
    }
    if (startDate && endDate && startDate > endDate) {
      errors.endDate = "วันสิ้นสุดต้องไม่น้อยกว่าวันเริ่มต้น";
    }
    const q = parseInt(quota, 10);
    if (Number.isNaN(q) || q <= 0) {
      errors.quota = "จำนวนสมาชิกสูงสุดต้องมากกว่า 0";
    }
    return {
      isValid: Object.keys(errors).length === 0,
      errors
    };
  },

  // ตรวจสอบการพิจารณาไม่อนุมัติ (หน้าจอ 9 - ผู้ดูแลต้องระบุเหตุผลเสมอตาม DESIGN.md ข้อ 2.3)
  validateRejectionReason(reason) {
    if (!reason || !reason.trim()) {
      return {
        isValid: false,
        error: "กรุณาระบุเหตุผลกรณีไม่อนุมัติ เพื่อให้ผู้สมัครทราบผลการพิจารณา"
      };
    }
    return { isValid: true };
  }
};
