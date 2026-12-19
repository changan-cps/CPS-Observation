// CPS Survey – home page, annual surveys and training courses (หลักสูตรอบรม · 培训课程)
//
// Pages (all through the same web app URL):
//   (no page) or ?page=home        home: annual survey (by year) or training tests (by course)
//   ?page=home&v=train | v=survey   home opened on the course list / the year list
//   ?page=course&course=<id>            one course: its sessions, test links, QR codes, dashboard
//   ?page=ct&course=<id>&set=pre|post[&s=<session id>]   take a course test
//   ?page=cdash&course=<id>             results of one course
//   ?page=cedit[&course=<id>]           create / edit a course, its sessions and its questions (admin password)
// The old CPS pre/post-test pages (?page=pre, post, test) are unchanged and listed as a course on the home page.
//
// Code.gs needs one line, as the first line inside doGet(e) (it replaces the line of the pre/post-test):
//   var tp = e && e.parameter && e.parameter.page; var rp = routePage_(e, tp || 'home'); if (rp) return rp;
// Without a page the home page opens; the annual survey itself is ?page=survey and its dashboard ?page=dash (both Code.gs).
//
// Admin password: Project Settings → Script Properties → ADMIN_PASS. Without it nobody can create or edit courses.
//
// Sheets (created on first use): Surveys, Courses, CourseForms, Sessions, CourseAnswers.

var CT_HEAD = {
  Surveys: ['Year', 'TitleTH', 'TitleCN', 'SurveyLink', 'DashLink', 'Active'],
  Courses: ['ID', 'NameTH', 'NameCN', 'DescTH', 'DescCN', 'Pre', 'Post', 'PostSame', 'PassPct', 'MaxTry', 'Shuffle', 'Active', 'Updated'],
  CourseForms: ['CourseID', 'Set', 'JSON', 'Updated'],
  Sessions: ['ID', 'CourseID', 'Date', 'Start', 'End', 'Place', 'Trainer', 'Note', 'Active'],
  CourseAnswers: ['Timestamp', 'CourseID', 'SessionID', 'Set', 'Lang', 'EmpID', 'Name', 'Level', 'Dept', 'DeptOther', 'Team',
                  'Score', 'Total', 'Detail', 'Answers', 'DurationSec']
};
var CT_TYPES = ['choice', 'multi', 'text', 'scale', 'section'];

