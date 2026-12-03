/**
 * app.js - ตัวควบคุมหลัก (Main Controller & UI Logic)
 * จัดการเหตุการณ์ (Events), การแสดงผลข้อมูลจำลอง, และการประสานงานทุกหน้าจอ
 * ข้อกำหนด: ห้ามสร้างฟังก์ชันที่แสดงว่าบันทึกข้อมูลสำเร็จจริงหากยังไม่มี Backend
 */

// ตัวแปรเก็บข้อมูลชั่วคราวระหว่างหน้าจอ (Draft state)
let currentApplyDraft = {
  clubId: null,
  clubName: "",
  name: "",
  studentId: "",
  classLevel: "",
  phone: "",
  email: "",
  reason: "",
  termsAccepted: true
};

let currentReviewAppId = null;
const lastPhpSummaryByAppId = {};

// ==========================================================================
// 0. ตัวเชื่อมต่อ PHP Form Handler (Vanilla PHP Backend)
// ==========================================================================
async function submitFormToPhp(formType, payloadObj) {
  const formData = new FormData();
  formData.append("form_type", formType);
  formData.append("response_mode", "json");

  Object.entries(payloadObj).forEach(([key, value]) => {
    formData.append(key, value === undefined || value === null ? "" : String(value));
  });

  try {
    const response = await fetch("php/process-form.php", {
      method: "POST",
      headers: {
        "Accept": "application/json",
        "X-Requested-With": "XMLHttpRequest"
      },
      body: formData
    });

    const data = await response.json();
    return { reachable: true, ...data };
  } catch (error) {
    return {
      reachable: false,
      success: false,
      errors: {},
      message: "ไม่สามารถติดต่อ php/process-form.php ได้ กรุณาเปิดผ่าน XAMPP (http://localhost/...)"
    };
  }
}

function showPhpResultModal(title, summaryHtml) {
  const titleEl = document.getElementById("php-result-modal-title");
  const bodyEl = document.getElementById("php-result-modal-body");
  if (titleEl) titleEl.textContent = title || "🖥️ ผลลัพธ์จาก PHP Server";
  if (bodyEl) bodyEl.innerHTML = summaryHtml || "";
  openModal("modal-php-result");
}

