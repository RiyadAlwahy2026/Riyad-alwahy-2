
let currentUser = null;
let currentGroup = null;
let unsubscribeStudents = null;
let students = [];

// تسجيل الدخول
async function login() {
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  const message = document.getElementById("loginMessage");

  try {
    message.textContent = "جارٍ تسجيل الدخول...";

    const result = await auth.signInWithEmailAndPassword(email, password);
    const userDoc = await db.collection("users").doc(result.user.uid).get();

console.log("UID:", result.user.uid);
console.log("Project:", firebase.app().options.projectId);
console.log("Document exists:", userDoc.exists);
console.log("Document ID:", userDoc.id);

    if (!userDoc.exists) {
  message.textContent =
    "الحساب غير مسجل. UID: " + result.user.uid +
    " | Project: " + firebase.app().options.projectId;
  await auth.signOut();
  return;
    }

    const data = userDoc.data();

    if (
      (data.role === "girls" && data.group !== "girls") ||
      (data.role === "boys" && data.group !== "boys") ||
      (data.role === "admin" && data.group !== "all")
    ) {
      await auth.signOut();
      message.textContent = "صلاحيات الحساب غير صحيحة.";
      return;
    }

    if (!["admin", "girls", "boys"].includes(data.role)) {
      await auth.signOut();
      message.textContent = "نوع الحساب غير معروف.";
      return;
    }

    currentUser = {
      uid: result.user.uid,
      email: result.user.email,
      name: data.name || "مستخدم",
      role: data.role,
      group: data.group
    };

    showDashboard();

  } catch (error) {
    console.error("LOGIN ERROR:", error);
    message.textContent = "خطأ: " + error.message;
  }
}

// لوحة التحكم
function showDashboard() {
  document.getElementById("loginPage").style.display = "none";
  document.getElementById("dashboard").style.display = "block";

  document.getElementById("welcome").textContent =
    "مرحبا " + currentUser.name;

  document.getElementById("girlsButton").style.display =
    currentUser.role === "admin" || currentUser.group === "girls"
      ? "inline-block" : "none";

  document.getElementById("boysButton").style.display =
    currentUser.role === "admin" || currentUser.group === "boys"
      ? "inline-block" : "none";

  if (currentUser.role !== "admin") {
    showGroup(currentUser.group);
  }
}

// عرض القسم
function showGroup(group) {
  if (!currentUser) return;

  if (currentUser.role !== "admin" && currentUser.group !== group) {
    alert("ليس لديك صلاحية الدخول لهذا القسم.");
    return;
  }

  currentGroup = group;

  if (unsubscribeStudents) {
    unsubscribeStudents();
    unsubscribeStudents = null;
  }

  document.getElementById("groupTitle").textContent =
    group === "girls" ? "قسم البنات" : "قسم الذكور";

  unsubscribeStudents = db.collection("groups")
    .doc(group)
    .collection("students")
    .onSnapshot(snapshot => {
      students = [];

      snapshot.forEach(doc => {
        students.push({
          id: doc.id,
          ...doc.data()
        });
      });

      students.sort((a, b) => Number(a.number) - Number(b.number));
      renderStudents();

    }, error => {
      console.error("STUDENTS ERROR:", error);
      alert("مشكل في تحميل التلاميذ: " + error.message);
    });
}

// عرض جدول 160 تلميذا
function renderStudents() {
  const tbody = document.getElementById("studentsBody");
  tbody.innerHTML = "";

  for (let i = 1; i <= 160; i++) {
    const student = students.find(s => Number(s.number) === i);
    const tr = document.createElement("tr");

    if (student) {
      tr.innerHTML = `
        <td>${i}</td>
        <td>${safe(student.firstName || "")}</td>
        <td>${safe(student.lastName || "")}</td>
        <td>${safe(student.daily || "")}</td>
        <td>${safe(student.hizbs || "")}</td>
        <td>${safe(student.absence || "")}</td>
        <td>${safe(student.teacherNote || "")}</td>
        <td>${safe(student.adminNote || "")}</td>
        <td>
          <button onclick="editStudent('${student.id}')">تعديل</button>
        </td>
      `;
    } else {
      tr.innerHTML = `<td>${i}</td><td colspan="8">فارغ</td>`;
    }

    tbody.appendChild(tr);
  }
}