// ---------- routing ----------
function routePage_(e, page) {
  if (page === 'pre' || page === 'post' || page === 'test') return testPage_(e, page);
  var files = { home: 'Home', course: 'Home', ct: 'CourseTest', cdash: 'CourseDash', cedit: 'CourseEdit' };
  if (!files[page]) return null;   // survey, dash and anything else: Code.gs
  var p = (e && e.parameter) || {}, base = p.base || '';
  var d = { page: page, url: /^https:\/\/changan-cps\.github\.io\//.test(base) ? base : ScriptApp.getService().getUrl(),
            v: p.v || '', c: p.course || '', s: p.s || '', set: p.set === 'post' ? 'post' : 'pre', txt: ctTxt_() };
  d.helmet = HtmlService.createHtmlOutputFromFile('Helmet').getContent().replace(/\s/g, '');
  if (page === 'home' || page === 'course') { d.home = homeData(); d.mascot = HtmlService.createHtmlOutputFromFile('Mascot').getContent().replace(/\s/g, ''); }
  if (page === 'ct') { d.cfg = ctConfig_(d.c, d.set); d.mascot = HtmlService.createHtmlOutputFromFile('Mascot').getContent().replace(/\s/g, ''); }
  if (page === 'cdash') d.dash = cdashData(d.c);
  if (page === 'cedit') d.secs = { pre: TEST_SEC, post: TEST_SEC_POST };   // the 5 CPS sections, offered as the starting sections of a course
  var t = HtmlService.createTemplateFromFile(files[page]);
  t.data = JSON.stringify(d).replace(/</g, '\\u003c');
  t.common = HtmlService.createHtmlOutputFromFile('TrainCommon').getContent();
  var title = { home: 'CPS Survey & Training', course: 'CPS Training', ct: 'CPS Training Test', cdash: 'CPS Training Results', cedit: 'CPS Course Editor' }[page];
  return t.evaluate().setTitle(title)
    .setFaviconUrl('https://raw.githubusercontent.com/changan-cps/cps-observation/main/icons/cps_helmet_icon_192.png')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

// ---------- texts ----------
var CT_TXT = {
  th: {
    home: 'หน้าแรก', back: 'ย้อนกลับ', pickWhat: 'เลือกสิ่งที่ต้องการทำ',
    annual: 'แบบสำรวจประจำปี', annualSub: 'เลือกปี แล้วทำแบบสำรวจ หรือดู Dashboard',
    train: 'แบบทดสอบการอบรม', trainSub: 'เลือกหลักสูตร ทำแบบทดสอบก่อน–หลังเรียน และดูผล',
    year: 'ปี', doSurvey: 'ทำแบบสำรวจ', dash: 'Dashboard', noYear: 'ยังไม่มีแบบสำรวจ',
    courses: 'หลักสูตรอบรม', addCourse: 'เพิ่มหลักสูตร', addYear: 'เพิ่ม / แก้ไขปี', noCourse: 'ยังไม่มีหลักสูตร',
    sessions: 'รอบการอบรม', noSession: 'ยังไม่มีรอบการอบรม', nextSession: 'รอบถัดไป', sessionsN: '{n} รอบ',
    pre: 'แบบทดสอบก่อนเรียน', post: 'แบบทดสอบหลังเรียน', preS: 'ก่อนเรียน', postS: 'หลังเรียน', results: 'ผลคะแนน', edit: 'แก้ไขหลักสูตร', qr: 'QR Code',
    oldCps: 'CPS (แบบทดสอบชุดเดิม)', place: 'สถานที่', trainer: 'วิทยากร', today: 'วันนี้', allSessions: 'ทุกรอบ',
    pickSession: 'เลือกรอบการอบรม', session: 'รอบการอบรม', qrFor: 'QR Code ของรอบนี้', copy: 'คัดลอกลิงก์', copied: 'คัดลอกแล้ว',
    // test
    lang: 'กรุณาเลือกภาษา · 请选择语言', info: 'ข้อมูลผู้ทำแบบทดสอบ', emp: 'รหัสพนักงาน', empPh: 'เช่น 12345', name: 'ชื่อ-นามสกุล',
    pos: 'ตำแหน่งงาน', items: '{n} ข้อ', score: 'คะแนนของคุณ', pass: 'ผ่าน', fail: 'ไม่ผ่าน', passAt: 'เกณฑ์ผ่าน {n} คะแนนขึ้นไป',
    und: 'เกณฑ์คะแนนความเข้าใจ', close: 'ปิด', retry: 'ทำแบบทดสอบอีกครั้ง', tries: 'ทำแล้ว {n}/{m} ครั้ง',
    limit: 'รหัสพนักงานนี้ทำแบบทดสอบครบ {m} ครั้งแล้ว ไม่สามารถทำซ้ำได้', bye: 'บันทึกเรียบร้อยแล้ว', byeSub: 'ปิดหน้านี้ได้เลย ขอบคุณครับ/ค่ะ 🙏',
    gain: 'พัฒนาขึ้น {n} 🎉', same: 'เท่ากับก่อนเรียน', drop: 'ลดลง {n}', saved: 'บันทึกคำตอบแล้ว', allRight: 'ถูกทุกข้อ ยอดเยี่ยม! 🎉',
    who: 'ยืนยันตัวตนผู้ทำแบบทดสอบ', findPh: 'พิมพ์รหัสพนักงาน หรือ ชื่อ', find: 'ค้นหา', finding: 'กำลังค้นหา…',
    findHint: 'พิมพ์บางส่วนของรหัสพนักงาน หรือชื่อ ก็ได้ ถ้ามีหลายคนจะขึ้นรายชื่อให้เลือก',
    pickOne: 'กรุณาเลือกชื่อของคุณ', notFound: 'ไม่พบข้อมูลแบบทดสอบก่อนเรียนของ "{q}"',
    needPre: 'ต้องทำแบบทดสอบก่อนเรียนของหลักสูตรนี้ก่อน จึงจะทำแบบทดสอบหลังเรียนได้', goPre: 'ไปทำแบบทดสอบก่อนเรียน',
    notMe: 'ไม่ใช่ฉัน', start: 'เริ่มทำแบบทดสอบ', yourPre: 'คะแนนแบบทดสอบก่อนเรียนของคุณ', lvl: ['ต่ำ', 'กลาง', 'เก่งมาก'], lvlL: 'ระดับ',
    cheer: 'สู้ๆ ในการทำแบบทดสอบหลังเรียน! ต้องได้คะแนน {n} คะแนนขึ้นไป (จาก {t} คะแนน) จึงจะผ่าน 💪', cheer0: 'สู้ๆ ในการทำแบบทดสอบหลังเรียน! 💪',
    textPh: 'พิมพ์คำตอบ', scaleLo: 'น้อยที่สุด', scaleHi: 'มากที่สุด', multiHint: 'เลือกได้มากกว่า 1 ข้อ', closed: 'แบบทดสอบนี้ยังไม่เปิด',
    noQ: 'ยังไม่มีคำถาม', pts: 'คะแนน', ptsN: '{n} คะแนน',
    // dashboard
    people: 'คน', avg: 'คะแนนเฉลี่ย', passRate: 'ผ่านเกณฑ์', search: 'ค้นหารหัสพนักงาน / ชื่อ', none: 'ยังไม่มีข้อมูล',
    allDept: 'ทุก Workshop', refresh: 'รีเฟรช', excel: 'ดาวน์โหลด Excel', list: 'ผลรายบุคคล', attempt: 'ตอบครั้งที่',
    sumPts: 'คะแนนรวม', cmpCol: 'เปรียบเทียบคะแนน ก่อน–หลังเรียน', up: 'ดีขึ้น', down: 'แย่ลง', even: 'เท่าเดิม', date: 'วันที่',
    answers: 'คำตอบทั้งหมด', both: 'ทำครบทั้งสองครั้ง', change: 'เปลี่ยนแปลง',
    // admin
    pass: 'รหัสผู้ดูแล', login: 'เข้าสู่ระบบ', badPass: 'รหัสผู้ดูแลไม่ถูกต้อง', noPassSet: 'ยังไม่ได้ตั้งรหัสผู้ดูแล (Script Properties: ADMIN_PASS)'
  },
  cn: {
    home: '首页', back: '返回', pickWhat: '请选择要进行的项目',
    annual: '年度调查', annualSub: '选择年份，填写调查或查看看板',
    train: '培训测试', trainSub: '选择课程，进行课前–课后测试并查看结果',
    year: '年份', doSurvey: '填写调查', dash: '看板', noYear: '暂无调查',
    courses: '培训课程', addCourse: '新增课程', addYear: '新增 / 编辑年份', noCourse: '暂无课程',
    sessions: '培训场次', noSession: '暂无培训场次', nextSession: '下一场', sessionsN: '{n} 场',
    pre: '课前测试', post: '课后测试', preS: '课前', postS: '课后', results: '成绩', edit: '编辑课程', qr: '二维码',
    oldCps: 'CPS（原测试）', place: '地点', trainer: '讲师', today: '今天', allSessions: '全部场次',
    pickSession: '选择培训场次', session: '培训场次', qrFor: '本场次二维码', copy: '复制链接', copied: '已复制',
    lang: 'กรุณาเลือกภาษา · 请选择语言', info: '答题人信息', emp: '工号', empPh: '例如：12345', name: '姓名',
    pos: '职位', items: '共 {n} 题', score: '您的得分', pass: '通过', fail: '未通过', passAt: '及格线 {n} 分及以上',
    und: '理解度得分', close: '关闭', retry: '再测一次', tries: '已答 {n}/{m} 次',
    limit: '该工号已完成 {m} 次测试，不能再次作答', bye: '已记录', byeSub: '可以关闭此页面，谢谢 🙏',
    gain: '提高了 {n} 🎉', same: '与课前相同', drop: '下降了 {n}', saved: '答案已记录', allRight: '全部答对，太棒了！🎉',
    who: '确认答题人身份', findPh: '输入工号或姓名', find: '查找', finding: '查找中…',
    findHint: '输入工号或姓名的任意部分即可，有多人时请从列表中选择',
    pickOne: '请选择您的姓名', notFound: '未找到 "{q}" 的课前测试记录',
    needPre: '必须先完成本课程的课前测试，才能参加课后测试', goPre: '去做课前测试',
    notMe: '不是我', start: '开始答题', yourPre: '您的课前测试得分', lvl: ['低', '中', '优秀'], lvlL: '水平',
    cheer: '课后测试加油！需要获得 {n} 分及以上（满分 {t} 分）才算通过 💪', cheer0: '课后测试加油！💪',
    textPh: '请输入答案', scaleLo: '最低', scaleHi: '最高', multiHint: '可多选', closed: '此测试尚未开放',
    noQ: '暂无题目', pts: '分', ptsN: '{n} 分',
    people: '人', avg: '平均分', passRate: '通过率', search: '搜索工号 / 姓名', none: '暂无数据',
    allDept: '全部车间', refresh: '刷新', excel: '下载 Excel', list: '个人成绩', attempt: '第几次作答',
    sumPts: '总分', cmpCol: '课前–课后成绩对比', up: '提高', down: '下降', even: '持平', date: '日期',
    answers: '全部答案', both: '两次都完成', change: '变化',
    pass: '管理员密码', login: '登录', badPass: '管理员密码错误', noPassSet: '尚未设置管理员密码（Script Properties: ADMIN_PASS）'
  }
};

// Workshop and job level lists come from the pre/post-test (Tests.gs) and the survey's own questions.
function ctTxt_() {
  var t = testTxt_(), out = {};
  ['th', 'cn'].forEach(function (l) {
    out[l] = {};
    Object.keys(CT_TXT[l]).forEach(function (k) { out[l][k] = CT_TXT[l][k]; });
    ['depts', 'posO', 'dept', 'team', 'teamPh', 'deptPh', 'opt', 'need', 'send', 'sending', 'err'].forEach(function (k) { out[l][k] = t[l][k]; });
  });
  return out;
}

// ---------- sheets ----------
function ctSheet_(name, ss) {
  ss = ss || ss_();
  var sh = ss.getSheetByName(name), head = CT_HEAD[name];
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#0B1F8F').setFontColor('#FFFFFF');
    sh.setFrozenRows(1);
    sh.getRange(2, 1, 999, head.length).setNumberFormat('@');   // keep IDs, dates and times as typed
    if (name === 'Surveys') sh.getRange(2, 1, 1, head.length).setValues([['2026', 'แบบสำรวจ CPS ปี 2026', '2026 年终 CPS 调查', 'survey', 'dash', 'Y']]);
  }
  return sh;
}
function ctRows_(name, ss) {
  var sh = ctSheet_(name, ss), n = sh.getLastRow() - 1;
  return n > 0 ? sh.getRange(2, 1, n, CT_HEAD[name].length).getValues() : [];
}
function ctObj_(name, r) { var o = {}; CT_HEAD[name].forEach(function (h, i) { o[h] = r[i]; }); return o; }
function ctStr_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), v.getFullYear() < 1900 ? 'HH:mm' : 'yyyy-MM-dd');
  return String(v == null ? '' : v).trim();
}
function ctYes_(v) { v = String(v).toUpperCase(); return v === 'Y' || v === 'TRUE' || v === '1'; }