// ==========================================================================
// 1. ระบบแจ้งเตือนชั่วคราว (Toast Notifications)
// ==========================================================================
function showToast(message, type = "info") {
  const container = document.getElementById("toast-container");
  if (!container) return;

  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <span>${message}</span>
  `;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(10px)";
    toast.style.transition = "all 0.25s ease-out";
    setTimeout(() => toast.remove(), 250);
  }, 3500);
}

// ==========================================================================
// 2. จัดการ Modal Dialogs
// ==========================================================================
function openModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) modal.classList.add("open");
}

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) modal.classList.remove("open");
}

// ==========================================================================
// 3. Lifecycle Hooks เมื่อมีการสลับหน้าจอ (Screen Navigation Hook)
// ==========================================================================
window.onScreenNavigate = function(screenId, params) {
  const currentUser = AppState.getCurrentUser();

  // อัปเดตแถบข้อมูลผู้ใช้และ Role Switcher ด้านบน
  updateHeaderAndRoleBar(currentUser);

  // อัปเดตข้อความป้ายคำอธิบาย Wireframe ด้านล่างให้สอดคล้องตามหน้าจอ
  const wireframeBadge = document.querySelector(".screen-wireframe-badge");
  if (wireframeBadge) {
    if (screenId === "screen-welcome") {
      wireframeBadge.innerHTML = `
        <strong>1. หน้าเริ่มต้นระบบ</strong>
        <p>แสดงชื่อระบบและปุ่มเข้าสู่ระบบหรือสมัครสมาชิกใหม่</p>
      `;
    } else if (screenId === "screen-register") {
      wireframeBadge.innerHTML = `
        <strong>2. หน้าสมัครสมาชิก</strong>
        <p>สำหรับกรอกข้อมูลส่วนตัวเพื่อสร้างบัญชีผู้ใช้งาน</p>
      `;
    } else if (screenId === "screen-login") {
      wireframeBadge.innerHTML = `
        <strong>3. หน้าเข้าสู่ระบบ</strong>
        <p>สำหรับกรอกอีเมลหรือรหัสนักเรียนและรหัสผ่านเพื่อเข้าใช้งาน</p>
      `;
    } else if (screenId === "screen-home") {
      wireframeBadge.innerHTML = `
        <strong>4. หน้าหลักของระบบ</strong>
        <p>แสดงชมรมยอดนิยม กิจกรรมล่าสุด และข่าวสารของชมรม</p>
      `;
    } else if (screenId === "screen-club-list") {
      wireframeBadge.innerHTML = `
        <strong>5. หน้ารายการชมรม</strong>
        <p>แสดงรายชื่อชมรมทั้งหมด พร้อมช่องค้นหาชมรมที่สนใจ</p>
      `;
    } else if (screenId === "screen-club-detail") {
      wireframeBadge.innerHTML = `
        <strong>6. หน้ารายละเอียดชมรม</strong>
        <p>แสดงข้อมูลชมรม จำนวนสมาชิก คุณสมบัติ และช่วงเวลารับสมัคร</p>
      `;
    } else if (screenId === "screen-apply-form") {
      wireframeBadge.innerHTML = `
        <strong>7. หน้าฟอร์มสมัครเข้าชมรม</strong>
        <p>สำหรับกรอกข้อมูลเพิ่มเติมและยืนยันการสมัครเข้าชมรม</p>
      `;
    } else if (screenId === "screen-apply-confirm") {
      wireframeBadge.innerHTML = `
        <strong>ตรวจสอบและยืนยันใบสมัคร</strong>
        <p>ตรวจสอบความถูกต้องของข้อมูลก่อนยืนยันส่งใบสมัคร</p>
      `;
    } else if (screenId === "screen-status") {
      wireframeBadge.innerHTML = `
        <strong>8. หน้าตรวจสอบสถานะการสมัคร</strong>
        <p>แสดงสถานะการสมัคร เช่น รอตรวจสอบหรือได้รับการอนุมัติแล้ว</p>
      `;
    } else if (screenId === "screen-notifications") {
      wireframeBadge.innerHTML = `
        <strong>การแจ้งเตือน</strong>
        <p>แจ้งผลการสมัครและข่าวสารภายในระบบ</p>
      `;
    } else if (screenId === "screen-profile") {
      wireframeBadge.innerHTML = `
        <strong>โปรไฟล์และบัญชีผู้ใช้</strong>
        <p>ดูข้อมูลส่วนตัว แก้ไขข้อมูลติดต่อ และจัดการบัญชี</p>
      `;
    } else {
      wireframeBadge.innerHTML = `
        <strong>ระบบสมัครสมาชิกชมรม</strong>
        <p>Mobile Web Application (Frontend Prototype)</p>
      `;
    }
  }

  switch (screenId) {
    case "screen-home":
      initHomeScreen();
      break;

    case "screen-club-list":
      renderClubList(params);
      break;

    case "screen-club-detail":
      {
        const detailClubId = params.clubId || (AppState.getClubs().length > 0 ? AppState.getClubs()[0].id : "club-2");
        renderClubDetail(detailClubId);
      }
      break;

    case "screen-apply-form":
      {
        const applyClubId = params.clubId || currentApplyDraft.clubId || (AppState.getClubs().length > 0 ? AppState.getClubs()[0].id : "club-2");
        setupApplyForm(applyClubId);
      }
      break;

    case "screen-apply-confirm":
      renderApplyConfirm();
      break;

    case "screen-status":
      renderStatusAndProfile(params);
      break;

    case "screen-notifications":
      renderNotifications();
      break;

    case "screen-profile":
      renderProfileScreen();
      break;

    case "screen-admin-dashboard":
      renderAdminDashboard();
      break;

    case "screen-admin-review":
      if (params.appId) {
        renderAdminReview(params.appId);
      }
      break;

    case "screen-admin-members":
      renderAdminMembers();
      break;

    case "screen-admin-reports-settings":
      renderAdminReportsAndSettings();
      break;
  }
};

// ==========================================================================
// 4. แถบข้อมูลผู้ใช้และหัวข้อระบบ (Header & Demo Tool Bar)
// ==========================================================================
function updateHeaderAndRoleBar(user) {
  const roleBar = document.getElementById("demo-role-bar");
  const userGreeting = document.getElementById("header-user-greeting");
  const homeRoleChip = document.getElementById("home-user-role-chip");
  const userRolePill = document.getElementById("user-role-pill");
  const bellBtn = document.getElementById("btn-header-notifs");
  const currentScreen = AppRouter.getCurrentScreen();

  if (bellBtn) {
    if (!user || currentScreen === "screen-welcome" || currentScreen === "screen-login" || currentScreen === "screen-register") {
      bellBtn.style.display = "none";
    } else {
      bellBtn.style.display = "flex";
    }
  }

  if (!user || currentScreen === "screen-welcome" || currentScreen === "screen-login" || currentScreen === "screen-register") {
    if (roleBar) roleBar.style.display = "none";
    return;
  }

  if (roleBar) roleBar.style.display = "flex";

  const roleText = user.role === "admin"
    ? "ผู้ดูแลระบบ/ครูที่ปรึกษา"
    : (user.role === "member" ? "สมาชิกชมรม" : "นักเรียน/ผู้สมัคร");

  if (userRolePill) {
    userRolePill.textContent = `${user.name} (${roleText})`;
  }

  if (userGreeting) {
    userGreeting.textContent = user.name;
  }

  if (homeRoleChip) {
    homeRoleChip.textContent = roleText;
  }
}

// ==========================================================================
// 4.1 หน้าเริ่มต้นระบบ (Screen 1: Welcome Screen) ตามรูปที่ผู้ใช้กำหนด
// ==========================================================================
function initWelcomeScreen() {
  const btnLogin = document.getElementById("btn-welcome-login");
  const btnRegister = document.getElementById("btn-welcome-register");

  if (btnLogin) {
    btnLogin.addEventListener("click", () => {
      AppRouter.navigateTo("screen-login");
    });
  }

  if (btnRegister) {
    btnRegister.addEventListener("click", () => {
      AppRouter.navigateTo("screen-register");
    });
  }
}

// ==========================================================================
// 5. หน้าจอ 3: เข้าสู่ระบบ (Screen 3: Login Screen ตามภาพที่ผู้ใช้กำหนด)
// ==========================================================================
function initLoginScreen() {
  const form = document.getElementById("form-login");
  const idInput = document.getElementById("login-identifier");
  const pwInput = document.getElementById("login-password");
  const idError = document.getElementById("login-id-error");
  const pwError = document.getElementById("login-pw-error");
  const btnBackToWelcome = document.getElementById("btn-back-to-welcome");

  if (btnBackToWelcome) {
    btnBackToWelcome.addEventListener("click", () => {
      AppRouter.navigateTo("screen-welcome");
    });
  }

  // ติดตั้งปุ่มเปิด/ปิดตาดูรหัสผ่าน
  setupPasswordToggle("toggle-login-pass", "login-password");

  // ติดตั้งปุ่มช่วยเหลือช่องกรอกอีเมล/รหัส
  const toggleLoginId = document.getElementById("toggle-login-id");
  if (toggleLoginId && idInput) {
    toggleLoginId.addEventListener("click", () => {
      idInput.focus();
      showToast("💡 สามารถกรอกรหัสนักเรียน (เช่น 65010001) หรืออีเมลได้", "info");
    });
  }

  // ลิงก์ลืมรหัสผ่าน
  const forgotLink = document.getElementById("link-forgot-password");
  if (forgotLink) {
    forgotLink.addEventListener("click", (e) => {
      e.preventDefault();
      showToast("📌 จำลอง: ระบบได้ส่งคำแนะนำการรีเซ็ตรหัสผ่านไปยังอีเมลของคุณเรียบร้อย", "info");
    });
  }

  // ล้างข้อผิดพลาดเมื่อพิมพ์
  idInput.addEventListener("input", () => FormValidator.clearError(idInput, idError));
  pwInput.addEventListener("input", () => FormValidator.clearError(pwInput, pwError));

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const validation = FormValidator.validateLogin(idInput.value, pwInput.value);
    if (!validation.isValid) {
      if (validation.errors.identifier) FormValidator.showError(idInput, idError, validation.errors.identifier);
      if (validation.errors.password) FormValidator.showError(pwInput, pwError, validation.errors.password);
      return;
    }

    const submitBtn = document.getElementById("btn-login-submit");
    if (submitBtn) submitBtn.disabled = true;

    const phpRes = await submitFormToPhp("login", {
      identifier: idInput.value,
      password: pwInput.value
    });

    if (submitBtn) submitBtn.disabled = false;

    if (!phpRes.reachable) {
      showToast("⚠️ " + phpRes.message, "error");
      return;
    }

    if (!phpRes.success) {
      if (phpRes.errors && phpRes.errors.identifier) FormValidator.showError(idInput, idError, phpRes.errors.identifier);
      if (phpRes.errors && phpRes.errors.password) FormValidator.showError(pwInput, pwError, phpRes.errors.password);
      showToast(phpRes.message || "ข้อมูลเข้าสู่ระบบไม่ผ่านการตรวจสอบฝั่ง Server", "error");
      return;
    }

    const user = AppState.getUserByEmailOrId(idInput.value);
    if (!user || user.password !== pwInput.value) {
      FormValidator.showError(pwInput, pwError, "อีเมล/รหัสผู้ใช้ หรือรหัสผ่านไม่ถูกต้อง (ลองใช้ปุ่มชิปทดสอบด้านล่าง)");
      return;
    }

    // เข้าสู่ระบบสำเร็จ (PHP ตรวจสอบรูปแบบแล้ว + จำลอง Session ใน Frontend)
    AppState.setCurrentUser(user);
    showToast(`PHP ตรวจข้อมูลแล้ว • เข้าสู่ระบบในบทบาท: ${user.name} (ยังไม่มีฐานข้อมูล)`, "success");

    if (user.role === "admin") {
      AppRouter.navigateTo("screen-admin-dashboard");
    } else {
      AppRouter.navigateTo("screen-home");
    }
  });

  // ปุ่มเข้าสู่ระบบด้วย Google
  const googleBtn = document.getElementById("btn-google-login");
  if (googleBtn) {
    googleBtn.addEventListener("click", () => {
      const student = AppState.getUserById("usr-01");
      if (student) {
        AppState.setCurrentUser(student);
        showToast("📌 จำลอง: เข้าสู่ระบบสำเร็จด้วย Google SSO (นายสมชาย ใจดี)", "success");
        AppRouter.navigateTo("screen-home");
      }
    });
  }

  // ปุ่มลัดเข้าสู่ระบบด้วยบัญชีทดสอบ (Quick Test Buttons)
  const btnStudent = document.getElementById("btn-quick-login-student");
  if (btnStudent) {
    btnStudent.addEventListener("click", () => {
      const student = AppState.getUserById("usr-01");
      if (student) {
        AppState.setCurrentUser(student);
        showToast("เข้าสู่ระบบจำลองด้วย: นายสมชาย ใจดี (นักเรียน)", "info");
        AppRouter.navigateTo("screen-home");
      }
    });
  }

  const btnAdmin = document.getElementById("btn-quick-login-admin");
  if (btnAdmin) {
    btnAdmin.addEventListener("click", () => {
      const admin = AppState.getUserById("usr-admin");
      if (admin) {
        AppState.setCurrentUser(admin);
        showToast("เข้าสู่ระบบจำลองด้วย: อ.วิชัย (ผู้ดูแล/ครูที่ปรึกษา)", "info");
        AppRouter.navigateTo("screen-admin-dashboard");
      }
    });
  }

  // ลิงก์ไปหน้าสมัครสมาชิก
  const linkRegister = document.getElementById("link-to-register");
  if (linkRegister) {
    linkRegister.addEventListener("click", (e) => {
      e.preventDefault();
      AppRouter.navigateTo("screen-register");
    });
  }
}

// Helper สลับการแสดงผลรหัสผ่าน (Password Visibility Toggle)
function setupPasswordToggle(toggleBtnId, inputId) {
  const toggleBtn = document.getElementById(toggleBtnId);
  const input = document.getElementById(inputId);
  if (!toggleBtn || !input) return;

  const eyeOpen = toggleBtn.querySelector(".eye-open");
  const eyeClosed = toggleBtn.querySelector(".eye-closed");

  toggleBtn.addEventListener("click", () => {
    const isPassword = input.type === "password";
    input.type = isPassword ? "text" : "password";
    if (eyeOpen) eyeOpen.style.display = isPassword ? "none" : "block";
    if (eyeClosed) eyeClosed.style.display = isPassword ? "block" : "none";
  });
}

// ==========================================================================
// 6. หน้าจอ 2: สมัครบัญชีผู้ใช้ (Screen 2: Register)
// ==========================================================================
function initRegisterScreen() {
  const form = document.getElementById("form-register");
  const nameInput = document.getElementById("reg-name");
  const studentIdInput = document.getElementById("reg-student-id");
  const emailInput = document.getElementById("reg-email");
  const passInput = document.getElementById("reg-password");
  const confirmPassInput = document.getElementById("reg-confirm-password");

  const nameError = document.getElementById("reg-name-error");
  const idError = document.getElementById("reg-student-id-error");
  const emailError = document.getElementById("reg-email-error");
  const passError = document.getElementById("reg-password-error");
  const confirmError = document.getElementById("reg-confirm-error");

  // ติดตั้งปุ่มเปิด/ปิดตาดูรหัสผ่าน
  setupPasswordToggle("toggle-reg-pass", "reg-password");
  setupPasswordToggle("toggle-reg-confirm", "reg-confirm-password");

  // ระบบจำลองการเลือกรูปโปรไฟล์ (Avatar Picker Simulation)
  const avatarPicker = document.getElementById("reg-avatar-picker");
  const avatarInput = document.getElementById("reg-avatar-file-input");
  const avatarPreview = document.getElementById("reg-avatar-preview");
  const avatarDefaultIcon = document.getElementById("reg-avatar-default-icon");
  let uploadedAvatar = "";

  if (avatarPicker && avatarInput) {
    avatarPicker.addEventListener("click", () => {
      avatarInput.click();
    });

    avatarInput.addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (event) => {
          uploadedAvatar = event.target.result || "";
          if (avatarPreview) {
            avatarPreview.src = uploadedAvatar;
            avatarPreview.style.display = "block";
          }
          if (avatarDefaultIcon) {
            avatarDefaultIcon.style.display = "none";
          }
          showToast("📌 จำลองการเลือกรูปโปรไฟล์เรียบร้อย", "info");
        };
        reader.readAsDataURL(file);
      }
    });
  }

  // ล้างข้อความ error เมื่อพิมพ์
  [
    { input: nameInput, error: nameError },
    { input: studentIdInput, error: idError },
    { input: emailInput, error: emailError },
    { input: passInput, error: passError },
    { input: confirmPassInput, error: confirmError }
  ].forEach(pair => {
    if (pair.input) {
      pair.input.addEventListener("input", () => {
        FormValidator.clearError(pair.input, pair.error);
      });
    }
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    // เคลียร์ error เก่า
    [
      { input: nameInput, error: nameError },
      { input: studentIdInput, error: idError },
      { input: emailInput, error: emailError },
      { input: passInput, error: passError },
      { input: confirmPassInput, error: confirmError }
    ].forEach(pair => FormValidator.clearError(pair.input, pair.error));

    const formData = {
      name: nameInput.value,
      studentId: studentIdInput.value,
      email: emailInput.value,
      password: passInput.value,
      confirmPassword: confirmPassInput.value,
      avatar: uploadedAvatar
    };

    const validation = FormValidator.validateRegister(formData);
    if (!validation.isValid) {
      if (validation.errors.name) FormValidator.showError(nameInput, nameError, validation.errors.name);
      if (validation.errors.studentId) FormValidator.showError(studentIdInput, idError, validation.errors.studentId);
      if (validation.errors.email) FormValidator.showError(emailInput, emailError, validation.errors.email);
      if (validation.errors.password) FormValidator.showError(passInput, passError, validation.errors.password);
      if (validation.errors.confirmPassword) FormValidator.showError(confirmPassInput, confirmError, validation.errors.confirmPassword);
      return;
    }

    const submitBtn = document.getElementById("btn-submit-register");
    if (submitBtn) submitBtn.disabled = true;

    const phpRes = await submitFormToPhp("register", {
      name: formData.name,
      student_id: formData.studentId,
      email: formData.email,
      password: formData.password,
      confirm_password: formData.confirmPassword
    });

    if (submitBtn) submitBtn.disabled = false;

    if (!phpRes.reachable) {
      showToast("⚠️ " + phpRes.message, "error");
      return;
    }

    if (!phpRes.success) {
      if (phpRes.errors) {
        if (phpRes.errors.name) FormValidator.showError(nameInput, nameError, phpRes.errors.name);
        if (phpRes.errors.student_id) FormValidator.showError(studentIdInput, idError, phpRes.errors.student_id);
        if (phpRes.errors.email) FormValidator.showError(emailInput, emailError, phpRes.errors.email);
        if (phpRes.errors.password) FormValidator.showError(passInput, passError, phpRes.errors.password);
        if (phpRes.errors.confirm_password) FormValidator.showError(confirmPassInput, confirmError, phpRes.errors.confirm_password);
      }
      showToast(phpRes.message || "ข้อมูลไม่ผ่านการตรวจสอบฝั่ง Server", "error");
      return;
    }

    // อัปเดตข้อมูลจำลองใน Frontend Prototype (ไม่มี Database)
    const result = AppState.registerUser(formData);
    if (!result.success) {
      if (result.field === "email") {
        FormValidator.showError(emailInput, emailError, result.message);
      } else {
        FormValidator.showError(studentIdInput, idError, result.message);
      }
      showToast(result.message, "error");
      return;
    }

    // แจ้งเตือนชัดเจนว่าตรวจผ่าน PHP และจำลองใน Frontend (ไม่บันทึกฐานข้อมูล)
    showToast("📌 " + phpRes.message, "success");
    form.reset();
    uploadedAvatar = "";
    if (avatarPreview) {
      avatarPreview.style.display = "none";
      avatarPreview.src = "";
    }
    if (avatarDefaultIcon) {
      avatarDefaultIcon.style.display = "block";
    }
    AppRouter.navigateTo("screen-home");
    if (phpRes.summary_html) {
      showPhpResultModal("🖥️ ข้อมูลสมัครบัญชีที่ส่งไปยัง PHP", phpRes.summary_html);
    }
  });

  const btnBackLogin = document.getElementById("btn-back-to-login");
  if (btnBackLogin) {
    btnBackLogin.addEventListener("click", () => {
      AppRouter.navigateTo("screen-login");
    });
  }

  const linkLogin = document.getElementById("link-to-login");
  if (linkLogin) {
    linkLogin.addEventListener("click", (e) => {
      e.preventDefault();
      AppRouter.navigateTo("screen-login");
    });
  }
}

// ==========================================================================
// 6.5 หน้าจอ 4: หน้าหลักของระบบ (Screen 4: Home Screen ตามภาพที่ผู้ใช้กำหนด)
// ==========================================================================
function initHomeScreen() {
  const btnExplore = document.getElementById("btn-hero-explore");
  if (btnExplore) {
    btnExplore.onclick = () => AppRouter.navigateTo("screen-club-list");
  }

  const linkSeeAllPop = document.getElementById("link-see-all-popular");
  if (linkSeeAllPop) {
    linkSeeAllPop.onclick = (e) => {
      e.preventDefault();
      AppRouter.navigateTo("screen-club-list");
    };
  }

  const linkSeeAllAct = document.getElementById("link-see-all-activities");
  if (linkSeeAllAct) {
    linkSeeAllAct.onclick = (e) => {
      e.preventDefault();
      AppRouter.navigateTo("screen-club-list");
    };
  }

  // ผูกคลิกการ์ดชมรมยอดนิยม 3 ช่อง
  document.querySelectorAll(".popular-club-card").forEach(card => {
    card.onclick = () => {
      const category = card.dataset.category;
      const clubId = card.dataset.clubId;
      if (clubId) {
        AppRouter.navigateTo("screen-club-detail", { clubId });
      } else {
        AppRouter.navigateTo("screen-club-list", { category });
      }
    };
  });

  // ผูกคลิกการ์ดกิจกรรมล่าสุด
  document.querySelectorAll(".activity-horizontal-card").forEach(card => {
    card.onclick = () => {
      const clubId = card.dataset.clubId;
      if (clubId) {
        AppRouter.navigateTo("screen-club-detail", { clubId });
      }
    };
  });

  // ปุ่มกระดิ่งแจ้งเตือนบนหน้าหลัก
  const btnHomeNotif = document.getElementById("btn-home-notif");
  if (btnHomeNotif) {
    btnHomeNotif.onclick = () => {
      AppRouter.navigateTo("screen-notifications");
    };
  }

  // ปุ่มเมนู Hamburger บนหน้าหลัก -> เปิดเมนูด่วน
  const btnHomeMenu = document.getElementById("btn-home-menu");
  if (btnHomeMenu) {
    btnHomeMenu.onclick = () => {
      const user = AppState.getCurrentUser();
      const nameEl = document.getElementById("home-menu-user-name");
      const roleEl = document.getElementById("home-menu-user-role");
      if (nameEl) nameEl.textContent = user ? user.name : "ผู้ใช้งานทั่วไป";
      if (roleEl) {
        roleEl.textContent = user && user.role === "admin"
          ? "ผู้ดูแลระบบ/ครูที่ปรึกษา"
          : (user && user.role === "member" ? "สมาชิกชมรม" : "นักเรียน/ผู้สมัคร");
      }
      openModal("modal-home-menu");
    };
  }

  const menuRoutes = [
    { id: "home-menu-go-clubs", screen: "screen-club-list" },
    { id: "home-menu-go-status", screen: "screen-status" },
    { id: "home-menu-go-notifs", screen: "screen-notifications" },
    { id: "home-menu-go-profile", screen: "screen-profile" }
  ];
  menuRoutes.forEach(item => {
    const el = document.getElementById(item.id);
    if (el) {
      el.onclick = () => {
        closeModal("modal-home-menu");
        AppRouter.navigateTo(item.screen);
      };
    }
  });

  const menuLogout = document.getElementById("home-menu-logout");
  if (menuLogout) {
    menuLogout.onclick = () => {
      closeModal("modal-home-menu");
      AppState.setCurrentUser(null);
      showToast("ออกจากระบบแล้ว (จำลอง)", "info");
      AppRouter.clearHistory();
      AppRouter.navigateTo("screen-welcome");
    };
  }
}

// ==========================================================================
// 7. หน้าจอ 5: หน้ารายการชมรม (Screen 5: Club List Screen ตามภาพที่ผู้ใช้กำหนด)
// ==========================================================================
function renderClubList(params = {}) {
  const container = document.getElementById("club-cards-container");
  const searchInput = document.getElementById("search-club-input");
  const filterPills = document.querySelectorAll(".filter-pill");
  const btnBackHome = document.getElementById("btn-back-to-home");

  if (btnBackHome) {
    btnBackHome.onclick = () => {
      AppRouter.navigateTo("screen-home");
    };
  }

  let activeCategory = (params && params.category) ? params.category : "ทั้งหมด";
  const clubs = AppState.getClubs();

  // ไฮไลต์ฟิลเตอร์ตาม activeCategory
  filterPills.forEach(pill => {
    if (pill.dataset.category === activeCategory) {
      pill.classList.add("active");
    } else {
      pill.classList.remove("active");
    }
  });

  function filterAndDisplay() {
    const query = searchInput ? searchInput.value.trim().toLowerCase() : "";

    const filtered = clubs.filter(club => {
      const matchCategory = activeCategory === "ทั้งหมด" || club.category === activeCategory;
      const matchQuery = !query ||
        club.name.toLowerCase().includes(query) ||
        club.description.toLowerCase().includes(query) ||
        club.category.toLowerCase().includes(query);
      return matchCategory && matchQuery;
    });

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="custom-club-card" style="text-align: center; padding: 36px 16px; color: var(--text-muted); justify-content: center; flex-direction: column;">
          <p style="font-size: 32px; margin-bottom: 8px;">🔍</p>
          <p style="font-weight: 700; color: #1E293B; font-size: 15px;">ไม่พบชมรมที่ตรงกับคำค้นหา</p>
          <p style="font-size: 13px; margin-top: 4px; color: #64748B;">ลองเปลี่ยนคำค้นหาหรือเลือกหมวดหมู่อื่นด้านบน</p>
        </div>
      `;
      return;
    }

    container.innerHTML = filtered.map(club => {
      const availability = AppState.getClubAvailability(club);
      const statusBadge = availability.isOpen
        ? `<span class="badge badge-open" style="font-size: 10px; padding: 2px 7px;">● ${availability.label}</span>`
        : `<span class="badge badge-closed" style="font-size: 10px; padding: 2px 7px;">✕ ${availability.label}</span>`;

      return `
        <div class="custom-club-card" data-id="${club.id}">
          <!-- ภาพ Thumbnail ฝั่งซ้ายตามรูปต้นแบบ (Mountain Landscape + Club Icon) -->
          <div class="custom-club-thumb">
            <div class="thumb-art-box">
              <svg class="thumb-mountain-svg" viewBox="0 0 80 60">
                <defs>
                  <linearGradient id="gradThumbMtn1_${club.id}" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stop-color="#C7D2FE" />
                    <stop offset="100%" stop-color="#818CF8" />
                  </linearGradient>
                  <linearGradient id="gradThumbMtn2_${club.id}" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stop-color="#E0E7FF" />
                    <stop offset="100%" stop-color="#A5B4FC" />
                  </linearGradient>
                </defs>
                <circle cx="58" cy="16" r="7" fill="#FBBF24" opacity="0.95"/>
                <polygon points="6,54 32,20 56,54" fill="url(#gradThumbMtn1_${club.id})" opacity="0.9"/>
                <polygon points="30,54 52,28 72,54" fill="url(#gradThumbMtn2_${club.id})" opacity="0.8"/>
              </svg>
              <span class="thumb-club-emoji">${club.icon}</span>
            </div>
          </div>

          <!-- ข้อมูลชมรมฝั่งขวา -->
          <div class="custom-club-content">
            <div class="custom-club-top">
              <div style="display: flex; align-items: center; justify-content: space-between; gap: 6px;">
                <h3 class="custom-club-name">${club.name}</h3>
                ${statusBadge}
              </div>
              <p class="custom-club-desc">${club.description}</p>
            </div>
            <div class="custom-club-bottom">
              <span class="custom-club-quota">👥 รับแล้ว ${club.currentMembers}/${club.quota} คน</span>
              <button type="button" class="btn-club-view-pill btn-view-club" data-id="${club.id}" title="คลิกดูรายละเอียดชมรม">
                ดูรายละเอียด
              </button>
            </div>
          </div>
        </div>
      `;
    }).join("");

    // ผูก event ปุ่มดูรายละเอียด
    container.querySelectorAll(".btn-view-club").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        AppRouter.navigateTo("screen-club-detail", { clubId: btn.dataset.id });
      });
    });

    // ผูก event คลิกที่ตัวการ์ดชมรม
    container.querySelectorAll(".custom-club-card").forEach(card => {
      card.addEventListener("click", () => {
        const clubId = card.dataset.id;
        if (clubId) {
          AppRouter.navigateTo("screen-club-detail", { clubId });
        }
      });
    });
  }

  // ผูก event ค้นหา
  if (searchInput) {
    searchInput.oninput = filterAndDisplay;
  }

  // ผูก event หมวดหมู่
  filterPills.forEach(pill => {
    pill.onclick = () => {
      filterPills.forEach(p => p.classList.remove("active"));
      pill.classList.add("active");
      activeCategory = pill.dataset.category;
      filterAndDisplay();
    };
  });

  // แสดงผลครั้งแรก
  filterAndDisplay();
}

