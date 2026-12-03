/**
 * navigation.js - จัดการการนำทางและการสลับหน้าจอ (Screen Router & Navigation)
 * ครอบคลุมทั้ง 11 หน้าจอตาม DESIGN.md พร้อมจัดการประวัติการเข้าชม (Screen History Stack)
 */

const AppRouter = (() => {
  let currentScreenId = "screen-welcome";
  const historyStack = [];

  // รายการหน้าจอที่ไม่ต้องแสดง Bottom Navigation Bar
  const FULLSCREEN_SCREENS = [
    "screen-welcome",
    "screen-login",
    "screen-register",
    "screen-club-detail",
    "screen-apply-form",
    "screen-apply-confirm",
    "screen-admin-review"
  ];

  // หน้าจอสำหรับผู้ดูแลระบบเท่านั้น (NFR-03)
  const ADMIN_SCREENS = [
    "screen-admin-dashboard",
    "screen-admin-review",
    "screen-admin-members",
    "screen-admin-reports-settings"
  ];

  // หน้าจอสาธารณะที่ไม่ต้องเข้าสู่ระบบ
  const PUBLIC_SCREENS = ["screen-welcome", "screen-login", "screen-register"];

  // หน้าจอที่มี Header เฉพาะของตัวเอง (ไม่ต้องแสดง #main-app-header)
  const CUSTOM_HEADER_SCREENS = [
    "screen-welcome",
    "screen-login",
    "screen-register",
    "screen-home",
    "screen-club-list",
    "screen-club-detail",
    "screen-apply-form",
    "screen-apply-confirm",
    "screen-status",
    "screen-notifications",
    "screen-profile"
  ];

  // เมนูที่ตรงกับแต่ละหน้าจอ
  const SCREEN_NAV_MAP = {
    "screen-home": "nav-home",
    "screen-club-list": "nav-clubs",
    "screen-status": "nav-applications",
    "screen-notifications": "nav-notifs",
    "screen-profile": "nav-profile",
    "screen-admin-dashboard": "nav-admin-requests",
    "screen-admin-review": "nav-admin-requests",
    "screen-admin-members": "nav-admin-members",
    "screen-admin-reports-settings": "nav-admin-reports"
  };

  function updateBottomNavVisibility(screenId) {
    const bottomNav = document.getElementById("main-bottom-nav");
    const isFullscreen = FULLSCREEN_SCREENS.includes(screenId);
    document.body.classList.toggle("has-bottom-nav", !isFullscreen);
    if (!bottomNav) return;

    if (isFullscreen) {
      bottomNav.style.display = "none";
    } else {
      bottomNav.style.display = "flex";
      updateBottomNavItems();
    }
  }

  function updateNotificationBadges(user) {
    const unreadCount = user ? AppState.getUnreadNotificationCount(user.id) : 0;

    const headerBadge = document.getElementById("notif-badge-count");
    if (headerBadge) {
      if (unreadCount > 0) {
        headerBadge.textContent = unreadCount > 99 ? "99+" : unreadCount;
        headerBadge.style.display = "flex";
      } else {
        headerBadge.style.display = "none";
      }
    }

    const navDot = document.getElementById("nav-notif-dot");
    if (navDot) {
      if (unreadCount > 0) {
        navDot.textContent = unreadCount > 99 ? "99+" : unreadCount;
        navDot.style.display = "flex";
      } else {
        navDot.style.display = "none";
      }
    }

    const homeDot = document.getElementById("home-notif-dot");
    if (homeDot) {
      homeDot.style.display = unreadCount > 0 ? "block" : "none";
    }
  }

  function updateBottomNavItems() {
    const user = AppState.getCurrentUser();
    const studentNavGroup = document.getElementById("student-nav-group");
    const adminNavGroup = document.getElementById("admin-nav-group");

    if (user && user.role === "admin") {
      if (studentNavGroup) studentNavGroup.style.display = "none";
      if (adminNavGroup) adminNavGroup.style.display = "flex";
    } else {
      if (studentNavGroup) studentNavGroup.style.display = "flex";
      if (adminNavGroup) adminNavGroup.style.display = "none";
    }

    // อัปเดตสถานะปุ่มที่กำลังแอคทีฟ
    const activeNavKey = SCREEN_NAV_MAP[currentScreenId];
    document.querySelectorAll(".nav-item").forEach(item => {
      if (item.dataset.nav === activeNavKey) {
        item.classList.add("active");
      } else {
        item.classList.remove("active");
      }
    });

    updateNotificationBadges(user);
  }

  return {
    getCurrentScreen() {
      return currentScreenId;
    },

    navigateTo(targetScreenId, params = {}, addToHistory = true) {
      const user = AppState.getCurrentUser();

      // ตรวจสอบสิทธิ์การเข้าถึงหน้าจอ (NFR-03)
      if (!PUBLIC_SCREENS.includes(targetScreenId) && !user) {
        targetScreenId = "screen-login";
      } else if (ADMIN_SCREENS.includes(targetScreenId) && (!user || user.role !== "admin")) {
        if (typeof window.showToast === "function") {
          window.showToast("จำกัดสิทธิ์เฉพาะผู้ดูแลระบบหรือครูที่ปรึกษาเท่านั้น", "error");
        }
        targetScreenId = "screen-home";
      }

      const targetElement = document.getElementById(targetScreenId);
      if (!targetElement) {
        console.error("ไม่พบหน้าจอที่ระบุ:", targetScreenId);
        return;
      }

      // บันทึกลง history stack เพื่อรองรับปุ่มย้อนกลับ
      if (addToHistory && currentScreenId && currentScreenId !== targetScreenId) {
        historyStack.push({ screenId: currentScreenId, params });
      }

      // ปิดหน้าจอเดิมทั้งหมด
      document.querySelectorAll(".screen-view").forEach(screen => {
        screen.classList.remove("active");
      });

      // เปิดหน้าจอเป้าหมาย
      targetElement.classList.add("active");
      currentScreenId = targetScreenId;

      // จัดการ Bottom Nav Bar และ Badge แจ้งเตือน
      updateBottomNavVisibility(targetScreenId);
      updateNotificationBadges(user);

      // จัดการการแสดงผลของ Main App Header
      const mainHeader = document.getElementById("main-app-header");
      if (mainHeader) {
        mainHeader.style.display = CUSTOM_HEADER_SCREENS.includes(targetScreenId) ? "none" : "flex";
      }

      // เรียก hook แสดงผลเฉพาะของหน้านั้นๆ (Lifecycle Hook)
      if (window.onScreenNavigate) {
        window.onScreenNavigate(targetScreenId, params);
      }

      // เลื่อนจอกลับไปด้านบนสุด
      window.scrollTo(0, 0);
    },

    goBack() {
      if (historyStack.length > 0) {
        const prev = historyStack.pop();
        this.navigateTo(prev.screenId, prev.params, false);
      } else {
        // ค่าดีฟอลต์หากไม่มีประวัติย้อนหลัง
        const user = AppState.getCurrentUser();
        if (user && user.role === "admin") {
          this.navigateTo("screen-admin-dashboard", {}, false);
        } else if (user) {
          this.navigateTo("screen-home", {}, false);
        } else {
          this.navigateTo("screen-welcome", {}, false);
        }
      }
    },

    clearHistory() {
      historyStack.length = 0;
    },

    refreshNav() {
      updateBottomNavItems();
    }
  };
})();