function ctCourse_(r) {
  return { id: ctStr_(r[0]), th: ctStr_(r[1]), cn: ctStr_(r[2]), dth: ctStr_(r[3]), dcn: ctStr_(r[4]), pre: ctYes_(r[5]), post: ctYes_(r[6]),
           postSame: ctYes_(r[7]), passPct: +r[8] || 0, maxTry: r[9] === '' ? 3 : +r[9] || 0, shuffle: ctYes_(r[10]), active: ctYes_(r[11]) };
}
function ctSession_(r) {
  return { id: ctStr_(r[0]), c: ctStr_(r[1]), date: ctStr_(r[2]), start: ctStr_(r[3]), end: ctStr_(r[4]), place: ctStr_(r[5]),
           trainer: ctStr_(r[6]), note: ctStr_(r[7]), active: r[8] === '' || ctYes_(r[8]) };
}
function ctCourses_(ss) { return ctRows_('Courses', ss).map(ctCourse_).filter(function (c) { return c.id; }); }
function ctFindCourse_(id, ss) { return ctCourses_(ss).filter(function (c) { return c.id === String(id); })[0] || null; }
function ctSessions_(cid, ss) {
  return ctRows_('Sessions', ss).map(ctSession_).filter(function (s) { return s.id && s.active && (!cid || s.c === cid); })
    .sort(function (a, b) { return (a.date + a.start) < (b.date + b.start) ? -1 : 1; });
}
function ctForm_(cid, set, ss) {
  var rows = ctRows_('CourseForms', ss);
  for (var i = rows.length - 1; i >= 0; i--) {
    if (ctStr_(rows[i][0]) === cid && rows[i][1] === set) { try { return JSON.parse(rows[i][2]); } catch (e) { return { items: [] }; } }
  }
  return { items: [] };
}