// ==========================================================================
// 8. หน้าจอ 6: หน้ารายละเอียดชมรม (Screen 6: Club Detail) ตามภาพที่ผู้ใช้กำหนด
// ==========================================================================
function renderClubDetail(clubId) {
  const club = AppState.getClubById(clubId);
  if (!club) {
    AppRouter.navigateTo("screen-home");
    return;
  }

  const iconEl = document.getElementById("detail-club-icon-badge");
  if (iconEl) iconEl.textContent = club.icon;

  const nameEl = document.getElementById("detail-club-name");
  if (nameEl) nameEl.textContent = club.name;

  const taglineEl = document.getElementById("detail-club-tagline");
  if (taglineEl) {
    taglineEl.textContent = `${club.category} • รับสมัครปีการศึกษา 2569`;
  }

  const descEl = document.getElementById("detail-club-desc");
  if (descEl) descEl.textContent = club.description;

  // กิจกรรมหลัก
  const actList = document.getElementById("detail-club-activities");
  if (actList) {
    actList.innerHTML = club.activities.map(act => `<li>${act}</li>`).join("");
  }

  // คุณสมบัติ
  const qualEl = document.getElementById("detail-club-qualifications");
  if (qualEl) qualEl.textContent = club.qualifications;

  // ข้อมูลการรับสมัคร
  const quotaText = `รับ ${club.quota} คน (สมัครแล้ว ${club.currentMembers} คน)`;
  const quotaEl = document.getElementById("detail-club-quota");
  if (quotaEl) quotaEl.textContent = quotaText;

  const periodEl = document.getElementById("detail-club-period");
  if (periodEl) periodEl.textContent = `${club.startDate} ถึง ${club.endDate}`;

  // สถานะและปุ่มสมัคร
  const applyBtn = document.getElementById("btn-go-to-apply");
  const statusContainer = document.getElementById("detail-club-status-container");
  const availability = AppState.getClubAvailability(club);

  const currentUser = AppState.getCurrentUser();
  const existingApp = currentUser ? AppState.getApplications().find(
    a => a.userId === currentUser.id && a.clubId === club.id
  ) : null;

  if (existingApp) {
    const isApproved = existingApp.status === "อนุมัติ";
    const isRejected = existingApp.status === "ไม่อนุมัติ";
    const badgeClass = isApproved ? "badge-approved" : (isRejected ? "badge-rejected" : "badge-pending");
    const statusText = isApproved ? "อนุมัติแล้ว" : (isRejected ? "ไม่อนุมัติ" : "รอตรวจสอบ");
    statusContainer.innerHTML = `
      <span class="badge ${badgeClass}">คุณยื่นใบสมัครแล้ว (${statusText})</span>
    `;
    applyBtn.disabled = false;
    applyBtn.textContent = "ดูสถานะใบสมัครของคุณ";
    applyBtn.onclick = () => {
      AppRouter.navigateTo("screen-status", { appId: existingApp.id });
    };
  } else if (!availability.isOpen) {
    statusContainer.innerHTML = `
      <span class="badge badge-closed">✕ ${availability.label}</span>
    `;
    applyBtn.disabled = true;
    applyBtn.textContent = `${availability.label}แล้ว`;
    applyBtn.onclick = null;
  } else {
    statusContainer.innerHTML = `
      <span class="badge badge-open">● ${availability.label}</span>
    `;
    applyBtn.disabled = false;
    applyBtn.textContent = "สมัครเข้าชมรม";

    applyBtn.onclick = () => {
      AppRouter.navigateTo("screen-apply-form", { clubId: club.id });
    };
  }

  const btnBack = document.getElementById("btn-back-to-clubs");
  if (btnBack) {
    btnBack.onclick = () => {
      AppRouter.goBack();
    };
  }
}