// حماية النصوص
function safe(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

// إضافة تلميذ
async function addStudent() {
  if (!currentGroup) {
    alert("اختر القسم أولا.");
    return;
  }

  const firstName = document.getElementById("firstName").value.trim();
  const lastName = document.getElementById("lastName").value.trim();

  if (!firstName || !lastName) {
    alert("اكتب الاسم والنسب.");
    return;
  }

  const usedNumbers = students.map(s => Number(s.number));
  let number = 1;

  while (usedNumbers.includes(number) && number <= 160) {
    number++;
  }

  if (number > 160) {
    alert("القسم ممتلئ، الحد الأقصى 160 تلميذا.");
    return;
  }

  try {
    await db.collection("groups")
      .doc(currentGroup)
      .collection("students")
      .doc(String(number))
      .set({
        number,
        firstName,
        lastName,
        daily: "",
        hizbs: "",
        absence: "",
        teacherNote: "",
        adminNote: "",
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });

    document.getElementById("firstName").value = "";
    document.getElementById("lastName").value = "";

    alert("تمت إضافة التلميذ بنجاح.");

  } catch (error) {
    console.error(error);
    alert("تعذرت الإضافة: " + error.message);
  }
}


// تعديل معلومات التلميذ
async function editStudent(id) {
  const student = students.find(s => s.id === id);
  if (!student) return;

  const firstName = prompt("الاسم:", student.firstName || "");
  if (firstName === null) return;

  const lastName = prompt("النسب:", student.lastName || "");
  if (lastName === null) return;

  const daily = prompt("الحفظ اليومي:", student.daily || "");
  if (daily === null) return;

  const hizbs = prompt("عدد الأحزاب:", student.hizbs || "");
  if (hizbs === null) return;

  const absence = prompt("الغياب:", student.absence || "");
  if (absence === null) return;

  const teacherNote = prompt(
    "ملاحظة الأستاذ:",
    student.teacherNote || ""
  );
  if (teacherNote === null) return;

  let adminNote = student.adminNote || "";

  if (currentUser.role === "admin") {
    const value = prompt("ملاحظة الإدارة:", adminNote);
    if (value === null) return;
    adminNote = value;
  }

  try {
    const updates = {
      firstName,
      lastName,
      daily,
      hizbs,
      absence,
      teacherNote,
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    };

    if (currentUser.role === "admin") {
      updates.adminNote = adminNote;
    }

    await db.collection("groups")
      .doc(currentGroup)
      .collection("students")
      .doc(id)
      .update(updates);

    alert("تم تعديل معلومات التلميذ.");

  } catch (error) {
    console.error(error);
    alert("تعذر التعديل: " + error.message);
  }
}

// تصدير الجدول إلى CSV
function exportCSV() {
  if (!currentGroup) {
    alert("اختر القسم أولا.");
    return;
  }

  const headers = [
    "رقم",
    "الاسم",
    "النسب",
    "الحفظ اليومي",
    "عدد الأحزاب",
    "الغياب",
    "ملاحظة الأستاذ",
    "ملاحظة الإدارة"
  ];

  const rows = students.map(s => [
    s.number,
    s.firstName,
    s.lastName,
    s.daily,
    s.hizbs,
    s.absence,
    s.teacherNote,
    s.adminNote
  ]);

  const csv = "\uFEFF" + [headers, ...rows]
    .map(row => row.map(v =>
      '"' + String(v ?? "").replace(/"/g, '""') + '"'
    ).join(";"))
    .join("\n");

  const blob = new Blob([csv], {
    type: "text/csv;charset=utf-8;"
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "riyad-alwahy-" + currentGroup + ".csv";
  link.click();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// تسجيل الخروج
async function logout() {
  try {
    if (unsubscribeStudents) {
      unsubscribeStudents();
      unsubscribeStudents = null;
    }

    await auth.signOut();

    currentUser = null;
    currentGroup = null;
    students = [];

    document.getElementById("dashboard").style.display = "none";
    document.getElementById("loginPage").style.display = "block";

  } catch (error) {
    console.error(error);
    alert("تعذر تسجيل الخروج.");
  }
}

// ربط الأزرار
document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("loginButton").onclick = login;

  document.getElementById("girlsButton").onclick = () => {
    showGroup("girls");
  };

  document.getElementById("boysButton").onclick = () => {
    showGroup("boys");
  };

  document.getElementById("addButton").onclick = addStudent;
  document.getElementById("exportButton").onclick = exportCSV;
  document.getElementById("logoutButton").onclick = logout;
});