// ---------- public data ----------
function homeData() {
  var ss = ss_(), sessions = ctSessions_('', ss), now = ctStr_(new Date());
  var surveys = ctRows_('Surveys', ss).filter(function (r) { return ctStr_(r[0]) && ctYes_(r[5] === '' ? 'Y' : r[5]); }).map(function (r) {
    return { year: ctStr_(r[0]), th: ctStr_(r[1]), cn: ctStr_(r[2]), link: ctStr_(r[3]), dash: ctStr_(r[4]) };
  }).sort(function (a, b) { return a.year < b.year ? 1 : -1; });
  var courses = ctCourses_(ss).filter(function (c) { return c.active; }).map(function (c) {
    var ss2 = sessions.filter(function (s) { return s.c === c.id; });
    c.sessions = ss2;
    c.next = ss2.filter(function (s) { return s.date >= now; })[0] || ss2[ss2.length - 1] || null;
    return c;
  });
  return { surveys: surveys, courses: courses, today: now };
}

// The test as the participant gets it: options shuffled (when the course says so), no answer key.
function ctConfig_(cid, set) {
  var ss = ss_(), c = ctFindCourse_(cid, ss);
  if (!c || !c.active) return { missing: true };
  var form = ctForm_(cid, set === 'post' && c.postSame ? 'pre' : set, ss), total = 0, items = [];
  (form.items || []).forEach(function (q) {
    var it = { id: q.id, t: q.t, th: { q: q.th.q || '' }, cn: { q: (q.cn && q.cn.q) || q.th.q || '' }, r: !!q.r, p: +q.p || 0 };
    if (q.t === 'choice' || q.t === 'multi') {
      var idx = q.th.o.map(function (o, i) { return i; });
      if (c.shuffle) for (var j = idx.length - 1; j > 0; j--) { var k = Math.floor(Math.random() * (j + 1)), x = idx[j]; idx[j] = idx[k]; idx[k] = x; }
      it.o = idx.map(function (i) { return { i: i, th: q.th.o[i], cn: (q.cn && q.cn.o && q.cn.o[i]) || q.th.o[i] }; });
      it.s = (q.a || []).length > 0;
      if (it.s) total += it.p || 1;
    }
    items.push(it);
  });
  var passAt = set === 'post' && c.passPct ? Math.round(total * c.passPct) / 100 : 0;
  return { course: c, set: set, open: set === 'post' ? c.post : c.pre, items: items, total: total, passAt: passAt,
           sessions: ctSessions_(cid, ss), today: ctStr_(new Date()) };
}