// ==========================================================================
// 9. หน้าจอ 7: หน้าฟอร์มสมัครเข้าชมรม (Screen 7: Application Form) ตามภาพที่ผู้ใช้กำหนด
// ==========================================================================
function setupApplyForm(clubId) {
  const club = AppState.getClubById(clubId);
  if (!club) return;

  const user = AppState.getCurrentUser();

  // รีเซ็ต draft หากเปลี่ยนชมรมที่สมัคร
  if (currentApplyDraft.clubId !== clubId) {
    currentApplyDraft = {
      clubId,
      clubName: club.name,
      name: "",
      studentId: "",
      classLevel: "",
      phone: "",
      email: "",
      reason: "",
      termsAccepted: true
    };
  }

  const hiddenClubId = document.getElementById("apply-club-id-hidden");
  const hiddenClubName = document.getElementById("apply-club-name-hidden");
  if (hiddenClubId) hiddenClubId.value = club.id;
  if (hiddenClubName) hiddenClubName.value = club.name;

  const targetNameEl = document.getElementById("apply-target-club-name");
  if (targetNameEl) targetNameEl.textContent = club.name;

  const avatarDisplay = document.getElementById("apply-avatar-display");
  if (avatarDisplay) {
    avatarDisplay.innerHTML = `<span style="font-size: 38px;">${club.icon}</span>`;
  }

  const nameInput = document.getElementById("apply-name");
  const idInput = document.getElementById("apply-student-id");
  const classInput = document.getElementById("apply-class");
  const phoneInput = document.getElementById("apply-phone");
  const emailInput = document.getElementById("apply-email");
  const reasonInput = document.getElementById("apply-reason");
  const termsCheck = document.getElementById("apply-terms-check");
  const termsError = document.getElementById("apply-terms-error");

  // เติมข้อมูลตั้งต้นจาก draft หรือโปรไฟล์ผู้ใช้ปัจจุบัน
  nameInput.value = currentApplyDraft.name || (user ? user.name || "" : "");
  phoneInput.value = currentApplyDraft.phone || (user ? user.phone || "" : "");
  emailInput.value = currentApplyDraft.email || (user ? user.email || "" : "");
  idInput.value = currentApplyDraft.studentId || (user ? user.studentId || "" : "");
  classInput.value = currentApplyDraft.classLevel || (user ? user.classLevel || "" : "");
  reasonInput.value = currentApplyDraft.reason || "";
  if (termsCheck) termsCheck.checked = true;

  const fieldPairs = [
    { input: nameInput, error: document.getElementById("apply-name-error") },
    { input: idInput, error: document.getElementById("apply-id-error") },
    { input: classInput, error: document.getElementById("apply-class-error") },
    { input: phoneInput, error: document.getElementById("apply-phone-error") },
    { input: emailInput, error: document.getElementById("apply-email-error") },
    { input: reasonInput, error: document.getElementById("apply-reason-error") }
  ];

  // เคลียร์ข้อผิดพลาดเก่าทุกครั้งที่เปิดฟอร์ม และเมื่อผู้ใช้พิมพ์
  fieldPairs.forEach(pair => {
    FormValidator.clearError(pair.input, pair.error);
    if (pair.input) {
      pair.input.oninput = () => FormValidator.clearError(pair.input, pair.error);
    }
  });

  if (termsError) {
    FormValidator.clearError(null, termsError);
  }
  if (termsCheck) {
    termsCheck.onchange = () => {
      if (termsCheck.checked && termsError) {
        FormValidator.clearError(null, termsError);
      }
    };
  }

  const btnBack = document.getElementById("btn-back-to-detail");
  if (btnBack) {
    btnBack.onclick = () => {
      AppRouter.navigateTo("screen-club-detail", { clubId });
    };
  }

  const form = document.getElementById("form-club-apply");
  if (form) {
    form.onsubmit = (e) => {
      e.preventDefault();

      fieldPairs.forEach(pair => FormValidator.clearError(pair.input, pair.error));
      if (termsError) FormValidator.clearError(null, termsError);

      if (termsCheck && !termsCheck.checked) {
        if (termsError) {
          FormValidator.showError(null, termsError, "กรุณาทำเครื่องหมายยอมรับเงื่อนไขการสมัคร");
        }
        return;
      }

      currentApplyDraft = {
        clubId,
        clubName: club.name,
        name: nameInput.value.trim(),
        studentId: idInput.value.trim(),
        classLevel: classInput.value.trim(),
        phone: phoneInput.value.trim(),
        email: emailInput.value.trim(),
        reason: reasonInput.value.trim(),
        termsAccepted: termsCheck ? termsCheck.checked : true
      };

      const validation = FormValidator.validateApplication(currentApplyDraft);
      if (!validation.isValid) {
        if (validation.errors.name) FormValidator.showError(nameInput, document.getElementById("apply-name-error"), validation.errors.name);
        if (validation.errors.studentId) FormValidator.showError(idInput, document.getElementById("apply-id-error"), validation.errors.studentId);
        if (validation.errors.classLevel) FormValidator.showError(classInput, document.getElementById("apply-class-error"), validation.errors.classLevel);
        if (validation.errors.phone) FormValidator.showError(phoneInput, document.getElementById("apply-phone-error"), validation.errors.phone);
        if (validation.errors.email) FormValidator.showError(emailInput, document.getElementById("apply-email-error"), validation.errors.email);
        if (validation.errors.reason) FormValidator.showError(reasonInput, document.getElementById("apply-reason-error"), validation.errors.reason);
        return;
      }

      // ไปหน้าจอ 6: ตรวจสอบและยืนยันใบสมัครก่อนส่งจริง (ตาม DESIGN.md)
      AppRouter.navigateTo("screen-apply-confirm");
    };
  }
}

// ==========================================================================
// 10. หน้าจอ 6: ตรวจสอบและยืนยันใบสมัคร (Screen 6: Review & Confirm)
// ==========================================================================
function renderApplyConfirm() {
  if (!currentApplyDraft.clubId) {
    AppRouter.navigateTo("screen-club-list");
    return;
  }

  const club = AppState.getClubById(currentApplyDraft.clubId);

  document.getElementById("confirm-club-name").textContent = club ? club.name : "-";
  document.getElementById("confirm-applicant-name").textContent = currentApplyDraft.name || "-";
  document.getElementById("confirm-student-id").textContent = currentApplyDraft.studentId || "-";
  document.getElementById("confirm-class-level").textContent = currentApplyDraft.classLevel || "-";
  document.getElementById("confirm-phone").textContent = currentApplyDraft.phone || "-";
  document.getElementById("confirm-email").textContent = currentApplyDraft.email || "-";
  document.getElementById("confirm-reason").textContent = currentApplyDraft.reason || "-";

  // ปุ่มแก้ไขข้อมูล (กลับไปหน้าจอ 5)
  document.getElementById("btn-edit-apply-draft").onclick = () => {
    AppRouter.navigateTo("screen-apply-form", { clubId: currentApplyDraft.clubId });
  };

  document.getElementById("btn-back-to-apply-form").onclick = () => {
    AppRouter.navigateTo("screen-apply-form", { clubId: currentApplyDraft.clubId });
  };

  // ปุ่มยืนยันส่งใบสมัคร (ส่งข้อมูลไปยัง php/process-form.php เพื่อตรวจฝั่ง Server)
  const confirmSubmitBtn = document.getElementById("btn-submit-final-apply");
  confirmSubmitBtn.onclick = async () => {
    confirmSubmitBtn.disabled = true;
    confirmSubmitBtn.textContent = "กำลังส่งข้อมูลไปยัง PHP Server...";

    const phpRes = await submitFormToPhp("apply", {
      club_id: currentApplyDraft.clubId,
      club_name: club ? club.name : (currentApplyDraft.clubName || ""),
      name: currentApplyDraft.name,
      student_id: currentApplyDraft.studentId,
      class_level: currentApplyDraft.classLevel,
      phone: currentApplyDraft.phone,
      email: currentApplyDraft.email,
      reason: currentApplyDraft.reason,
      terms_accepted: currentApplyDraft.termsAccepted ? "1" : ""
    });

    if (!phpRes.reachable) {
      confirmSubmitBtn.disabled = false;
      confirmSubmitBtn.textContent = "ยืนยันส่งใบสมัคร";
      showToast("⚠️ " + phpRes.message, "error");
      return;
    }

    if (!phpRes.success) {
      confirmSubmitBtn.disabled = false;
      confirmSubmitBtn.textContent = "ยืนยันส่งใบสมัคร";
      const firstErr = phpRes.errors ? Object.values(phpRes.errors)[0] : "";
      showToast(firstErr || phpRes.message || "ข้อมูลไม่ผ่านการตรวจสอบฝั่ง Server", "error");
      return;
    }

    const result = AppState.createApplication({
      clubId: currentApplyDraft.clubId,
      name: currentApplyDraft.name,
      studentId: currentApplyDraft.studentId,
      email: currentApplyDraft.email,
      phone: currentApplyDraft.phone,
      classLevel: currentApplyDraft.classLevel,
      reason: currentApplyDraft.reason
    });

    confirmSubmitBtn.disabled = false;
    confirmSubmitBtn.textContent = "ยืนยันส่งใบสมัคร";

    if (!result.success) {
      showToast(result.message, "error");
      return;
    }

    showToast("📌 " + phpRes.message, "success");

    const createdId = result.application ? result.application.id : null;
    if (createdId && phpRes.summary_html) {
      lastPhpSummaryByAppId[createdId] = phpRes.summary_html;
    }
    currentApplyDraft = { clubId: null, clubName: "", name: "", studentId: "", classLevel: "", phone: "", email: "", reason: "", termsAccepted: true };
    AppRouter.navigateTo("screen-status", createdId ? { appId: createdId } : {});
  };
}

