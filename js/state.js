/**
 * state.js - ตัวจัดการสถานะจำลอง (State Manager)
 * จัดเก็บข้อมูลในหน่วยความจำเบราว์เซอร์ (In-memory + SessionStorage)
 * ตามข้อกำหนด: ห้ามแสดงว่าบันทึกข้อมูลสำเร็จจริงหากยังไม่มี Backend
 */

const AppState = (() => {
  const STORAGE_KEY = "club_app_mock_state_v1";

  // โหลดข้อมูลเริ่มต้นจาก SessionStorage หรือดึงจาก INITIAL_MOCK_DATA
  function loadInitialState() {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.warn("ไม่สามารถอ่าน SessionStorage ได้ ใช้ค่าเริ่มต้นในหน่วยความจำ");
    }
    return JSON.parse(JSON.stringify(INITIAL_MOCK_DATA));
  }

  let state = loadInitialState();

  // กำหนดผู้ใช้งานเริ่มต้น (เริ่มต้นเป็น null เพื่อให้เข้าสู่หน้าจอล็อกอิน)
  let currentUser = null;

  function persist() {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn("ไม่สามารถบันทึกลง SessionStorage ได้");
    }
  }

  function getTodayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function formatNowDateTime() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    return `${y}-${m}-${d} ${hh}:${mm}`;
  }

  function computeClubAvailability(club) {
    if (!club) return { isOpen: false, reasonCode: "not_found", label: "ไม่พบชมรม" };
    if (club.currentMembers >= club.quota) {
      return { isOpen: false, reasonCode: "full", label: "สมาชิกเต็ม" };
    }
    if (club.status === "closed") {
      return { isOpen: false, reasonCode: "closed", label: "ปิดรับสมัคร" };
    }
    const today = getTodayISO();
    if (club.startDate && today < club.startDate) {
      return { isOpen: false, reasonCode: "not_started", label: "ยังไม่เปิดรับ" };
    }
    if (club.endDate && today > club.endDate) {
      return { isOpen: false, reasonCode: "expired", label: "หมดเขตรับสมัคร" };
    }
    return { isOpen: true, reasonCode: "open", label: "เปิดรับสมัคร" };
  }

  return {
    // ผู้ใช้งานปัจจุบัน
    getCurrentUser() {
      return currentUser;
    },

    setCurrentUser(user) {
      currentUser = user;
    },

    getUserById(id) {
      return state.users.find(u => u.id === id || u.studentId === id);
    },

    getUserByEmailOrId(identifier) {
      return state.users.find(
        u => u.email.toLowerCase() === identifier.trim().toLowerCase() ||
             u.studentId.toLowerCase() === identifier.trim().toLowerCase()
      );
    },

    // ลงทะเบียนบัญชีใหม่ (จำลอง)
    registerUser({ name, studentId, email, password, classLevel = "ม.5/1", phone = "", avatar = "" }) {
      const cleanId = studentId.trim();
      const cleanEmail = email.trim();
      const dupId = state.users.find(u => u.studentId.toLowerCase() === cleanId.toLowerCase());
      if (dupId) {
        return { success: false, field: "studentId", message: "รหัสนักเรียน/นักศึกษานี้มีอยู่ในระบบแล้ว" };
      }
      const dupEmail = state.users.find(u => u.email.toLowerCase() === cleanEmail.toLowerCase());
      if (dupEmail) {
        return { success: false, field: "email", message: "อีเมลนี้มีอยู่ในระบบแล้ว" };
      }

      const newUser = {
        id: "usr-" + Date.now(),
        studentId: cleanId,
        name: name.trim(),
        email: cleanEmail,
        password,
        role: "student",
        phone: phone.trim(),
        classLevel: classLevel.trim() || "ม.5/1",
        avatar
      };

      state.users.push(newUser);
      currentUser = newUser;
      persist();

      return {
        success: true,
        user: newUser,
        message: "จำลองการสร้างบัญชีผู้ใช้ในระบบสำเร็จ (Mock State ในหน่วยความจำเบราว์เซอร์)"
      };
    },

    // อัปเดตข้อมูลส่วนตัว (FR-10 / FR-07)
    updateUserProfile(userId, { phone, email, name, classLevel, avatar }) {
      const user = state.users.find(u => u.id === userId);
      if (!user) return { success: false, message: "ไม่พบข้อมูลผู้ใช้" };

      if (email !== undefined) {
        const cleanEmail = email.trim().toLowerCase();
        const duplicate = state.users.find(u => u.id !== userId && u.email.toLowerCase() === cleanEmail);
        if (duplicate) {
          return { success: false, message: "อีเมลนี้ถูกใช้งานโดยบัญชีอื่นแล้ว" };
        }
        user.email = email.trim();
      }
      if (phone !== undefined) user.phone = phone.trim();
      if (name !== undefined) user.name = name.trim();
      if (classLevel !== undefined) user.classLevel = classLevel.trim();
      if (avatar !== undefined) user.avatar = avatar;

      // ปรับปรุงข้อมูลในใบสมัครเดิมด้วยเพื่อให้สอดคล้องกัน
      state.applications.forEach(app => {
        if (app.userId === userId) {
          if (phone !== undefined) app.phone = user.phone;
          if (email !== undefined) app.email = user.email;
          if (name !== undefined) app.studentName = user.name;
          if (classLevel !== undefined) app.classLevel = user.classLevel;
        }
      });

      if (currentUser && currentUser.id === userId) {
        currentUser = user;
      }

      persist();
      return {
        success: true,
        user,
        message: "จำลองการอัปเดตข้อมูลส่วนตัวสำเร็จ (Frontend Memory Simulation)"
      };
    },

    // ชมรม (Clubs)
    getClubs() {
      return state.clubs;
    },

    getClubById(id) {
      return state.clubs.find(c => c.id === id);
    },

    getClubAvailability(clubOrId) {
      const club = typeof clubOrId === "string" ? this.getClubById(clubOrId) : clubOrId;
      return computeClubAvailability(club);
    },

    updateClubSettings(clubId, { startDate, endDate, quota, status }) {
      const club = state.clubs.find(c => c.id === clubId);
      if (!club) return { success: false, message: "ไม่พบชมรม" };

      if (startDate && endDate && startDate > endDate) {
        return { success: false, message: "วันเริ่มต้นต้องไม่เกินวันสิ้นสุดการรับสมัคร" };
      }

      if (startDate) club.startDate = startDate;
      if (endDate) club.endDate = endDate;
      if (quota !== undefined && !Number.isNaN(parseInt(quota, 10))) {
        club.quota = parseInt(quota, 10);
      }
      if (status === "open" || status === "closed") {
        club.status = status;
      }

      // ตรวจสอบเงื่อนไขอัตโนมัติ: หากสมาชิกปัจจุบัน >= จำนวนรับสูงสุด หรือเลยวันสิ้นสุด ให้ปิดรับสมัคร (FR-11)
      const today = getTodayISO();
      if (club.currentMembers >= club.quota || (club.endDate && today > club.endDate)) {
        club.status = "closed";
      } else if (status === "open") {
        club.status = "open";
      }

      persist();
      return {
        success: true,
        club,
        message: "จำลองการบันทึกการตั้งค่าชมรมสำเร็จ (Frontend Simulation)"
      };
    },

    // ใบสมัคร (Applications)
    getApplications() {
      return state.applications;
    },

    getApplicationById(id) {
      return state.applications.find(a => a.id === id);
    },

    getUserApplications(userId) {
      return state.applications.filter(a => a.userId === userId);
    },

    createApplication({ clubId, name, studentId, email, phone, classLevel, reason }) {
      if (!currentUser) {
        return { success: false, message: "กรุณาเข้าสู่ระบบก่อนสมัคร" };
      }

      const club = state.clubs.find(c => c.id === clubId);
      if (!club) {
        return { success: false, message: "ไม่พบข้อมูลชมรมที่เลือก" };
      }

      // ตรวจสอบสถานะเปิดรับสมัคร ช่วงวันที่ และโควตา (FR-11)
      const availability = computeClubAvailability(club);
      if (!availability.isOpen) {
        return { success: false, message: `ขออภัย ชมรมนี้${availability.label}แล้ว` };
      }

      // ตรวจสอบการสมัครซ้ำ (FR-04, NFR-04)
      const existing = state.applications.find(
        a => a.userId === currentUser.id && a.clubId === clubId
      );
      if (existing) {
        return {
          success: false,
          message: `คุณได้ส่งใบสมัครชมรมนี้ไปแล้ว (สถานะปัจจุบัน: ${existing.status})`
        };
      }

      const dateStr = formatNowDateTime();
      const applicantPhone = (phone || currentUser.phone || "").trim();
      const applicantClass = (classLevel || currentUser.classLevel || "ม.5/1").trim();
      const applicantName = (name || currentUser.name).trim();
      const applicantStudentId = (studentId || currentUser.studentId).trim();
      const applicantEmail = (email || currentUser.email).trim();

      // ซิงค์เบอร์ติดต่อ/ระดับชั้นกลับไปที่บัญชีหากผู้ใช้กรอกเพิ่ม
      if (applicantPhone && !currentUser.phone) currentUser.phone = applicantPhone;
      if (applicantClass && !currentUser.classLevel) currentUser.classLevel = applicantClass;

      const newApp = {
        id: "APP-" + Date.now().toString().slice(-6),
        userId: currentUser.id,
        studentId: applicantStudentId,
        studentName: applicantName,
        clubId: club.id,
        clubName: club.name,
        classLevel: applicantClass,
        phone: applicantPhone,
        email: applicantEmail,
        reason: reason.trim(),
        status: "รอตรวจสอบ",
        submittedAt: dateStr,
        reviewedAt: null,
        rejectReason: null
      };

      state.applications.unshift(newApp);

      // สร้างการแจ้งเตือนจำลองสำหรับผู้สมัครและผู้ดูแล
      state.notifications.unshift({
        id: "notif-" + Date.now(),
        userId: currentUser.id,
        applicationId: newApp.id,
        title: "ส่งใบสมัครเรียบร้อยแล้ว (จำลอง)",
        message: `ใบสมัครเข้า '${club.name}' อยู่ในสถานะ 'รอตรวจสอบ'`,
        timestamp: dateStr,
        type: "pending",
        isRead: false
      });

      state.notifications.unshift({
        id: "notif-adm-" + Date.now(),
        userId: "usr-admin",
        applicationId: newApp.id,
        title: "มีคำขอสมัครชมรมใหม่",
        message: `${applicantName} ยื่นใบสมัครเข้า '${club.name}'`,
        timestamp: dateStr,
        type: "pending",
        isRead: false
      });

      persist();

      return {
        success: true,
        application: newApp,
        message: "จำลองการส่งใบสมัครสำเร็จ (ข้อมูลถูกบันทึกใน Mock State ชั่วคราว - ยังไม่มี Backend เชื่อมต่อ)"
      };
    },

    // ยกเลิกใบสมัครที่ยังรอตรวจสอบ
    withdrawApplication(appId) {
      if (!currentUser) return { success: false, message: "กรุณาเข้าสู่ระบบ" };
      const idx = state.applications.findIndex(a => a.id === appId && a.userId === currentUser.id);
      if (idx === -1) return { success: false, message: "ไม่พบใบสมัครของคุณ" };

      const app = state.applications[idx];
      if (app.status !== "รอตรวจสอบ") {
        return { success: false, message: "ไม่สามารถยกเลิกใบสมัครที่ได้รับการพิจารณาแล้วได้" };
      }

      state.applications.splice(idx, 1);
      state.notifications.unshift({
        id: "notif-" + Date.now(),
        userId: currentUser.id,
        title: "ยกเลิกใบสมัครเรียบร้อยแล้ว (จำลอง)",
        message: `คุณได้ยกเลิกใบสมัครเข้า '${app.clubName}' (${app.id}) แล้ว`,
        timestamp: formatNowDateTime(),
        type: "pending",
        isRead: false
      });

      persist();
      return { success: true, message: "ยกเลิกใบสมัครเรียบร้อยแล้ว (จำลอง)" };
    },

    // ผู้ดูแลพิจารณาใบสมัคร (FR-06, FR-08)
    reviewApplication(appId, newStatus, rejectReason = "") {
      const app = state.applications.find(a => a.id === appId);
      if (!app) return { success: false, message: "ไม่พบใบสมัครนี้" };

      if (app.status === newStatus) {
        return { success: false, message: `ใบสมัครนี้อยู่ในสถานะ '${newStatus}' อยู่แล้ว` };
      }

      const club = state.clubs.find(c => c.id === app.clubId);
      const prevStatus = app.status;
      const dateStr = formatNowDateTime();

      if (newStatus === "อนุมัติ") {
        if (club && club.currentMembers >= club.quota) {
          return {
            success: false,
            message: "ไม่สามารถอนุมัติได้ เนื่องจากสมาชิกครบจำนวนสูงสุดแล้ว (กรุณาเพิ่มโควตาในหน้าตั้งค่าก่อน)"
          };
        }

        app.status = "อนุมัติ";
        app.reviewedAt = dateStr;
        app.rejectReason = null;

        if (club && prevStatus !== "อนุมัติ") {
          club.currentMembers += 1;
          if (club.currentMembers >= club.quota) {
            club.status = "closed";
          }
        }

        // ปรับบทบาทผู้ใช้เป็น member
        const applicantUser = state.users.find(u => u.id === app.userId);
        if (applicantUser && applicantUser.role === "student") {
          applicantUser.role = "member";
        }
      } else if (newStatus === "ไม่อนุมัติ") {
        app.status = "ไม่อนุมัติ";
        app.reviewedAt = dateStr;
        app.rejectReason = rejectReason.trim() || "ไม่ผ่านเกณฑ์การพิจารณาคุณสมบัติเบื้องต้น";

        // หากเคยอนุมัติไว้ก่อนหน้า ให้คืนโควตา
        if (club && prevStatus === "อนุมัติ" && club.currentMembers > 0) {
          club.currentMembers -= 1;
          const today = getTodayISO();
          if (club.currentMembers < club.quota && (!club.endDate || today <= club.endDate)) {
            club.status = "open";
          }
        }

        const applicantUser = state.users.find(u => u.id === app.userId);
        if (applicantUser && applicantUser.role === "member") {
          const hasOtherApproved = state.applications.some(
            a => a.userId === applicantUser.id && a.status === "อนุมัติ"
          );
          if (!hasOtherApproved) {
            applicantUser.role = "student";
          }
        }
      } else {
        return { success: false, message: "สถานะไม่ถูกต้อง" };
      }

      // สร้างการแจ้งเตือนจำลองส่งถึงผู้สมัคร (FR-08)
      state.notifications.unshift({
        id: "notif-" + Date.now(),
        userId: app.userId,
        applicationId: app.id,
        title: newStatus === "อนุมัติ" ? "ยินดีด้วย! ใบสมัครได้รับการอนุมัติแล้ว" : "ผลการสมัครชมรม: ไม่อนุมัติ",
        message: newStatus === "อนุมัติ"
          ? `ใบสมัครเข้า '${app.clubName}' ได้รับการอนุมัติแล้ว คุณเป็นสมาชิกชมรมเรียบร้อยแล้ว`
          : `ใบสมัครเข้า '${app.clubName}' ไม่ผ่านการอนุมัติ: ${app.rejectReason}`,
        timestamp: dateStr,
        type: newStatus === "อนุมัติ" ? "approved" : "rejected",
        isRead: false
      });

      persist();

      return {
        success: true,
        application: app,
        message: `จำลองการปรับสถานะเป็น '${newStatus}' สำเร็จ (Mock Simulation)`
      };
    },

    // การแจ้งเตือน (Notifications)
    getNotifications(userId) {
      return state.notifications.filter(n => n.userId === userId);
    },

    getUnreadNotificationCount(userId) {
      return state.notifications.filter(n => n.userId === userId && !n.isRead).length;
    },

    markNotificationsAsRead(userId) {
      state.notifications.forEach(n => {
        if (n.userId === userId) n.isRead = true;
      });
      persist();
    },

    markNotificationAsRead(notifId) {
      const notif = state.notifications.find(n => n.id === notifId);
      if (notif) {
        notif.isRead = true;
        persist();
      }
    },

    // รีเซ็ตข้อมูลจำลองทั้งหมดกลับสู่ค่าเริ่มต้น
    resetToDefault() {
      sessionStorage.removeItem(STORAGE_KEY);
      state = JSON.parse(JSON.stringify(INITIAL_MOCK_DATA));
      currentUser = null;
      persist();
      return { success: true, message: "รีเซ็ตข้อมูลจำลองทั้งหมดเป็นค่าเริ่มต้นแล้ว" };
    }
  };
})();