// ---------- taking a test ----------
function ctScore_(form, ans) {
  var score = 0, total = 0, detail = '';
  (form.items || []).forEach(function (q) {
    if ((q.t !== 'choice' && q.t !== 'multi') || !(q.a || []).length) return;
    var p = +q.p || 1, a = ans[q.id], ok;
    total += p;
    if (q.t === 'choice') ok = a !== '' && a != null && q.a.indexOf(+a) >= 0;
    else {
      var got = (Array.isArray(a) ? a : []).map(Number).sort().join(','), want = q.a.map(Number).sort().join(',');
      ok = got === want;
    }
    if (ok) score += p;
    detail += ok ? '1' : '0';
  });
  return { score: Math.round(score * 100) / 100, total: total, detail: detail };
}

function ctPeople_(cid, ss) {   // per employee in this course: latest pre-test details, best pre score, number of tries
  var p = {}, order = [];
  ctRows_('CourseAnswers', ss).forEach(function (r) {
    if (ctStr_(r[1]) !== cid) return;
    var e = testEmp_(r[5]);
    if (!e) return;
    var x = p[e];
    if (!x) { x = p[e] = { emp: e, pre: 0, post: 0, hasPre: false }; order.push(e); }
    if (r[3] === 'pre') {
      x.pre++; x.hasPre = true;
      x.name = ctStr_(r[6]); x.pos = +r[7] || 0; x.dept = +r[8] || ''; x.deptOther = ctStr_(r[9]); x.team = ctStr_(r[10]); x.session = ctStr_(r[2]);
      if (x.score == null || +r[11] >= x.score) { x.score = +r[11]; x.total = +r[12]; }
    } else if (r[3] === 'post') x.post++;
  });
  return { p: p, order: order };
}

// Post-test sign-in within one course: any part of the employee ID or of the name.
function ctFind(cid, q) {
  cid = String(cid || ''); var raw = String(q == null ? '' : q).trim(), id = testEmp_(raw), nm = raw.replace(/\s/g, '').toLowerCase();
  var out = { q: raw, list: [] };
  if (!nm) return out;
  var P = ctPeople_(cid), p = P.p;
  if (p[id] && p[id].hasPre) out.list.push(p[id]);
  for (var i = P.order.length - 1; i >= 0 && out.list.length < 20; i--) {
    var x = p[P.order[i]];
    if (!x.hasPre || x.emp === id) continue;
    if (x.emp.indexOf(id) >= 0 || x.name.replace(/\s/g, '').toLowerCase().indexOf(nm) >= 0) out.list.push(x);
  }
  return out;
}
function ctUsed(cid, set, emp) {
  var c = ctFindCourse_(cid), x = ctPeople_(String(cid)).p[testEmp_(emp)];
  return { emp: testEmp_(emp), used: x ? x[set === 'post' ? 'post' : 'pre'] : 0, max: c ? c.maxTry : 0 };
}