// ==========================================================================
// 11. หน้าจอ 8: หน้าตรวจสอบสถานะการสมัคร (Screen 8: Application Status)
// ==========================================================================
function renderStatusAndProfile(params = {}) {
  const user = AppState.getCurrentUser();
  const applications = user ? AppState.getUserApplications(user.id) : [];

  // แอปพลิเคชันล่าสุดอยู่ที่ index 0 (เนื่องจาก createApplication ใช้ unshift) หรือตาม appId ที่เลือก
  let activeApp = null;
  if (applications.length > 0) {
    if (params && params.appId) {
      activeApp = applications.find(a => a.id === params.appId) || applications[0];
    } else {
      activeApp = applications[0];
    }
  }

  // ผูกปุ่มย้อนกลับและปุ่มกลับหน้าหลัก
  const btnBack = document.getElementById("btn-status-back");
  if (btnBack) {
    btnBack.onclick = () => AppRouter.navigateTo("screen-home");
  }

  const btnHome = document.getElementById("btn-status-go-home");
  if (btnHome) {
    btnHome.onclick = () => AppRouter.navigateTo("screen-home");
  }

  const headingEl = document.getElementById("status-main-heading");
  const subHeadingEl = document.getElementById("status-sub-heading");
  const iconCircle = document.getElementById("status-main-icon-circle");
  const stepperCard = document.querySelector(".status-stepper-card");

  const stepBadge2 = document.getElementById("step-badge-2");
  const stepBadge3 = document.getElementById("step-badge-3");
  const stepLabel3 = document.getElementById("step-label-3");
  const stepTime1 = document.getElementById("step-time-1");
  const stepTime2 = document.getElementById("step-time-2");
  const stepTime3 = document.getElementById("step-time-3");
  const extraCard = document.getElementById("status-extra-details-card");
  const historyContainer = document.getElementById("status-applications-history");

  if (!activeApp) {
    if (stepperCard) stepperCard.style.display = "none";
    if (historyContainer) historyContainer.style.display = "none";

    if (headingEl) {
      headingEl.textContent = "ยังไม่มีใบสมัครชมรม";
      headingEl.style.color = "#1E293B";
    }
    if (iconCircle) {
      iconCircle.style.background = "linear-gradient(135deg, #94A3B8 0%, #64748B 100%)";
      iconCircle.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
          <polyline points="14 2 14 8 20 8"></polyline>
          <line x1="12" y1="18" x2="12" y2="12"></line>
          <line x1="9" y1="15" x2="15" y2="15"></line>
        </svg>
      `;
    }
    if (subHeadingEl) {
      subHeadingEl.innerHTML = `คุณยังไม่ได้ส่งใบสมัครเข้าชมรมใดๆ<br>เลือกชมรมที่สนใจเพื่อเริ่มต้นสมัครได้เลย`;
    }
    if (extraCard) {
      extraCard.innerHTML = `
        <div style="text-align: center; padding: 6px 0;">
          <p style="font-size: 13px; color: #64748B; margin-bottom: 10px;">
            เมื่อคุณส่งใบสมัครแล้ว สามารถติดตามผลการพิจารณาได้ที่หน้านี้
          </p>
          <button type="button" id="btn-empty-explore-clubs" class="btn btn-sm btn-primary" style="border-radius: 9999px; background: #EE5253; border-color: #EE5253;">
            🧭 สำรวจชมรมที่เปิดรับ
          </button>
        </div>
      `;
      const exploreBtn = document.getElementById("btn-empty-explore-clubs");
      if (exploreBtn) {
        exploreBtn.onclick = () => AppRouter.navigateTo("screen-club-list");
      }
    }
    return;
  }

  if (stepperCard) stepperCard.style.display = "flex";

  const club = AppState.getClubById(activeApp.clubId);
  const clubName = club ? club.name : (activeApp.clubName || "ชมรม");
  const applicantName = user ? user.name : (activeApp.studentName || "-");
  const applicantStudentId = user ? user.studentId : (activeApp.studentId || "-");
  const applicantEmail = user ? user.email : (activeApp.email || "-");

  if (stepTime1) stepTime1.textContent = activeApp.submittedAt || "เรียบร้อย";

  if (activeApp.status === "อนุมัติ" || activeApp.status === "approved") {
    if (subHeadingEl) {
      subHeadingEl.innerHTML = `ยินดีด้วย! คุณเป็นสมาชิก<br><strong style="color: #0F172A;">${clubName}</strong> แล้ว`;
    }
    if (headingEl) {
      headingEl.textContent = "สมัครสำเร็จ!";
      headingEl.style.color = "#059669";
    }
    if (iconCircle) {
      iconCircle.style.background = "linear-gradient(135deg, #10B981 0%, #059669 100%)";
      iconCircle.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
      `;
    }
    if (stepBadge2) {
      stepBadge2.className = "stepper-badge";
      stepBadge2.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
    }
    if (stepTime2) stepTime2.textContent = "ผ่านการตรวจสอบแล้ว";
    if (stepBadge3) {
      stepBadge3.className = "stepper-badge";
      stepBadge3.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
    }
    if (stepLabel3) stepLabel3.textContent = "อนุมัติแล้ว";
    if (stepTime3) stepTime3.textContent = activeApp.reviewedAt || "ยินดีด้วย คุณได้เป็นสมาชิกชมรมแล้ว";

    if (extraCard) {
      extraCard.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #E2E8F0; padding-bottom: 6px; margin-bottom: 6px;">
          <span style="font-weight: 700; color: #0F172A;">รหัสใบสมัคร: ${activeApp.id}</span>
          <span class="badge badge-approved" style="font-size: 11px;">✓ อนุมัติแล้ว</span>
        </div>
        <div>👤 <strong>ผู้สมัคร:</strong> ${applicantName} (${applicantStudentId})</div>
        <div>📞 <strong>เบอร์โทร:</strong> ${activeApp.phone || "-"} | ✉️ ${applicantEmail}</div>
      `;
    }
  } else if (activeApp.status === "ไม่อนุมัติ" || activeApp.status === "rejected") {
    if (subHeadingEl) {
      subHeadingEl.innerHTML = `ใบสมัครเข้า<strong style="color: #0F172A;">${clubName}</strong><br>ไม่ผ่านการพิจารณา`;
    }
    if (headingEl) {
      headingEl.textContent = "ไม่ผ่านการอนุมัติ";
      headingEl.style.color = "#EF4444";
    }
    if (iconCircle) {
      iconCircle.style.background = "linear-gradient(135deg, #EF4444 0%, #DC2626 100%)";
      iconCircle.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
          <line x1="18" y1="6" x2="6" y2="18"></line>
          <line x1="6" y1="6" x2="18" y2="18"></line>
        </svg>
      `;
    }
    if (stepBadge2) {
      stepBadge2.className = "stepper-badge";
      stepBadge2.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
    }
    if (stepTime2) stepTime2.textContent = "ตรวจสอบเสร็จสิ้น";
    if (stepBadge3) {
      stepBadge3.className = "stepper-badge badge-rejected";
      stepBadge3.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`;
    }
    if (stepLabel3) stepLabel3.textContent = "ไม่อนุมัติ";
    if (stepTime3) stepTime3.textContent = activeApp.reviewedAt ? `พิจารณาเมื่อ ${activeApp.reviewedAt}` : "ไม่ผ่านเกณฑ์";

    if (extraCard) {
      extraCard.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #E2E8F0; padding-bottom: 6px; margin-bottom: 6px;">
          <span style="font-weight: 700; color: #0F172A;">รหัสใบสมัคร: ${activeApp.id}</span>
          <span class="badge badge-rejected" style="font-size: 11px;">✕ ไม่อนุมัติ</span>
        </div>
        <div>👤 <strong>ผู้สมัคร:</strong> ${applicantName} (${applicantStudentId})</div>
        <div style="color: #DC2626; font-size: 12.5px; margin-top: 6px; background: #FEF2F2; padding: 8px 10px; border-radius: 8px; border-left: 3px solid #EF4444;">
          ⚠️ <strong>เหตุผล:</strong> ${activeApp.rejectReason || "ไม่ผ่านเกณฑ์หรือสมาชิกเต็ม"}
        </div>
      `;
    }
  } else {
    // สถานะ: รอตรวจสอบ (Pending)
    if (subHeadingEl) {
      subHeadingEl.innerHTML = `คุณได้ส่งใบสมัคร<strong style="color: #0F172A;">${clubName}</strong> แล้ว<br>อยู่ระหว่างรอครูที่ปรึกษาพิจารณา`;
    }
    if (headingEl) {
      headingEl.textContent = "รอผลการพิจารณา";
      headingEl.style.color = "#D97706";
    }
    if (iconCircle) {
      iconCircle.style.background = "linear-gradient(135deg, #F59E0B 0%, #D97706 100%)";
      iconCircle.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="9"></circle>
          <polyline points="12 7 12 12 15 15"></polyline>
        </svg>
      `;
    }
    if (stepBadge2) {
      stepBadge2.className = "stepper-badge badge-pending";
      stepBadge2.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"></circle><polyline points="12 7 12 12 15 15"></polyline></svg>`;
    }
    if (stepTime2) stepTime2.textContent = "ครูที่ปรึกษากำลังตรวจสอบ";
    if (stepBadge3) {
      stepBadge3.className = "stepper-badge";
      stepBadge3.style.background = "#CBD5E1";
      stepBadge3.style.boxShadow = "none";
      stepBadge3.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"></circle></svg>`;
    }
    if (stepLabel3) stepLabel3.textContent = "รออนุมัติ";
    if (stepTime3) stepTime3.textContent = "รอผลการพิจารณาจากชมรม";

    if (extraCard) {
      extraCard.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #E2E8F0; padding-bottom: 6px; margin-bottom: 6px;">
          <span style="font-weight: 700; color: #0F172A;">รหัสใบสมัคร: ${activeApp.id}</span>
          <span class="badge badge-pending" style="font-size: 11px;">● รอตรวจสอบ</span>
        </div>
        <div>👤 <strong>ผู้สมัคร:</strong> ${applicantName} (${applicantStudentId})</div>
        <div>📞 <strong>เบอร์โทร:</strong> ${activeApp.phone || "-"} | ✉️ ${applicantEmail}</div>
        <button type="button" id="btn-withdraw-active-app" class="btn-withdraw-app">
          🗑️ ยกเลิกใบสมัครนี้ (จำลอง)
        </button>
      `;
      const withdrawBtn = document.getElementById("btn-withdraw-active-app");
      if (withdrawBtn) {
        withdrawBtn.onclick = () => {
          if (confirm(`ยืนยันยกเลิกใบสมัครเข้า '${clubName}' (${activeApp.id}) ใช่หรือไม่?`)) {
            const res = AppState.withdrawApplication(activeApp.id);
            showToast(res.message, res.success ? "info" : "error");
            AppRouter.refreshNav();
            renderStatusAndProfile();
          }
        };
      }
    }
  }

  // รีเซ็ต inline style ของ stepBadge3 กรณีสถานะไม่ใช่ว่ารอตรวจสอบ
  if (stepBadge3 && activeApp.status !== "รอตรวจสอบ") {
    stepBadge3.style.background = "";
    stepBadge3.style.boxShadow = "";
  }

  // แสดงข้อมูลที่ PHP Server ได้รับและตรวจสอบแล้ว (ถ้าเพิ่งส่งในรอบการใช้งานนี้)
  if (extraCard && lastPhpSummaryByAppId[activeApp.id]) {
    extraCard.insertAdjacentHTML("beforeend", lastPhpSummaryByAppId[activeApp.id]);
  }

  // แสดงรายการใบสมัครทั้งหมดของผู้ใช้ เพื่อให้สลับดูแต่ละชมรมได้
  if (historyContainer) {
    if (applications.length > 1) {
      historyContainer.style.display = "flex";
      historyContainer.innerHTML = `
        <div class="status-history-title">📂 ใบสมัครทั้งหมดของคุณ (${applications.length} รายการ)</div>
      ` + applications.map(a => {
        const isCurrent = a.id === activeApp.id;
        const badgeCls = a.status === "อนุมัติ" ? "badge-approved" : (a.status === "ไม่อนุมัติ" ? "badge-rejected" : "badge-pending");
        return `
          <div class="status-history-item ${isCurrent ? "active" : ""}" data-app-id="${a.id}">
            <div style="min-width: 0;">
              <div style="font-size: 13px; font-weight: 700; color: #0F172A; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${a.clubName}</div>
              <div style="font-size: 11px; color: #64748B;">${a.id} • ${a.submittedAt}</div>
            </div>
            <span class="badge ${badgeCls}" style="font-size: 10px; flex-shrink: 0;">${a.status}</span>
          </div>
        `;
      }).join("");

      historyContainer.querySelectorAll(".status-history-item").forEach(item => {
        item.onclick = () => {
          renderStatusAndProfile({ appId: item.dataset.appId });
        };
      });
    } else {
      historyContainer.style.display = "none";
      historyContainer.innerHTML = "";
    }
  }
}

// ==========================================================================
// 11.5 หน้าจอโปรไฟล์ของฉัน (Screen Profile - FR-02, FR-10)
// ==========================================================================
function renderProfileScreen() {
  const user = AppState.getCurrentUser();
  if (!user) return;

  const btnBack = document.getElementById("btn-profile-back");
  if (btnBack) {
    btnBack.onclick = () => AppRouter.navigateTo("screen-home");
  }

  const avatarImg = document.getElementById("profile-avatar-img");
  const avatarFallback = document.getElementById("profile-avatar-fallback");
  if (user.avatar && avatarImg && avatarFallback) {
    avatarImg.src = user.avatar;
    avatarImg.style.display = "block";
    avatarFallback.style.display = "none";
  } else if (avatarImg && avatarFallback) {
    avatarImg.style.display = "none";
    avatarFallback.style.display = "block";
  }

  const roleText = user.role === "admin"
    ? "ผู้ดูแลระบบ / ครูที่ปรึกษา"
    : (user.role === "member" ? "สมาชิกชมรม" : "นักเรียน / ผู้สมัคร");

  document.getElementById("profile-user-name").textContent = user.name || "-";
  document.getElementById("profile-role-badge").textContent = roleText;
  document.getElementById("profile-student-id").textContent = user.studentId || "-";
  document.getElementById("profile-class-level").textContent = user.classLevel || "-";
  document.getElementById("profile-phone").textContent = user.phone || "ยังไม่ได้ระบุ";
  document.getElementById("profile-email").textContent = user.email || "-";

  // สรุปรายการชมรม / ใบสมัครของฉัน
  const summaryEl = document.getElementById("profile-clubs-summary");
  const userApps = AppState.getUserApplications(user.id);
  if (summaryEl) {
    if (userApps.length === 0) {
      summaryEl.innerHTML = `
        <div style="font-size: 13px; color: #64748B; text-align: center; padding: 8px 0;">
          ยังไม่มีข้อมูลการสมัครชมรม
        </div>
      `;
    } else {
      summaryEl.innerHTML = userApps.map(a => {
        const badgeCls = a.status === "อนุมัติ" ? "badge-approved" : (a.status === "ไม่อนุมัติ" ? "badge-rejected" : "badge-pending");
        return `
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 10px; background: #F8FAFC; border-radius: 10px; border: 1px solid #E2E8F0; gap: 8px;">
            <div style="min-width: 0;">
              <div style="font-size: 13px; font-weight: 700; color: #0F172A; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${a.clubName}</div>
              <div style="font-size: 11px; color: #64748B;">${a.id}</div>
            </div>
            <span class="badge ${badgeCls}" style="font-size: 10.5px; flex-shrink: 0;">${a.status}</span>
          </div>
        `;
      }).join("");
    }
  }

  const goStatusBtn = document.getElementById("btn-profile-go-status");
  if (goStatusBtn) {
    goStatusBtn.onclick = () => AppRouter.navigateTo("screen-status");
  }

  const logoutBtn = document.getElementById("btn-profile-logout");
  if (logoutBtn) {
    logoutBtn.onclick = () => {
      AppState.setCurrentUser(null);
      showToast("ออกจากระบบแล้ว (จำลอง)", "info");
      AppRouter.clearHistory();
      AppRouter.navigateTo("screen-welcome");
    };
  }
}

// โมดอลแก้ไขข้อมูลส่วนตัว (FR-10)
function initProfileEditModal() {
  const btnOpen = document.getElementById("btn-open-edit-profile");
  const form = document.getElementById("form-edit-profile");
  const phoneInput = document.getElementById("edit-profile-phone");
  const emailInput = document.getElementById("edit-profile-email");
  const classInput = document.getElementById("edit-profile-class");
  const phoneErr = document.getElementById("edit-phone-error");
  const emailErr = document.getElementById("edit-email-error");
  const classErr = document.getElementById("edit-class-error");

  if (!btnOpen || !form) return;

  [
    { input: phoneInput, error: phoneErr },
    { input: emailInput, error: emailErr },
    { input: classInput, error: classErr }
  ].forEach(pair => {
    if (pair.input) {
      pair.input.addEventListener("input", () => FormValidator.clearError(pair.input, pair.error));
    }
  });

  btnOpen.onclick = () => {
    const user = AppState.getCurrentUser();
    if (!user) return;
    FormValidator.clearError(phoneInput, phoneErr);
    FormValidator.clearError(emailInput, emailErr);
    FormValidator.clearError(classInput, classErr);
    phoneInput.value = user.phone || "";
    emailInput.value = user.email || "";
    classInput.value = user.classLevel || "";
    openModal("modal-edit-profile");
  };

  form.onsubmit = async (e) => {
    e.preventDefault();
    const user = AppState.getCurrentUser();
    if (!user) return;

    FormValidator.clearError(phoneInput, phoneErr);
    FormValidator.clearError(emailInput, emailErr);
    FormValidator.clearError(classInput, classErr);

    const validation = FormValidator.validateProfileUpdate({
      phone: phoneInput.value,
      email: emailInput.value,
      classLevel: classInput.value
    });

    if (!validation.isValid) {
      if (validation.errors.phone) FormValidator.showError(phoneInput, phoneErr, validation.errors.phone);
      if (validation.errors.email) FormValidator.showError(emailInput, emailErr, validation.errors.email);
      if (validation.errors.classLevel) FormValidator.showError(classInput, classErr, validation.errors.classLevel);
      return;
    }

    const submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    const phpRes = await submitFormToPhp("edit_profile", {
      phone: phoneInput.value,
      email: emailInput.value,
      class_level: classInput.value
    });

    if (submitBtn) submitBtn.disabled = false;

    if (!phpRes.reachable) {
      showToast("⚠️ " + phpRes.message, "error");
      return;
    }

    if (!phpRes.success) {
      if (phpRes.errors) {
        if (phpRes.errors.phone) FormValidator.showError(phoneInput, phoneErr, phpRes.errors.phone);
        if (phpRes.errors.email) FormValidator.showError(emailInput, emailErr, phpRes.errors.email);
        if (phpRes.errors.class_level) FormValidator.showError(classInput, classErr, phpRes.errors.class_level);
      }
      showToast(phpRes.message || "ข้อมูลไม่ผ่านการตรวจสอบฝั่ง Server", "error");
      return;
    }

    const result = AppState.updateUserProfile(user.id, {
      phone: phoneInput.value,
      email: emailInput.value,
      classLevel: classInput.value
    });

    if (!result.success) {
      FormValidator.showError(emailInput, emailErr, result.message);
      showToast(result.message, "error");
      return;
    }

    closeModal("modal-edit-profile");
    showToast("📌 " + phpRes.message, "success");
    if (AppRouter.getCurrentScreen() === "screen-profile") {
      renderProfileScreen();
    } else if (AppRouter.getCurrentScreen() === "screen-status") {
      renderStatusAndProfile();
    }
    updateHeaderAndRoleBar(AppState.getCurrentUser());
    if (phpRes.summary_html) {
      showPhpResultModal("🖥️ ข้อมูลแก้ไขโปรไฟล์ที่ส่งไปยัง PHP", phpRes.summary_html);
    }
  };
}

// ==========================================================================
// 12. หน้าจอ 8: การแจ้งเตือน (Screen 8: Notifications)
// ==========================================================================
function renderNotifications() {
  const user = AppState.getCurrentUser();
  if (!user) return;

  const btnBack = document.getElementById("btn-notif-back");
  if (btnBack) {
    btnBack.onclick = () => AppRouter.goBack();
  }

  const notifications = AppState.getNotifications(user.id);
  const container = document.getElementById("notifications-list-container");

  if (notifications.length === 0) {
    container.innerHTML = `
      <div class="card" style="text-align: center; color: var(--text-muted); padding: 32px 16px;">
        <p style="font-size: 28px;">🔔</p>
        <p>ยังไม่มีการแจ้งเตือนใหม่</p>
      </div>
    `;
    return;
  }

  container.innerHTML = notifications.map(n => {
    let icon = "🔔";
    if (n.type === "approved") icon = "✅";
    if (n.type === "rejected") icon = "❌";

    return `
      <div class="card notif-card ${n.isRead ? '' : 'unread'}" data-id="${n.id}" data-app-id="${n.applicationId || ''}" style="cursor: pointer; border-left: 4px solid ${n.type === 'approved' ? 'var(--accent-green)' : (n.type === 'rejected' ? 'var(--accent-red)' : 'var(--primary-blue)')};">
        <div style="display: flex; gap: 10px; align-items: flex-start;">
          <span style="font-size: 20px;">${icon}</span>
          <div style="flex: 1;">
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px;">
              <h4 style="font-size: 14px; font-weight: 700; color: var(--text-main);">
                ${!n.isRead ? '<span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:#EE5253;margin-right:5px;vertical-align:middle;"></span>' : ''}${n.title}
              </h4>
              <span style="font-size: 11px; color: var(--text-muted); flex-shrink: 0;">${n.timestamp}</span>
            </div>
            <p style="font-size: 13px; color: var(--text-muted); margin-top: 4px;">${n.message}</p>
          </div>
        </div>
      </div>
    `;
  }).join("");

  // แตะรายการเพื่อทำเครื่องหมายว่าอ่านแล้วและพาไปยังหน้าที่เกี่ยวข้องตามบทบาท
  container.querySelectorAll(".notif-card").forEach(card => {
    card.onclick = () => {
      const notifId = card.dataset.id;
      const appId = card.dataset.appId;
      AppState.markNotificationAsRead(notifId);
      AppRouter.refreshNav();
      if (user.role === "admin") {
        if (appId) {
          AppRouter.navigateTo("screen-admin-review", { appId });
        } else {
          AppRouter.navigateTo("screen-admin-dashboard");
        }
      } else {
        AppRouter.navigateTo("screen-status", appId ? { appId } : {});
      }
    };
  });

  // ปุ่มทำเครื่องหมายว่าอ่านแล้วทั้งหมด
  const markAllBtn = document.getElementById("btn-mark-all-read");
  if (markAllBtn) {
    markAllBtn.onclick = () => {
      AppState.markNotificationsAsRead(user.id);
      AppRouter.refreshNav();
      renderNotifications();
      showToast("ทำเครื่องหมายว่าอ่านแล้วทั้งหมด (จำลอง)", "info");
    };
  }
}

// ==========================================================================
// 13. ภาพรวมและรายการคำขอสำหรับผู้ดูแล (Admin Dashboard & Requests)
// ==========================================================================
function renderAdminDashboard() {
  const applications = AppState.getApplications();
  const filterSelect = document.getElementById("admin-requests-filter");
  const container = document.getElementById("admin-requests-list");

  function filterAndRender() {
    const filter = filterSelect.value;
    const filtered = applications.filter(a => filter === "all" || a.status === filter);

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="card" style="text-align: center; color: var(--text-muted); padding: 24px;">
          ไม่มีใบสมัครที่ตรงกับตัวกรอง
        </div>
      `;
      return;
    }

    container.innerHTML = filtered.map(app => {
      let badgeHtml = "";
      if (app.status === "รอตรวจสอบ") badgeHtml = `<span class="badge badge-pending">● รอตรวจสอบ</span>`;
      else if (app.status === "อนุมัติ") badgeHtml = `<span class="badge badge-approved">✓ อนุมัติ</span>`;
      else badgeHtml = `<span class="badge badge-rejected">✕ ไม่อนุมัติ</span>`;

      return `
        <div class="card" style="display: flex; flex-direction: column; gap: 8px;">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <span style="font-size: 12px; font-weight: 700; color: var(--primary-blue);">${app.id}</span>
            ${badgeHtml}
          </div>
          <div>
            <h4 style="font-size: 15px; font-weight: 700;">${app.studentName} (${app.studentId})</h4>
            <div style="font-size: 13px; color: var(--text-muted);">
              ชมรม: <strong>${app.clubName}</strong> | ชั้น: ${app.classLevel}
            </div>
            <div style="font-size: 12px; color: var(--text-muted); margin-top: 2px;">
              ยื่นเมื่อ: ${app.submittedAt}
            </div>
          </div>
          <div style="display: flex; justify-content: flex-end; border-top: 1px solid #F1F5F9; padding-top: 8px;">
            <button class="btn btn-sm btn-outline-primary btn-review-app" data-id="${app.id}">
              ดูรายละเอียด / พิจารณา
            </button>
          </div>
        </div>
      `;
    }).join("");

    container.querySelectorAll(".btn-review-app").forEach(btn => {
      btn.onclick = () => {
        AppRouter.navigateTo("screen-admin-review", { appId: btn.dataset.id });
      };
    });
  }

  filterSelect.onchange = filterAndRender;
  filterAndRender();
}

