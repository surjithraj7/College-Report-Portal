const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'eduvoice.db');
let db;

function getDB() {
  if (!db) db = new Database(DB_PATH);
  return db;
}

function initDB() {
  const db = getDB();

  // ─── Tables ─────────────────────────────────────────────────────────
  db.exec(`
    CREATE TABLE IF NOT EXISTS departments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      code TEXT NOT NULL UNIQUE,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('student','admin','department')),
      student_id TEXT,
      department_id INTEGER,
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (department_id) REFERENCES departments(id)
    );

    CREATE TABLE IF NOT EXISTS complaints (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      complaint_no TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      priority TEXT NOT NULL DEFAULT 'Medium' CHECK(priority IN ('Low','Medium','High','Critical')),
      status TEXT NOT NULL DEFAULT 'Submitted' CHECK(status IN ('Submitted','Under Review','In Progress','Resolved','Rejected','Closed')),
      student_id INTEGER NOT NULL,
      assigned_department_id INTEGER,
      ai_category TEXT,
      ai_summary TEXT,
      ai_priority TEXT,
      ai_tags TEXT,
      admin_notes TEXT,
      department_notes TEXT,
      resolution TEXT,
      is_anonymous INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      resolved_at DATETIME,
      FOREIGN KEY (student_id) REFERENCES users(id),
      FOREIGN KEY (assigned_department_id) REFERENCES departments(id)
    );

    CREATE TABLE IF NOT EXISTS complaint_timeline (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      complaint_id INTEGER NOT NULL,
      action TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      actor_name TEXT,
      note TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (complaint_id) REFERENCES complaints(id)
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      message TEXT NOT NULL,
      type TEXT DEFAULT 'info',
      is_read INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );
  `);

  // ─── Seed Departments ────────────────────────────────────────────────
  const deptCount = db.prepare('SELECT COUNT(*) as c FROM departments').get();
  if (deptCount.c === 0) {
    const insertDept = db.prepare('INSERT INTO departments (name, code) VALUES (?, ?)');
    const depts = [
      ['Computer Science', 'CS'],
      ['Electronics & Communication', 'EC'],
      ['Mechanical Engineering', 'ME'],
      ['Civil Engineering', 'CE'],
      ['Administration', 'ADMIN'],
      ['Hostel Management', 'HOSTEL'],
      ['Library', 'LIB'],
      ['Canteen', 'CANTEEN'],
    ];
    depts.forEach(([name, code]) => insertDept.run(name, code));
    console.log('✅ Departments seeded');
  }

  // ─── Seed Users ──────────────────────────────────────────────────────
  const userCount = db.prepare('SELECT COUNT(*) as c FROM users').get();
  if (userCount.c === 0) {
    const adminPwd = bcrypt.hashSync('admin123', 10);
    const deptPwd = bcrypt.hashSync('dept123', 10);
    const stuPwd = bcrypt.hashSync('student123', 10);

    const insertUser = db.prepare(`
      INSERT INTO users (name, email, password, role, student_id, department_id)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    // Admin
    insertUser.run('Dr. Principal Kumar', 'admin@college.edu', adminPwd, 'admin', null, null);

    // Department heads
    insertUser.run('Prof. Ramesh (CS Dept)', 'cs@college.edu', deptPwd, 'department', null, 1);
    insertUser.run('Prof. Sunita (EC Dept)', 'ec@college.edu', deptPwd, 'department', null, 2);
    insertUser.run('Dr. Venkat (Admin)', 'admin.dept@college.edu', deptPwd, 'department', null, 5);
    insertUser.run('Mr. Rajan (Hostel)', 'hostel@college.edu', deptPwd, 'department', null, 6);

    // Students
    insertUser.run('Arun Kumar', 'arun@student.edu', stuPwd, 'student', 'CS22B001', null);
    insertUser.run('Priya Sharma', 'priya@student.edu', stuPwd, 'student', 'EC22B042', null);
    insertUser.run('Rohith Menon', 'rohith@student.edu', stuPwd, 'student', 'ME21A015', null);

    // Seed sample complaints
    const insertComplaint = db.prepare(`
      INSERT INTO complaints (complaint_no, title, description, category, priority, status, student_id, assigned_department_id, ai_summary, ai_category)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertComplaint.run('CMP-2025-001','Projector broken in Room 204','The projector in Hall 204 has been non-functional for 2 weeks affecting all classes.','Infrastructure','High','Under Review',6,1,'Equipment failure impacting teaching quality. Urgent attention needed.','Equipment Failure');
    insertComplaint.run('CMP-2025-002','Attendance portal error','My attendance shows 58% but I have attended all classes. Exam eligibility at risk.','Academic','Critical','In Progress',6,1,'Data integrity issue affecting student exam eligibility. Immediate review required.','Data Error');
    insertComplaint.run('CMP-2025-003','Hostel water supply cut','No water in Block C for 3 days. Students are severely affected.','Hostel','Critical','Resolved',7,6,'Essential amenity disruption resolved after 3 days. Follow-up maintenance recommended.','Basic Amenities');

    console.log('✅ Seed users and complaints created');
    console.log('\n📋 LOGIN CREDENTIALS:');
    console.log('   ADMIN    → admin@college.edu / admin123');
    console.log('   DEPT(CS) → cs@college.edu / dept123');
    console.log('   DEPT(EC) → ec@college.edu / dept123');
    console.log('   STUDENT  → arun@student.edu / student123');
    console.log('   STUDENT  → priya@student.edu / student123\n');
  }

  console.log('✅ Database initialized:', DB_PATH);
}

module.exports = { getDB, initDB };