function ctSubmit(r) {
  var cid = String(r.c || ''), set = r.set === 'post' ? 'post' : 'pre', lang = r.lang === 'cn' ? 'cn' : 'th';
  var emp = testEmp_(r.emp).slice(0, 30);
  if (!emp) throw new Error('Employee ID required');
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = ss_(), c = ctFindCourse_(cid, ss);
    if (!c || !c.active || !(set === 'post' ? c.post : c.pre)) return { closed: true };
    var form = ctForm_(cid, set === 'post' && c.postSame ? 'pre' : set, ss), ans = r.ans || {};
    var P = ctPeople_(cid, ss).p[emp], used = P ? P[set] : 0;
    var info = { name: r.name, pos: r.pos, dept: r.dept, deptOther: r.deptOther, team: r.team };
    if (set === 'post' && c.pre) {   // the post-test belongs to someone who took the pre-test of this course
      if (!P || !P.hasPre) return { noPre: true };
      info = { name: P.name, pos: P.pos, dept: P.dept, deptOther: P.deptOther, team: P.team };
    }
    if (c.maxTry && used >= c.maxTry) return { limit: true, used: used, max: c.maxTry };
    var sc = ctScore_(form, ans), keep = {};
    (form.items || []).forEach(function (q) {   // store only answers to known questions, trimmed
      if (q.t === 'section' || ans[q.id] == null) return;
      var a = ans[q.id];
      keep[q.id] = Array.isArray(a) ? a.map(Number) : q.t === 'text' ? String(a).slice(0, 1000) : +a;
    });
    var sid = String(r.s || (set === 'post' && P ? P.session : '') || '');
    var sh = ctSheet_('CourseAnswers', ss), row = sh.getLastRow() + 1;
    sh.getRange(row, 1, 1, CT_HEAD.CourseAnswers.length).setNumberFormat('@');
    sh.getRange(row, 1).setNumberFormat('yyyy-mm-dd hh:mm:ss');
    sh.getRange(row, 1, 1, CT_HEAD.CourseAnswers.length).setValues([[new Date(), cid, sid, set, lang, emp, String(info.name || '').trim().slice(0, 80),
      String(+info.pos || ''), String(+info.dept || ''), String(info.deptOther || '').trim().slice(0, 80), String(info.team || '').trim().slice(0, 80),
      String(sc.score), String(sc.total), sc.detail, JSON.stringify(keep), String(+r.sec || 0)]]);
    var passAt = set === 'post' && c.passPct ? Math.round(sc.total * c.passPct) / 100 : 0;
    return { set: set, score: sc.score, total: sc.total, detail: sc.detail, passAt: passAt, used: used + 1, max: c.maxTry,
             pre: set === 'post' && P && P.hasPre ? { score: P.score, total: P.total } : null };
  } finally { lock.releaseLock(); }
}

// ---------- results ----------
function cdashData(cid) {
  cid = String(cid || '');
  var ss = ss_(), c = ctFindCourse_(cid, ss);
  if (!c) return { missing: true };
  function pub(set) {   // questions without answer keys
    var f = ctForm_(cid, set === 'post' && c.postSame ? 'pre' : set, ss);
    return (f.items || []).map(function (q) {
      return { id: q.id, t: q.t, th: q.th.q, cn: (q.cn && q.cn.q) || q.th.q, o: q.th.o || [], ocn: (q.cn && q.cn.o) || q.th.o || [], s: (q.a || []).length > 0, p: +q.p || 1 };
    });
  }
  var rows = ctRows_('CourseAnswers', ss).filter(function (r) { return ctStr_(r[1]) === cid; }).map(function (r) {
    return [r[0] instanceof Date ? r[0].getTime() : String(r[0]), ctStr_(r[2]), r[3], r[4], testEmp_(r[5]), ctStr_(r[6]), +r[7] || 0, +r[8] || 0,
            ctStr_(r[9]), ctStr_(r[10]), +r[11] || 0, +r[12] || 0, ctStr_(r[13]), ctStr_(r[14])];
  });
  return { course: c, sessions: ctRows_('Sessions', ss).map(ctSession_).filter(function (s) { return s.c === cid; }),
           pre: pub('pre'), post: pub('post'), rows: rows, sheet: ss.getUrl() };
}

// ---------- admin ----------
function ctAdmin_(pass) {
  var want = PropertiesService.getScriptProperties().getProperty('ADMIN_PASS');
  if (!want) throw new Error('NOPASS');
  if (String(pass || '') !== want) throw new Error('BADPASS');
}
function adminCheck(pass) { ctAdmin_(pass); return true; }