// ==========================================================================
// 14. หน้าจอ 9: ผู้ดูแล --- รายละเอียดและพิจารณาใบสมัคร (Screen 9: Admin Review)
// ==========================================================================
function renderAdminReview(appId) {
  currentReviewAppId = appId;
  const app = AppState.getApplicationById(appId);
  if (!app) {
    AppRouter.navigateTo("screen-admin-dashboard");
    return;
  }

  const club = AppState.getClubById(app.clubId);

  document.getElementById("review-app-id").textContent = app.id;
  document.getElementById("review-applicant-name").textContent = app.studentName;
  document.getElementById("review-student-id").textContent = app.studentId;
  document.getElementById("review-club-name").textContent = app.clubName;
  document.getElementById("review-class-level").textContent = app.classLevel;
  document.getElementById("review-phone").textContent = app.phone;
  document.getElementById("review-email").textContent = app.email;
  document.getElementById("review-reason").textContent = app.reason;
  document.getElementById("review-submitted-at").textContent = app.submittedAt;

  // โควตาชมรมปัจจุบัน
  const quotaBox = document.getElementById("review-club-quota-box");
  if (club) {
    const isFull = club.currentMembers >= club.quota;
    quotaBox.innerHTML = `
      จำนวนสมาชิกปัจจุบัน: <strong>${club.currentMembers} / ${club.quota} คน</strong>
      ${isFull ? '<span style="color: var(--accent-red); margin-left: 8px;">(สมาชิกเต็มโควตาแล้ว)</span>' : ''}
    `;
  }

  // ป้ายสถานะปัจจุบัน
  const statusContainer = document.getElementById("review-current-status");
  if (app.status === "รอตรวจสอบ") {
    statusContainer.innerHTML = `<span class="badge badge-pending">● สถานะปัจจุบัน: รอตรวจสอบ</span>`;
  } else if (app.status === "อนุมัติ") {
    statusContainer.innerHTML = `<span class="badge badge-approved">✓ สถานะปัจจุบัน: อนุมัติแล้ว</span>`;
  } else {
    statusContainer.innerHTML = `<span class="badge badge-rejected">✕ สถานะปัจจุบัน: ไม่อนุมัติ (${app.rejectReason})</span>`;
  }

  const rejectInput = document.getElementById("admin-reject-reason-input");
  const rejectError = document.getElementById("admin-reject-error");
  FormValidator.clearError(rejectInput, rejectError);
  rejectInput.value = app.rejectReason || "";
  rejectInput.oninput = () => FormValidator.clearError(rejectInput, rejectError);

  // ปุ่มอนุมัติ
  const approveBtn = document.getElementById("btn-admin-approve");
  const isAlreadyApproved = app.status === "อนุมัติ";
  const isClubFull = club && club.currentMembers >= club.quota;

  if (isAlreadyApproved) {
    approveBtn.disabled = true;
    approveBtn.textContent = "✓ ใบสมัครนี้ได้รับการอนุมัติแล้ว";
  } else if (isClubFull) {
    approveBtn.disabled = true;
    approveBtn.textContent = "ไม่สามารถอนุมัติได้ (สมาชิกเต็มโควตา)";
  } else {
    approveBtn.disabled = false;
    approveBtn.textContent = "✓ อนุมัติการเข้าชมรม";
  }

  approveBtn.onclick = () => {
    const result = AppState.reviewApplication(app.id, "อนุมัติ");
    if (!result.success) {
      showToast(result.message, "error");
      return;
    }
    showToast("📌 " + result.message, "success");
    AppRouter.navigateTo("screen-admin-dashboard");
  };

  // ปุ่มไม่อนุมัติ
  const rejectBtn = document.getElementById("btn-admin-reject");
  rejectBtn.disabled = app.status === "ไม่อนุมัติ";
  rejectBtn.textContent = app.status === "ไม่อนุมัติ" ? "✕ สถานะปัจจุบัน: ไม่อนุมัติแล้ว" : "✕ ไม่อนุมัติ";

  rejectBtn.onclick = () => {
    const validation = FormValidator.validateRejectionReason(rejectInput.value);
    if (!validation.isValid) {
      FormValidator.showError(rejectInput, rejectError, validation.error);
      return;
    }

    const result = AppState.reviewApplication(app.id, "ไม่อนุมัติ", rejectInput.value);
    if (!result.success) {
      showToast(result.message, "error");
      return;
    }
    showToast("📌 " + result.message, "info");
    AppRouter.navigateTo("screen-admin-dashboard");
  };

  document.getElementById("btn-back-to-admin-dashboard").onclick = () => {
    AppRouter.navigateTo("screen-admin-dashboard");
  };
}

