// HygieGo App (Static Prototype)
window.HygieGo = (function () {
  const LS = {
    session: "hygiego_session",
    users: "hygiego_users",
    payments: "hygiego_payments",
    bookings: "hygiego_bookings",
    chats: "hygiego_chats",
    progress: "hygiego_progress",
  };

  const nowISO = () => new Date().toISOString();
  const uid = () => Math.random().toString(16).slice(2) + "-" + Date.now().toString(16);

  function load(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }
  function save(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  // Seed default data once
  function seed() {
    const existingUsers = load(LS.users, null);
    if (!existingUsers) {
      const users = [
        {
          id: "u_customer_1",
          role: "customer",
          email: "customer@example.com",
          password: "1234",
          shopName: "ร้านตัวอย่าง (Customer)",
        },
        {
          id: "u_admin_1",
          role: "admin",
          email: "admin@hygiego.com",
          password: "admin",
          shopName: null,
        },
      ];
      save(LS.users, users);
    }

    // Seed payments map
    const payments = load(LS.payments, null);
    if (!payments) {
      save(LS.payments, {
        u_customer_1: { planId: null, paid: false, updatedAt: null },
      });
    }

    // Seed bookings list
    const bookings = load(LS.bookings, null);
    if (!bookings) {
      save(LS.bookings, { u_customer_1: [] });
    }

    // Seed chats (room per customer)
    const chats = load(LS.chats, null);
    if (!chats) {
      save(LS.chats, {
        u_customer_1: [
          { id: uid(), from: "admin", text: "สวัสดีค่ะ ยินดีต้อนรับสู่ HygieGo 🙂 ส่งรายละเอียดร้านได้เลยนะคะ", at: nowISO() },
        ],
      });
    }

    // Seed progress
    const progress = load(LS.progress, null);
    if (!progress) {
      save(LS.progress, {
        u_customer_1: defaultProgressTemplate(),
      });
    }
  }

  function defaultProgressTemplate() {
    // Estimated completion (mock) — ปรับวันตามต้องการ
    const today = new Date();
    const addDays = (d) => {
      const x = new Date(today);
      x.setDate(x.getDate() + d);
      return x.toISOString().slice(0, 10);
    };

    return [
      { id: "p1", title: "รับข้อมูลร้าน + เอกสาร", status: "กำลังทำ", eta: addDays(2) },
      { id: "p2", title: "ประเมินความเสี่ยงเบื้องต้น (ออนไลน์)", status: "รอ", eta: addDays(4) },
      { id: "p3", title: "จัดทำ Checklist + แผนปรับปรุง", status: "รอ", eta: addDays(7) },
      { id: "p4", title: "ลงตรวจสถานที่จริง (ถ้ามี)", status: "รอ", eta: addDays(10) },
      { id: "p5", title: "สรุปผล + ส่งรายงาน", status: "รอ", eta: addDays(12) },
      { id: "p6", title: "ติดตามจนผ่านมาตรฐานรัฐ (Plan 3)", status: "รอ", eta: addDays(18) },
    ];
  }

  seed();

  const auth = {
    login(email, password) {
      const users = load(LS.users, []);
      const user = users.find((u) => u.email === email && u.password === password);
      if (!user) return { ok: false, message: "อีเมลหรือรหัสผ่านไม่ถูกต้อง" };
      save(LS.session, { userId: user.id, role: user.role, at: nowISO() });
      return { ok: true, role: user.role };
    },
    logout() {
      localStorage.removeItem(LS.session);
    },
    getRole() {
      const s = load(LS.session, null);
      return s?.role || null;
    },
    getCurrentUser() {
      const s = load(LS.session, null);
      if (!s?.userId) return null;
      const users = load(LS.users, []);
      return users.find((u) => u.id === s.userId) || null;
    },
  };

  const guard = {
    requireRole(role, redirectTo) {
      const current = auth.getRole();
      if (current !== role) location.href = redirectTo;
    },
  };

  // UI helpers
  const ui = {
    tabs: {
      init({ buttonSelector, linkSelector, panelPrefix, defaultTab }) {
        const btns = [...document.querySelectorAll(buttonSelector)];
        const panels = [...document.querySelectorAll(".tab-panel")];

        function show(tab) {
          btns.forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
          panels.forEach((p) => p.classList.toggle("hidden", p.id !== `${panelPrefix}${tab}`));
          // store
          try { localStorage.setItem("hygiego_last_tab", tab); } catch {}
        }

        btns.forEach((b) => b.addEventListener("click", () => show(b.dataset.tab)));
        // (linkSelector) is just for styling; no click handler needed
        const last = localStorage.getItem("hygiego_last_tab");
        show(last || defaultTab);
      },
    },
    el(html) {
      const div = document.createElement("div");
      div.innerHTML = html.trim();
      return div.firstElementChild;
    },
    fmtTime(iso) {
      const d = new Date(iso);
      return d.toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short" });
    },
  };

  // Storage accessors
  function getPayments() { return load(LS.payments, {}); }
  function setPayments(v) { save(LS.payments, v); }
  function getBookings() { return load(LS.bookings, {}); }
  function setBookings(v) { save(LS.bookings, v); }
  function getChats() { return load(LS.chats, {}); }
  function setChats(v) { save(LS.chats, v); }
  function getProgress() { return load(LS.progress, {}); }
  function setProgress(v) { save(LS.progress, v); }

  // Customer features
  const customer = {
    initPricing() {
      const me = auth.getCurrentUser();
      const plans = window.HYGIEGO_DATA.plans;

      const payStatus = document.getElementById("payStatus");
      const selectedPlanLabel = document.getElementById("selectedPlanLabel");
      const selectedPlanPrice = document.getElementById("selectedPlanPrice");
      const selectedPlanPay = document.getElementById("selectedPlanPay");
      const payBtn = document.getElementById("payBtn");

      const payments = getPayments();
      if (!payments[me.id]) payments[me.id] = { planId: null, paid: false, updatedAt: null };
      setPayments(payments);

      const refresh = () => {
        const p = getPayments()[me.id];
        payStatus.textContent = p.paid ? "จ่ายแล้ว" : "ยังไม่จ่าย";
        payStatus.className = "badge " + (p.paid ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700");

        if (p.planId && plans[p.planId]) {
          selectedPlanLabel.textContent = plans[p.planId].label;
          selectedPlanPrice.textContent = "฿" + plans[p.planId].price.toLocaleString("th-TH");
        } else {
          selectedPlanLabel.textContent = "—";
          selectedPlanPrice.textContent = "—";
        }
        selectedPlanPay.textContent = p.planId ? (p.paid ? "จ่ายแล้ว" : "รอชำระ") : "ยังไม่เลือกแพ็กเกจ";
        payBtn.disabled = !p.planId || p.paid;
        payBtn.classList.toggle("opacity-50", payBtn.disabled);
        payBtn.classList.toggle("cursor-not-allowed", payBtn.disabled);
      };

      document.querySelectorAll("[data-plan]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const planId = btn.dataset.plan;
          const payments = getPayments();
          payments[me.id] = payments[me.id] || { planId: null, paid: false, updatedAt: null };
          payments[me.id].planId = planId;
          payments[me.id].paid = false; // เลือกใหม่ให้กลับมารอชำระ
          payments[me.id].updatedAt = nowISO();
          setPayments(payments);
          refresh();
          alert("เลือกแพ็กเกจแล้ว: " + plans[planId].label);
        });
      });

      payBtn.addEventListener("click", () => {
        const payments = getPayments();
        const p = payments[me.id];
        if (!p.planId) return;
        p.paid = true;
        p.updatedAt = nowISO();
        setPayments(payments);
        refresh();
        alert("ชำระเงินสำเร็จ (Mock) ✅");
      });

      refresh();
    },

    initBooking() {
      const me = auth.getCurrentUser();
      const bookingForm = document.getElementById("bookingForm");
      const bookingList = document.getElementById("bookingList");
      const clearBookings = document.getElementById("clearBookings");

      function render() {
        const all = getBookings();
        const list = all[me.id] || [];
        bookingList.innerHTML = "";

        if (list.length === 0) {
          bookingList.appendChild(ui.el(`<div class="text-sm text-slate-500">ยังไม่มีรายการจอง</div>`));
          return;
        }

        list
          .slice()
          .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
          .forEach((b) => {
            bookingList.appendChild(
              ui.el(`
                <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <div class="flex items-start justify-between gap-2">
                    <div>
                      <div class="font-medium">${escapeHtml(b.typeLabel)}</div>
                      <div class="text-sm text-slate-600 mt-1">${escapeHtml(b.date)} • ${escapeHtml(b.time)}</div>
                      <div class="text-sm text-slate-500 mt-2">${escapeHtml(b.note || "—")}</div>
                    </div>
                    <button class="px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-sm" data-del="${b.id}">ลบ</button>
                  </div>
                </div>
              `)
            );
          });

        bookingList.querySelectorAll("[data-del]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const id = btn.dataset.del;
            const all = getBookings();
            all[me.id] = (all[me.id] || []).filter((x) => x.id !== id);
            setBookings(all);
            render();
          });
        });
      }

      bookingForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const type = document.getElementById("bookingType").value;
        const date = document.getElementById("bookingDate").value;
        const time = document.getElementById("bookingTime").value;
        const note = document.getElementById("bookingNote").value.trim();

        if (!date || !time) {
          alert("กรุณาเลือกวันที่และเวลา");
          return;
        }

        const typeLabelMap = {
          "training": "อบรมสุขาภิบาล",
          "online-review": "ตรวจเอกสาร/รูปแบบออนไลน์",
          "onsite-audit": "ลงตรวจสถานที่จริง",
        };

        const all = getBookings();
        all[me.id] = all[me.id] || [];
        all[me.id].push({
          id: uid(),
          type,
          typeLabel: typeLabelMap[type] || type,
          date,
          time,
          note,
          createdAt: nowISO(),
        });
        setBookings(all);
        bookingForm.reset();
        render();
        alert("บันทึกการจองแล้ว ✅");
      });

      clearBookings.addEventListener("click", () => {
        const all = getBookings();
        all[me.id] = [];
        setBookings(all);
        render();
      });

      render();
    },

    initChat() {
      const me = auth.getCurrentUser();
      const chatRoomLabel = document.getElementById("chatRoomLabel");
      const chatMessages = document.getElementById("chatMessages");
      const chatForm = document.getElementById("chatForm");
      const chatInput = document.getElementById("chatInput");
      const clearChat = document.getElementById("clearChat");

      chatRoomLabel.textContent = me.shopName || me.email;

      function render() {
        const chats = getChats();
        const room = chats[me.id] || [];
        chatMessages.innerHTML = "";

        room.forEach((m) => {
          const isMe = m.from === "customer";
          chatMessages.appendChild(
            ui.el(`
              <div class="flex ${isMe ? "justify-end" : "justify-start"}">
                <div class="max-w-[85%] msg ${isMe ? "msg-me" : "msg-other"}">
                  <div>${escapeHtml(m.text)}</div>
                  <div class="mt-2 ${isMe ? "text-white/70" : "text-slate-500"} text-[11px]">${ui.fmtTime(m.at)}</div>
                </div>
              </div>
            `)
          );
        });

        chatMessages.scrollTop = chatMessages.scrollHeight;
      }

      chatForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const text = chatInput.value.trim();
        if (!text) return;

        const chats = getChats();
        chats[me.id] = chats[me.id] || [];
        chats[me.id].push({ id: uid(), from: "customer", text, at: nowISO() });
        setChats(chats);
        chatInput.value = "";
        render();
      });

      clearChat.addEventListener("click", () => {
        const chats = getChats();
        chats[me.id] = [];
        setChats(chats);
        render();
      });

      render();

      // simple "live update" for demo (admin replies)
      setInterval(render, 800);
    },

    initChatbot() {
      const botMessages = document.getElementById("botMessages");
      const botForm = document.getElementById("botForm");
      const botInput = document.getElementById("botInput");
      const rules = window.HYGIEGO_DATA.chatbotRules || [];

      const pushBot = (from, text) => {
        const isUser = from === "user";
        botMessages.appendChild(
          ui.el(`
            <div class="flex ${isUser ? "justify-end" : "justify-start"}">
              <div class="max-w-[85%] msg ${isUser ? "msg-me" : "msg-other"}">
                <div>${escapeHtml(text)}</div>
              </div>
            </div>
          `)
        );
        botMessages.scrollTop = botMessages.scrollHeight;
      };

      // initial
      botMessages.innerHTML = "";
      pushBot("bot", "สวัสดีค่ะ 👋 ถามได้เลย เช่น “ต้องเตรียมอะไรบ้าง?” หรือ “จองคิวยังไง?”");

      botForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const q = botInput.value.trim();
        if (!q) return;
        pushBot("user", q);

        const lower = q.toLowerCase();
        const match = rules.find((r) => r.key.some((k) => lower.includes(k)));
        const ans = match ? match.answer : "ขอโทษค่ะ ตอนนี้บอทยังตอบได้แค่ FAQ เบื้องต้น ลองถามเรื่องเอกสาร/จองคิว/ราคา/ติดตามผลนะคะ";
        setTimeout(() => pushBot("bot", ans), 250);

        botInput.value = "";
      });
    },

    initProgress() {
      const me = auth.getCurrentUser();
      const progressList = document.getElementById("progressList");
      const progressActions = document.getElementById("progressActions");
      const resetProgress = document.getElementById("resetProgress");

      function ensure() {
        const all = getProgress();
        if (!all[me.id]) all[me.id] = defaultProgressTemplate();
        setProgress(all);
      }

      function badgeByStatus(s) {
        if (s === "เสร็จแล้ว") return "bg-emerald-50 text-emerald-700";
        if (s === "กำลังทำ") return "bg-amber-50 text-amber-700";
        return "bg-slate-100 text-slate-700";
      }

      function render() {
        const all = getProgress();
        const list = all[me.id] || [];
        progressList.innerHTML = "";
        progressActions.innerHTML = "";

        list.forEach((p) => {
          progressList.appendChild(
            ui.el(`
              <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <div class="flex items-start justify-between gap-2">
                  <div>
                    <div class="font-medium">${escapeHtml(p.title)}</div>
                    <div class="text-sm text-slate-600 mt-1">คาดว่าจะเสร็จ: <span class="font-medium text-slate-900">${escapeHtml(p.eta)}</span></div>
                  </div>
                  <span class="badge ${badgeByStatus(p.status)}">${escapeHtml(p.status)}</span>
                </div>
              </div>
            `)
          );

          progressActions.appendChild(
            ui.el(`
              <div class="p-4 rounded-2xl bg-white border border-slate-200">
                <div class="font-medium">${escapeHtml(p.title)}</div>
                <div class="mt-2 flex flex-wrap items-center gap-2 text-sm">
                  <button class="px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50" data-next="${p.id}">
                    เลื่อนขั้น (รอ → กำลังทำ → เสร็จแล้ว)
                  </button>
                  <label class="text-slate-500">ETA</label>
                  <input type="date" class="input py-2 px-3 rounded-xl" value="${escapeHtml(p.eta)}" data-eta="${p.id}" />
                </div>
              </div>
            `)
          );
        });

        // next status
        progressActions.querySelectorAll("[data-next]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const id = btn.dataset.next;
            const all = getProgress();
            const item = all[me.id].find((x) => x.id === id);
            const order = ["รอ", "กำลังทำ", "เสร็จแล้ว"];
            const i = order.indexOf(item.status);
            item.status = order[Math.min(i + 1, order.length - 1)];
            setProgress(all);
            render();
          });
        });

        // eta update
        progressActions.querySelectorAll("[data-eta]").forEach((inp) => {
          inp.addEventListener("change", () => {
            const id = inp.dataset.eta;
            const all = getProgress();
            const item = all[me.id].find((x) => x.id === id);
            item.eta = inp.value || item.eta;
            setProgress(all);
            render();
          });
        });
      }

      resetProgress.addEventListener("click", () => {
        const all = getProgress();
        all[me.id] = defaultProgressTemplate();
        setProgress(all);
        render();
      });

      ensure();
      render();
    },

    renderWorks() {
      const worksList = document.getElementById("worksList");
      worksList.innerHTML = "";
      window.HYGIEGO_DATA.works.forEach((w) => {
        const badge =
          w.status === "ผ่านมาตรฐาน"
            ? "bg-emerald-50 text-emerald-700"
            : w.status === "กำลังติดตาม"
            ? "bg-amber-50 text-amber-700"
            : "bg-slate-100 text-slate-700";

        worksList.appendChild(
          ui.el(`
            <div class="card">
              <div class="text-sm text-slate-500">Case #${escapeHtml(w.id)}</div>
              <div class="font-semibold mt-1">${escapeHtml(w.name)}</div>
              <div class="text-sm text-slate-600 mt-2">${escapeHtml(w.summary)}</div>
              <div class="mt-4">
                <span class="badge ${badge}">${escapeHtml(w.status)}</span>
              </div>
            </div>
          `)
        );
      });
    },

    renderPartners() {
      const partnersList = document.getElementById("partnersList");
      partnersList.innerHTML = "";
      window.HYGIEGO_DATA.partners.forEach((p) => {
        partnersList.appendChild(
          ui.el(`
            <div class="p-4 rounded-2xl bg-white border border-slate-200">
              <div class="font-semibold">${escapeHtml(p.name)}</div>
              <div class="text-sm text-slate-600 mt-1">${escapeHtml(p.desc)}</div>
            </div>
          `)
        );
      });
    },
  };

  // Admin features
  const admin = {
    initChat() {
      const users = load(LS.users, []);
      const customers = users.filter((u) => u.role === "customer");

      const listEl = document.getElementById("adminCustomerList");
      const labelEl = document.getElementById("adminChatRoomLabel");
      const messagesEl = document.getElementById("adminChatMessages");
      const formEl = document.getElementById("adminChatForm");
      const inputEl = document.getElementById("adminChatInput");
      const clearBtn = document.getElementById("adminClearChat");

      let selectedCustomerId = customers[0]?.id || null;

      function renderCustomerList() {
        listEl.innerHTML = "";
        customers.forEach((c) => {
          const active = c.id === selectedCustomerId;
          const btn = ui.el(`
            <button class="w-full text-left p-4 rounded-2xl border ${active ? "bg-slate-900 text-white border-slate-900" : "bg-white border-slate-200 hover:bg-slate-50"}">
              <div class="font-medium">${escapeHtml(c.shopName || c.email)}</div>
              <div class="text-xs ${active ? "text-white/70" : "text-slate-500"}">${escapeHtml(c.email)}</div>
            </button>
          `);
          btn.addEventListener("click", () => {
            selectedCustomerId = c.id;
            renderCustomerList();
            renderChat();
          });
          listEl.appendChild(btn);
        });
      }

      function renderChat() {
        if (!selectedCustomerId) return;
        const customersMap = Object.fromEntries(customers.map((c) => [c.id, c]));
        labelEl.textContent = customersMap[selectedCustomerId]?.shopName || "—";

        const chats = getChats();
        const room = chats[selectedCustomerId] || [];
        messagesEl.innerHTML = "";

        room.forEach((m) => {
          const isAdmin = m.from === "admin";
          messagesEl.appendChild(
            ui.el(`
              <div class="flex ${isAdmin ? "justify-end" : "justify-start"}">
                <div class="max-w-[85%] msg ${isAdmin ? "msg-me" : "msg-other"}">
                  <div>${escapeHtml(m.text)}</div>
                  <div class="mt-2 ${isAdmin ? "text-white/70" : "text-slate-500"} text-[11px]">${ui.fmtTime(m.at)}</div>
                </div>
              </div>
            `)
          );
        });
        messagesEl.scrollTop = messagesEl.scrollHeight;
      }

      formEl.addEventListener("submit", (e) => {
        e.preventDefault();
        const text = inputEl.value.trim();
        if (!text || !selectedCustomerId) return;

        const chats = getChats();
        chats[selectedCustomerId] = chats[selectedCustomerId] || [];
        chats[selectedCustomerId].push({ id: uid(), from: "admin", text, at: nowISO() });
        setChats(chats);
        inputEl.value = "";
        renderChat();
      });

      clearBtn.addEventListener("click", () => {
        if (!selectedCustomerId) return;
        const chats = getChats();
        chats[selectedCustomerId] = [];
        setChats(chats);
        renderChat();
      });

      renderCustomerList();
      renderChat();

      setInterval(renderChat, 800);
    },

    initBookings() {
      const listEl = document.getElementById("adminBookingsList");
      const refreshBtn = document.getElementById("adminRefreshBookings");

      function render() {
        const users = load(LS.users, []);
        const customers = users.filter((u) => u.role === "customer");
        const all = getBookings();

        listEl.innerHTML = "";
        const rows = [];

        customers.forEach((c) => {
          (all[c.id] || []).forEach((b) => {
            rows.push({ customer: c, booking: b });
          });
        });

        if (rows.length === 0) {
          listEl.appendChild(ui.el(`<div class="text-sm text-slate-500">ยังไม่มีรายการจอง</div>`));
          return;
        }

        rows
          .sort((a, b) => (a.booking.date + a.booking.time).localeCompare(b.booking.date + b.booking.time))
          .forEach(({ customer, booking }) => {
            listEl.appendChild(
              ui.el(`
                <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <div class="flex items-start justify-between gap-3">
                    <div>
                      <div class="font-medium">${escapeHtml(booking.typeLabel)}</div>
                      <div class="text-sm text-slate-600 mt-1">${escapeHtml(booking.date)} • ${escapeHtml(booking.time)}</div>
                      <div class="text-sm text-slate-500 mt-2">ลูกค้า: <span class="font-medium text-slate-900">${escapeHtml(customer.shopName || customer.email)}</span></div>
                      <div class="text-sm text-slate-500 mt-1">หมายเหตุ: ${escapeHtml(booking.note || "—")}</div>
                    </div>
                    <div class="text-xs text-slate-500">สร้างเมื่อ: ${ui.fmtTime(booking.createdAt)}</div>
                  </div>
                </div>
              `)
            );
          });
      }

      refreshBtn.addEventListener("click", render);
      render();
    },

    initPayments() {
      const listEl = document.getElementById("adminPaymentsList");
      const refreshBtn = document.getElementById("adminRefreshPayments");
      const plans = window.HYGIEGO_DATA.plans;

      function render() {
        const users = load(LS.users, []);
        const customers = users.filter((u) => u.role === "customer");
        const payments = getPayments();

        listEl.innerHTML = "";

        customers.forEach((c) => {
          const p = payments[c.id] || { planId: null, paid: false, updatedAt: null };
          const plan = p.planId ? plans[p.planId] : null;

          listEl.appendChild(
            ui.el(`
              <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <div class="flex items-start justify-between gap-3">
                  <div>
                    <div class="font-medium">${escapeHtml(c.shopName || c.email)}</div>
                    <div class="text-sm text-slate-600 mt-1">แพ็กเกจ: <span class="font-medium text-slate-900">${escapeHtml(plan ? plan.label : "—")}</span></div>
                    <div class="text-sm text-slate-600 mt-1">ราคา: <span class="font-medium text-slate-900">${plan ? "฿" + plan.price.toLocaleString("th-TH") : "—"}</span></div>
                  </div>
                  <div class="text-right">
                    <div class="badge ${p.paid ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}">${p.paid ? "จ่ายแล้ว" : "ยังไม่จ่าย"}</div>
                    <div class="text-xs text-slate-500 mt-2">${p.updatedAt ? ("อัปเดต: " + ui.fmtTime(p.updatedAt)) : ""}</div>
                  </div>
                </div>
              </div>
            `)
          );
        });
      }

      refreshBtn.addEventListener("click", render);
      render();
    },

    initProgress() {
      const selectEl = document.getElementById("adminProgressCustomer");
      const editorEl = document.getElementById("adminProgressEditor");
      const refreshBtn = document.getElementById("adminRefreshProgress");

      function loadCustomers() {
        const users = load(LS.users, []);
        const customers = users.filter((u) => u.role === "customer");
        selectEl.innerHTML = "";
        customers.forEach((c) => {
          selectEl.appendChild(ui.el(`<option value="${c.id}">${escapeHtml(c.shopName || c.email)}</option>`));
        });
        if (!selectEl.value && customers[0]) selectEl.value = customers[0].id;
      }

      function renderEditor() {
        const customerId = selectEl.value;
        if (!customerId) return;

        const all = getProgress();
        if (!all[customerId]) all[customerId] = defaultProgressTemplate();
        setProgress(all);

        const list = all[customerId];
        editorEl.innerHTML = "";

        list.forEach((p) => {
          editorEl.appendChild(
            ui.el(`
              <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <div class="font-medium">${escapeHtml(p.title)}</div>

                <div class="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                  <div>
                    <label class="text-slate-600">สถานะ</label>
                    <select class="mt-1 w-full input py-2 px-3 rounded-xl" data-status="${p.id}">
                      <option ${p.status === "รอ" ? "selected" : ""}>รอ</option>
                      <option ${p.status === "กำลังทำ" ? "selected" : ""}>กำลังทำ</option>
                      <option ${p.status === "เสร็จแล้ว" ? "selected" : ""}>เสร็จแล้ว</option>
                    </select>
                  </div>

                  <div>
                    <label class="text-slate-600">ETA (คาดว่าจะเสร็จ)</label>
                    <input type="date" class="mt-1 w-full input py-2 px-3 rounded-xl" value="${escapeHtml(p.eta)}" data-eta="${p.id}" />
                  </div>

                  <div class="flex items-end">
                    <button class="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50" data-save="${p.id}">
                      บันทึก
                    </button>
                  </div>
                </div>
              </div>
            `)
          );
        });

        editorEl.querySelectorAll("[data-save]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const id = btn.dataset.save;
            const statusEl = editorEl.querySelector(`[data-status="${id}"]`);
            const etaEl = editorEl.querySelector(`[data-eta="${id}"]`);

            const all = getProgress();
            const item = all[customerId].find((x) => x.id === id);
            item.status = statusEl.value;
            item.eta = etaEl.value || item.eta;
            setProgress(all);
            alert("บันทึกแล้ว ✅");
          });
        });
      }

      refreshBtn.addEventListener("click", () => {
        loadCustomers();
        renderEditor();
      });

      selectEl.addEventListener("change", renderEditor);

      loadCustomers();
      renderEditor();
    },
  };

  // Simple HTML escaping for safety in UI rendering
  function escapeHtml(str) {
    return String(str ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  return { auth, guard, ui, customer, admin };
})();