function adminLoad(pass, cid) {
  ctAdmin_(pass);
  var ss = ss_(), c = cid ? ctFindCourse_(cid, ss) : null;
  return { course: c, pre: c ? ctForm_(c.id, 'pre', ss) : { items: [] }, post: c ? ctForm_(c.id, 'post', ss) : { items: [] },
           sessions: c ? ctSessions_(c.id, ss) : [], surveys: homeData().surveys };
}

function ctClean_(form) {   // keep only what the editor is meant to store
  var items = [];
  ((form && form.items) || []).slice(0, 200).forEach(function (q, n) {
    if (CT_TYPES.indexOf(q.t) < 0) return;
    function side(s) { s = s || {}; return { q: String(s.q || '').slice(0, 1000), o: (s.o || []).slice(0, 20).map(function (o) { return String(o).slice(0, 300); }) }; }
    var it = { id: String(q.id || ('q' + n)).replace(/[^\w-]/g, '').slice(0, 20) || ('q' + n), t: q.t, th: side(q.th), cn: side(q.cn) };
    if (q.t === 'choice' || q.t === 'multi') {
      var keep = [], ans = (q.a || []).map(Number);   // drop empty options, keeping the answer key on the same options
      it.th.o.forEach(function (o, i) { if (o.trim() || (it.cn.o[i] || '').trim()) keep.push(i); });
      it.a = keep.map(function (i, n) { return ans.indexOf(i) >= 0 ? n : -1; }).filter(function (n) { return n >= 0; });
      it.cn.o = keep.map(function (i) { return it.cn.o[i] || ''; });
      it.th.o = keep.map(function (i) { return it.th.o[i]; });
      if (q.t === 'choice') it.a = it.a.slice(0, 1);
      it.p = Math.max(0, Math.min(100, +q.p || 1));
    } else { delete it.th.o; delete it.cn.o; }
    it.r = q.t !== 'section' && !!q.r;
    items.push(it);
  });
  return { items: items };
}

function adminSave(pass, d) { ctAdmin_(pass); return ctSave_(d); }

function ctSave_(d) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = ss_(), c = d.course || {}, id = String(c.id || '').replace(/[^\w-]/g, '');
    var now = new Date(), sh = ctSheet_('Courses', ss), rows = ctRows_('Courses', ss), at = -1;
    if (!id) id = 'C' + Utilities.formatDate(now, Session.getScriptTimeZone(), 'yyMMddHHmmss');
    rows.forEach(function (r, i) { if (ctStr_(r[0]) === id) at = i; });
    var row = [id, String(c.th || '').slice(0, 200), String(c.cn || '').slice(0, 200), String(c.dth || '').slice(0, 1000), String(c.dcn || '').slice(0, 1000),
      c.pre ? 'Y' : 'N', c.post ? 'Y' : 'N', c.postSame ? 'Y' : 'N', String(Math.max(0, Math.min(100, +c.passPct || 0))),
      String(Math.max(0, Math.min(20, c.maxTry === '' || c.maxTry == null ? 3 : +c.maxTry || 0))), c.shuffle ? 'Y' : 'N', c.active === false ? 'N' : 'Y',
      Utilities.formatDate(now, Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm')];
    var r0 = at >= 0 ? at + 2 : sh.getLastRow() + 1;
    sh.getRange(r0, 1, 1, row.length).setNumberFormat('@').setValues([row]);
    ['pre', 'post'].forEach(function (set) {   // one row per course and set
      var f = JSON.stringify(ctClean_(d[set]));
      if (f.length > 45000) throw new Error('TOOBIG');
      var fs = ctSheet_('CourseForms', ss), fr = ctRows_('CourseForms', ss), fa = -1;
      fr.forEach(function (r, i) { if (ctStr_(r[0]) === id && r[1] === set) fa = i; });
      var rr = fa >= 0 ? fa + 2 : fs.getLastRow() + 1;
      fs.getRange(rr, 1, 1, 4).setNumberFormat('@').setValues([[id, set, f, row[12]]]);
    });
    if (d.sessions) {   // sessions of this course: update, add, and switch off the ones removed in the editor
      var ssh = ctSheet_('Sessions', ss), sr = ctRows_('Sessions', ss), keep = {};
      d.sessions.slice(0, 300).forEach(function (s, n) {
        var sid = String(s.id || '').replace(/[^\w-]/g, '') || ('S' + Utilities.formatDate(now, Session.getScriptTimeZone(), 'yyMMddHHmmss') + n);
        keep[sid] = true;
        var v = [sid, id, String(s.date || '').slice(0, 10), String(s.start || '').slice(0, 5), String(s.end || '').slice(0, 5),
                 String(s.place || '').slice(0, 200), String(s.trainer || '').slice(0, 200), String(s.note || '').slice(0, 500), 'Y'];
        var si = -1;
        sr.forEach(function (r, i) { if (ctStr_(r[0]) === sid) si = i; });
        var rr = si >= 0 ? si + 2 : ssh.getLastRow() + 1;
        ssh.getRange(rr, 1, 1, v.length).setNumberFormat('@').setValues([v]);
        if (si < 0) sr.push(v);
      });
      sr.forEach(function (r, i) { if (ctStr_(r[1]) === id && !keep[ctStr_(r[0])]) ssh.getRange(i + 2, 9).setValue('N'); });
    }
    return { id: id };
  } finally { lock.releaseLock(); }
}