// ==========================================================================
// 15. หน้าจอ 10: ผู้ดูแล --- จัดการข้อมูลสมาชิก (Screen 10: Manage Members)
// ==========================================================================
function renderAdminMembers() {
  const searchInput = document.getElementById("member-search-input");
  const clubFilter = document.getElementById("member-club-filter");
  const statusFilter = document.getElementById("member-status-filter");
  const container = document.getElementById("members-cards-container");

  // เติมตัวเลือกชมรมในดรอปดาวน์ (รักษาค่าเดิมถ้ามี)
  const prevClub = clubFilter.value || "all";
  const clubs = AppState.getClubs();
  clubFilter.innerHTML = `<option value="all">ทุกชมรม</option>` +
    clubs.map(c => `<option value="${c.id}">${c.name}</option>`).join("");
  if ([...clubFilter.options].some(o => o.value === prevClub)) {
    clubFilter.value = prevClub;
  }

  function openAdminMemberModal(item, focusEdit = false) {
    const form = document.getElementById("form-admin-edit-member");
    const phoneInput = document.getElementById("adm-mem-phone");
    const emailInput = document.getElementById("adm-mem-email");
    const classInput = document.getElementById("adm-mem-class");
    const phoneErr = document.getElementById("adm-mem-phone-error");
    const emailErr = document.getElementById("adm-mem-email-error");
    const classErr = document.getElementById("adm-mem-class-error");

    document.getElementById("admin-member-modal-title").textContent = focusEdit
      ? "✏️ แก้ไขข้อมูลสมาชิกชมรม"
      : "👤 รายละเอียดสมาชิกชมรม";
    document.getElementById("adm-mem-name").textContent = item.studentName;
    document.getElementById("adm-mem-student-id").textContent = item.studentId;
    document.getElementById("adm-mem-club").textContent = item.clubName;
    document.getElementById("adm-mem-status").textContent = item.status;

    const admIdHidden = document.getElementById("adm-mem-id-hidden");
    const admNameHidden = document.getElementById("adm-mem-name-hidden");
    if (admIdHidden) admIdHidden.value = item.studentId || "";
    if (admNameHidden) admNameHidden.value = item.studentName || "";

    FormValidator.clearError(phoneInput, phoneErr);
    FormValidator.clearError(emailInput, emailErr);
    FormValidator.clearError(classInput, classErr);

    phoneInput.value = item.phone || "";
    emailInput.value = item.email || "";
    classInput.value = item.classLevel || "";

    phoneInput.oninput = () => FormValidator.clearError(phoneInput, phoneErr);
    emailInput.oninput = () => FormValidator.clearError(emailInput, emailErr);
    classInput.oninput = () => FormValidator.clearError(classInput, classErr);

    form.onsubmit = async (e) => {
      e.preventDefault();
      FormValidator.clearError(phoneInput, phoneErr);
      FormValidator.clearError(emailInput, emailErr);
      FormValidator.clearError(classInput, classErr);

      const validation = FormValidator.validateProfileUpdate({
        phone: phoneInput.value,
        email: emailInput.value,
        classLevel: classInput.value
      });

      if (!validation.isValid) {
        if (validation.errors.phone) FormValidator.showError(phoneInput, phoneErr, validation.errors.phone);
        if (validation.errors.email) FormValidator.showError(emailInput, emailErr, validation.errors.email);
        if (validation.errors.classLevel) FormValidator.showError(classInput, classErr, validation.errors.classLevel);
        return;
      }

      const submitBtn = document.getElementById("btn-adm-mem-save");
      if (submitBtn) submitBtn.disabled = true;

      const phpRes = await submitFormToPhp("admin_edit_member", {
        student_id: item.studentId || "",
        student_name: item.studentName || "",
        phone: phoneInput.value,
        email: emailInput.value,
        class_level: classInput.value
      });

      if (submitBtn) submitBtn.disabled = false;

      if (!phpRes.reachable) {
        showToast("⚠️ " + phpRes.message, "error");
        return;
      }

      if (!phpRes.success) {
        if (phpRes.errors) {
          if (phpRes.errors.phone) FormValidator.showError(phoneInput, phoneErr, phpRes.errors.phone);
          if (phpRes.errors.email) FormValidator.showError(emailInput, emailErr, phpRes.errors.email);
          if (phpRes.errors.class_level) FormValidator.showError(classInput, classErr, phpRes.errors.class_level);
        }
        showToast(phpRes.message || "ข้อมูลไม่ผ่านการตรวจสอบฝั่ง Server", "error");
        return;
      }

      const res = AppState.updateUserProfile(item.userId, {
        phone: phoneInput.value,
        email: emailInput.value,
        classLevel: classInput.value
      });

      if (!res.success) {
        FormValidator.showError(emailInput, emailErr, res.message);
        showToast(res.message, "error");
        return;
      }

      closeModal("modal-admin-member");
      showToast("📌 " + phpRes.message, "success");
      filterAndDisplay();
      if (phpRes.summary_html) {
        showPhpResultModal("🖥️ ข้อมูลสมาชิกที่ส่งไปยัง PHP", phpRes.summary_html);
      }
    };

    openModal("modal-admin-member");
    if (focusEdit) {
      setTimeout(() => phoneInput.focus(), 100);
    }
  }

  function filterAndDisplay() {
    const query = searchInput.value.trim().toLowerCase();
    const selClub = clubFilter.value;
    const selStatus = statusFilter.value;

    const applications = AppState.getApplications();

    const filtered = applications.filter(app => {
      const matchQuery = !query ||
        app.studentName.toLowerCase().includes(query) ||
        app.studentId.toLowerCase().includes(query);
      const matchClub = selClub === "all" || app.clubId === selClub;
      const matchStatus = selStatus === "all" || app.status === selStatus;
      return matchQuery && matchClub && matchStatus;
    });

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="card" style="text-align: center; color: var(--text-muted); padding: 24px;">
          ไม่พบข้อมูลสมาชิกหรือคำขอที่ตรงกับเงื่อนไข
        </div>
      `;
      return;
    }

    container.innerHTML = filtered.map(app => {
      let badge = "";
      if (app.status === "อนุมัติ") badge = `<span class="badge badge-approved">✓ สมาชิกชมรม</span>`;
      else if (app.status === "รอตรวจสอบ") badge = `<span class="badge badge-pending">● รอตรวจสอบ</span>`;
      else badge = `<span class="badge badge-rejected">✕ ไม่อนุมัติ</span>`;

      return `
        <div class="card">
          <div style="display: flex; justify-content: space-between; align-items: flex-start;">
            <div>
              <h4 style="font-size: 15px; font-weight: 700;">${app.studentName}</h4>
              <div style="font-size: 12px; color: var(--text-muted);">รหัสนักเรียน: ${app.studentId} | ชั้น: ${app.classLevel}</div>
              <div style="font-size: 13px; color: var(--primary-blue); font-weight: 600; margin-top: 4px;">${app.clubName}</div>
            </div>
            ${badge}
          </div>
          <div style="font-size: 12px; color: var(--text-muted); margin-top: 8px; border-top: 1px solid #F1F5F9; padding-top: 8px;">
            <div>โทร: ${app.phone} | อีเมล: ${app.email}</div>
          </div>
          <div style="display: flex; gap: 8px; justify-content: flex-end; margin-top: 8px;">
            <button class="btn btn-sm btn-outline btn-member-detail" data-id="${app.id}">ดูข้อมูล</button>
            <button class="btn btn-sm btn-outline-primary btn-member-edit" data-id="${app.id}">แก้ไขข้อมูลติดต่อ</button>
          </div>
        </div>
      `;
    }).join("");

    // ผูกปุ่มดูข้อมูล (เปิดโมดอลแทน alert)
    container.querySelectorAll(".btn-member-detail").forEach(btn => {
      btn.onclick = () => {
        const item = AppState.getApplicationById(btn.dataset.id);
        if (item) openAdminMemberModal(item, false);
      };
    });

    // ผูกปุ่มแก้ไข (เปิดโมดอลแทน prompt พร้อม Validation)
    container.querySelectorAll(".btn-member-edit").forEach(btn => {
      btn.onclick = () => {
        const item = AppState.getApplicationById(btn.dataset.id);
        if (item) openAdminMemberModal(item, true);
      };
    });
  }

  searchInput.oninput = filterAndDisplay;
  clubFilter.onchange = filterAndDisplay;
  statusFilter.onchange = filterAndDisplay;
  filterAndDisplay();
}

// ==========================================================================
// 16. หน้าจอ 11: ผู้ดูแล --- รายงานและตั้งค่าการรับสมัคร (Screen 11: Reports & Settings)
// ==========================================================================
function renderAdminReportsAndSettings() {
  const apps = AppState.getApplications();
  const totalApps = apps.length;
  const approvedCount = apps.filter(a => a.status === "อนุมัติ").length;
  const pendingCount = apps.filter(a => a.status === "รอตรวจสอบ").length;

  document.getElementById("stat-total-apps").textContent = totalApps;
  document.getElementById("stat-approved-members").textContent = approvedCount;
  document.getElementById("stat-pending-apps").textContent = pendingCount;

  // ดรอปดาวน์เลือกชมรมสำหรับรายงาน
  const clubSelect = document.getElementById("report-club-select");
  const clubs = AppState.getClubs();

  clubSelect.innerHTML = `<option value="all">ทุกชมรมรวมกัน</option>` +
    clubs.map(c => `<option value="${c.id}">${c.name}</option>`).join("");

  function updateReportTable() {
    const selClub = clubSelect.value;
    const tableBody = document.getElementById("report-table-body");
    const filtered = apps.filter(a => selClub === "all" || a.clubId === selClub);

    if (filtered.length === 0) {
      tableBody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--text-muted);">ไม่มีข้อมูลสมาชิกในชมรมนี้</td></tr>`;
      return;
    }

    tableBody.innerHTML = filtered.map((a, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td>${a.studentId}</td>
        <td><strong>${a.studentName}</strong></td>
        <td>${a.clubName}</td>
        <td>${a.status}</td>
      </tr>
    `).join("");
  }

  clubSelect.onchange = updateReportTable;
  updateReportTable();

  // ปุ่มส่งออกไฟล์ CSV จำลอง (ดาวน์โหลดไฟล์ได้จริงบน Browser โดยไม่ต้องมี Backend!)
  document.getElementById("btn-export-csv").onclick = () => {
    const selClub = clubSelect.value;
    const filtered = apps.filter(a => selClub === "all" || a.clubId === selClub);

    let csvContent = "\uFEFFลำดับ,รหัสนักเรียน,ชื่อ-นามสกุล,ชมรม,ระดับชั้น,เบอร์โทร,อีเมล,สถานะ\n";
    filtered.forEach((a, idx) => {
      csvContent += `"${idx + 1}","${a.studentId}","${a.studentName}","${a.clubName}","${a.classLevel}","${a.phone}","${a.email}","${a.status}"\n`;
    });

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `club_members_report_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast("📌 จำลองการส่งออกไฟล์ CSV สำเร็จ (ดาวน์โหลดจากเบราว์เซอร์แล้ว)", "success");
  };

  // ส่วนการตั้งค่าช่วงเวลารับสมัครและโควตา (FR-11)
  const configClubSelect = document.getElementById("settings-club-select");
  configClubSelect.innerHTML = clubs.map(c => `<option value="${c.id}">${c.name}</option>`).join("");

  const startDateInput = document.getElementById("settings-start-date");
  const endDateInput = document.getElementById("settings-end-date");
  const quotaInput = document.getElementById("settings-max-quota");
  const statusSelect = document.getElementById("settings-club-status");
  const statusInfoEl = document.getElementById("settings-club-status-info");
  const startErr = document.getElementById("settings-start-date-error");
  const endErr = document.getElementById("settings-end-date-error");
  const quotaErr = document.getElementById("settings-quota-error");

  function clearSettingsErrors() {
    FormValidator.clearError(startDateInput, startErr);
    FormValidator.clearError(endDateInput, endErr);
    FormValidator.clearError(quotaInput, quotaErr);
  }

  startDateInput.oninput = clearSettingsErrors;
  endDateInput.oninput = clearSettingsErrors;
  quotaInput.oninput = clearSettingsErrors;

  function loadClubConfig() {
    const club = AppState.getClubById(configClubSelect.value);
    if (!club) return;
    clearSettingsErrors();
    const clubNameHidden = document.getElementById("settings-club-name-hidden");
    if (clubNameHidden) clubNameHidden.value = club.name;
    startDateInput.value = club.startDate;
    endDateInput.value = club.endDate;
    quotaInput.value = club.quota;
    if (statusSelect) statusSelect.value = club.status || "open";
    if (statusInfoEl) {
      const avail = AppState.getClubAvailability(club);
      statusInfoEl.innerHTML = `สมาชิกปัจจุบัน: <strong>${club.currentMembers} / ${club.quota} คน</strong> • สถานะจริง: <strong style="color: ${avail.isOpen ? 'var(--accent-green)' : 'var(--accent-red)'};">${avail.label}</strong>`;
    }
  }

  configClubSelect.onchange = loadClubConfig;
  loadClubConfig();

  document.getElementById("form-club-settings").onsubmit = async (e) => {
    e.preventDefault();
    clearSettingsErrors();

    const clubId = configClubSelect.value;
    const selectedClub = AppState.getClubById(clubId);
    const validation = FormValidator.validateClubSettings({
      startDate: startDateInput.value,
      endDate: endDateInput.value,
      quota: quotaInput.value
    });

    if (!validation.isValid) {
      if (validation.errors.startDate) FormValidator.showError(startDateInput, startErr, validation.errors.startDate);
      if (validation.errors.endDate) FormValidator.showError(endDateInput, endErr, validation.errors.endDate);
      if (validation.errors.quota) FormValidator.showError(quotaInput, quotaErr, validation.errors.quota);
      return;
    }

    const submitBtn = e.target.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    const phpRes = await submitFormToPhp("club_settings", {
      club_id: clubId,
      club_name: selectedClub ? selectedClub.name : clubId,
      start_date: startDateInput.value,
      end_date: endDateInput.value,
      quota: quotaInput.value,
      status: statusSelect ? statusSelect.value : "open"
    });

    if (submitBtn) submitBtn.disabled = false;

    if (!phpRes.reachable) {
      showToast("⚠️ " + phpRes.message, "error");
      return;
    }

    if (!phpRes.success) {
      if (phpRes.errors) {
        if (phpRes.errors.start_date) FormValidator.showError(startDateInput, startErr, phpRes.errors.start_date);
        if (phpRes.errors.end_date) FormValidator.showError(endDateInput, endErr, phpRes.errors.end_date);
        if (phpRes.errors.quota) FormValidator.showError(quotaInput, quotaErr, phpRes.errors.quota);
      }
      showToast(phpRes.message || "ข้อมูลตั้งค่าไม่ผ่านการตรวจสอบฝั่ง Server", "error");
      return;
    }

    const result = AppState.updateClubSettings(clubId, {
      startDate: startDateInput.value,
      endDate: endDateInput.value,
      quota: parseInt(quotaInput.value, 10),
      status: statusSelect ? statusSelect.value : "open"
    });

    if (!result.success) {
      showToast(result.message, "error");
      return;
    }

    showToast("📌 " + phpRes.message, "success");
    loadClubConfig();
    if (phpRes.summary_html) {
      showPhpResultModal("🖥️ การตั้งค่าชมรมที่ส่งไปยัง PHP", phpRes.summary_html);
    }
  };
}

// ==========================================================================
// 17. การออกจากระบบและเครื่องมือสลับมุมมอง (Logout & View Helpers)
// ==========================================================================
function initGlobalEvents() {
  // เมนูนำทางด้านล่าง (Bottom Navigation)
  document.querySelectorAll(".nav-item").forEach(item => {
    item.addEventListener("click", () => {
      const navTarget = item.dataset.nav;
      switch (navTarget) {
        case "nav-home":
          AppRouter.navigateTo("screen-home");
          break;
        case "nav-clubs":
          AppRouter.navigateTo("screen-club-list");
          break;
        case "nav-applications":
        case "nav-status":
          AppRouter.navigateTo("screen-status");
          break;
        case "nav-notifs":
          AppRouter.navigateTo("screen-notifications");
          break;
        case "nav-profile":
          AppRouter.navigateTo("screen-profile");
          break;
        case "nav-admin-requests":
          AppRouter.navigateTo("screen-admin-dashboard");
          break;
        case "nav-admin-members":
          AppRouter.navigateTo("screen-admin-members");
          break;
        case "nav-admin-reports":
          AppRouter.navigateTo("screen-admin-reports-settings");
          break;
      }
    });
  });

  // ปุ่มกระดิ่งแจ้งเตือนบน Header
  const bellBtn = document.getElementById("btn-header-notifs");
  if (bellBtn) {
    bellBtn.onclick = () => {
      AppRouter.navigateTo("screen-notifications");
    };
  }

  // ปุ่มออกจากระบบ
  const logoutBtn = document.getElementById("btn-logout-tool");
  if (logoutBtn) {
    logoutBtn.onclick = () => {
      AppState.setCurrentUser(null);
      showToast("ออกจากระบบแล้ว (จำลอง)", "info");
      AppRouter.clearHistory();
      AppRouter.navigateTo("screen-welcome");
    };
  }

  // ปุ่มสลับบทบาทจำลองแบบเร็ว (Quick Role Switcher) บน Header Bar
  const roleSwitchBtn = document.getElementById("btn-switch-role");
  if (roleSwitchBtn) {
    roleSwitchBtn.onclick = () => {
      const user = AppState.getCurrentUser();
      if (user && user.role === "admin") {
        AppState.setCurrentUser(AppState.getUserById("usr-01")); // สลับเป็นนักเรียน
        showToast("สลับเป็นมุมมอง: นักเรียน (นายสมชาย)", "info");
        AppRouter.navigateTo("screen-home");
      } else {
        AppState.setCurrentUser(AppState.getUserById("usr-admin")); // สลับเป็นผู้ดูแล
        showToast("สลับเป็นมุมมอง: ครูที่ปรึกษา/ผู้ดูแล (อ.วิชัย)", "info");
        AppRouter.navigateTo("screen-admin-dashboard");
      }
    };
  }

  // ปุ่มรีเซ็ตข้อมูลจำลองทั้งหมด
  const resetBtn = document.getElementById("btn-reset-mock-data");
  if (resetBtn) {
    resetBtn.onclick = () => {
      if (confirm("ต้องการรีเซ็ตข้อมูลจำลองทั้งหมดกลับสู่ค่าเริ่มต้นใช่หรือไม่?")) {
        AppState.resetToDefault();
        showToast("รีเซ็ตข้อมูลจำลองทั้งหมดแล้ว", "success");
        AppRouter.navigateTo("screen-welcome");
      }
    };
  }

  // ปุ่มสลับมุมมอง Desktop (Mobile Frame vs Responsive View)
  const btnMobileMode = document.getElementById("btn-mode-mobile");
  const btnRespMode = document.getElementById("btn-mode-responsive");
  if (btnMobileMode && btnRespMode) {
    btnMobileMode.onclick = () => {
      document.body.classList.remove("mode-responsive");
      document.body.classList.add("mode-mobile");
      btnMobileMode.classList.add("active");
      btnRespMode.classList.remove("active");
    };
    btnRespMode.onclick = () => {
      document.body.classList.remove("mode-mobile");
      document.body.classList.add("mode-responsive");
      btnRespMode.classList.add("active");
      btnMobileMode.classList.remove("active");
    };
  }

  // ปิด Modal เมื่อคลิก Backdrop หรือปุ่ม Close
  document.querySelectorAll(".modal-backdrop").forEach(backdrop => {
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) {
        backdrop.classList.remove("open");
      }
    });
  });

  document.querySelectorAll(".modal-close-btn, .modal-cancel-btn").forEach(btn => {
    btn.onclick = () => {
      const modal = btn.closest(".modal-backdrop");
      if (modal) modal.classList.remove("open");
    };
  });
}

// ==========================================================================
// 18. เริ่มต้นการทำงานของแอปพลิเคชัน (App Initialization)
// ==========================================================================
document.addEventListener("DOMContentLoaded", () => {
  // ตั้งค่าโหมดเริ่มต้นบนหน้าจอคอมพิวเตอร์
  document.body.classList.add("mode-mobile");

  initWelcomeScreen();
  initLoginScreen();
  initRegisterScreen();
  initProfileEditModal();
  initGlobalEvents();

  // เริ่มต้นที่หน้าแรก: หน้าเริ่มต้นระบบ (Screen 1: Welcome Screen ตามภาพที่ผู้ใช้กำหนด)
  AppRouter.navigateTo("screen-welcome");
});