function adminSurveys(pass, list) {
  ctAdmin_(pass);
  var sh = ctSheet_('Surveys'), n = sh.getLastRow() - 1;
  if (n > 0) sh.getRange(2, 1, n, CT_HEAD.Surveys.length).clearContent();
  var rows = (list || []).slice(0, 50).filter(function (s) { return String(s.year || '').trim(); }).map(function (s) {
    return [String(s.year).trim().slice(0, 10), String(s.th || '').slice(0, 200), String(s.cn || '').slice(0, 200),
            String(s.link || '').trim().slice(0, 500), String(s.dash || '').trim().slice(0, 500), 'Y'];
  });
  if (rows.length) sh.getRange(2, 1, rows.length, CT_HEAD.Surveys.length).setNumberFormat('@').setValues(rows);
  return homeData().surveys;
}

// ---------- one-time setup: the CPS course ----------
// Run setupCpsCourse once in the Apps Script editor (choose it in the function list → Run).
// It makes the course "CPS" from the CPS question sheets (TestQuestions = pre-test, TestQuestionsPost = post-test),
// with the 5 CPS sections, 1 point per pre-test question, 0.5 per post-test question, pass at 80%, 3 attempts,
// and two training days. Running it again updates the same course and days (answers already given stay).
// Dates, times and place can be changed later on the course editor page (แก้ไขหลักสูตร → รอบการอบรม).
var CPS_COURSE_DAYS = ['2026-12-22', '2026-12-23'];

function setupCpsCourse() {
  var ss = ss_();
  function form(type, pts) {
    var bank = testBank_(ss, type), items = [];
    TEST_SEC.forEach(function (x, i) {
      var n = i + 1, sec = bank.sec[n] || { th: x[0], cn: x[1] };
      items.push({ id: 's' + n, t: 'section', th: { q: sec.th }, cn: { q: sec.cn } });
      bank.qs.filter(function (q) { return q.s === n; }).forEach(function (q) {
        items.push({ id: q.k, t: 'choice', th: { q: q.th[0], o: q.th.slice(1) }, cn: { q: q.cn[0], o: q.cn.slice(1) }, a: [0], p: pts, r: true });
      });
    });
    bank.qs.filter(function (q) { return !(q.s >= 1 && q.s <= TEST_SEC.length); }).forEach(function (q) {   // questions without a section number
      items.push({ id: q.k, t: 'choice', th: { q: q.th[0], o: q.th.slice(1) }, cn: { q: q.cn[0], o: q.cn.slice(1) }, a: [0], p: pts, r: true });
    });
    return { items: items, same: !!bank.same };
  }
  var pre = form('pre', TEST_POINTS.pre), post = form('post', TEST_POINTS.post);
  var out = ctSave_({
    course: { id: 'CPS', th: 'CPS (Changan Production System)', cn: 'CPS（长安生产方式）',
              dth: 'หลักสูตรอบรม CPS 2 วัน · แบบทดสอบก่อนเรียน 15 ข้อ และหลังเรียน 30 ข้อ (เต็ม 15 คะแนน) · ผ่านเมื่อได้ 12 คะแนนขึ้นไป',
              dcn: 'CPS 两天培训 · 课前测试 15 题，课后测试 30 题（满分 15 分）· 12 分及以上通过',
              pre: true, post: true, postSame: post.same, passPct: TEST_PASS.post * 100, maxTry: TEST_MAX.post, shuffle: true, active: true },
    pre: pre, post: post.same ? pre : post,
    sessions: CPS_COURSE_DAYS.map(function (d, i) { return { id: 'CPS-D' + (i + 1), date: d, note: 'วันที่ ' + (i + 1) }; })
  });
  Logger.log('Course ' + out.id + ': pre-test ' + pre.items.filter(function (q) { return q.t === 'choice'; }).length +
             ' questions, post-test ' + post.items.filter(function (q) { return q.t === 'choice'; }).length + ' questions, days ' + CPS_COURSE_DAYS.join(', '));
  return out;
}
