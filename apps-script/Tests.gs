// CPS Survey 2026 – pre-test / post-test (แบบทดสอบก่อนเรียน / หลังเรียน · 课前 / 课后测试)
// Pre-test: <web app URL>?page=pre     Post-test: <web app URL>?page=post     Results: <web app URL>?page=test
// Admin: edit the questions in the "TestQuestions" sheet (pre-test) and the "TestQuestionsPost" sheet (post-test);
// answers are stored in the "Tests" sheet. Pre and post are matched by employee ID.
// While the post-test has no questions of its own, it uses the pre-test questions.
// Each employee ID can take each test TEST_MAX times (a web app cannot see the visitor's IP address, so the limit is per employee ID); the latest attempt is the one that counts.
//
// Code.gs needs one line, as the first line inside doGet(e):
//   var tp = e && e.parameter && e.parameter.page; if (tp === 'pre' || tp === 'post' || tp === 'test') return testPage_(e, tp);

var TEST_MAX = { pre: 3, post: 3 };   // attempts per employee ID (0 = no limit)
var TEST_HEAD = ['Timestamp', 'Type', 'Lang', 'EmpID', 'Name', 'Dept', 'DeptOther', 'Team', 'Score', 'Total', 'Detail', 'DurationSec'];

// Sections: [ภาษาไทย, 中文]
var TEST_SEC = [
  ['ความรู้จากการฝึกอบรม', '培训知识'],
  ['ความรู้เชิงปฏิบัติการ', '实操知识'],
  ['ทัศนคติที่มีต่อการปฏิบัติงาน', '工作态度'],
  ['การแก้ปัญหาในการทำงาน', '工作中的问题解决'],
  ['ความตระหนักในด้านความปลอดภัย', '安全意识']
];
// Questions: [section, ภาษาไทย, 中文]  –  "question | correct answer | wrong | wrong | wrong" (the page shuffles the options)
var TEST_Q = [
  [1, 'CPS ย่อมาจากอะไร | Changan Production System | Changan Process Standard | Central Production Schedule | Changan Performance Score',
      'CPS 的全称是什么 | Changan Production System | Changan Process Standard | Central Production Schedule | Changan Performance Score'],
  [1, 'จุดประสงค์หลักของมาตรฐานการทำงานคืออะไร | ให้ทุกคนทำงานแบบเดียวกัน ได้ผลที่คาดการณ์ได้ และเป็นฐานของการปรับปรุง | ใช้ตรวจจับคนทำผิด | ใช้แสดงให้ผู้ตรวจดู | ทำให้งานช้าลงเพื่อความปลอดภัย',
      '标准作业的主要目的是什么 | 让所有人按同样的方法作业，结果可预期，并作为改善的基础 | 用来抓犯错的人 | 用来给检查人员看 | 为了安全让作业变慢'],
  [1, 'งานเพิ่มคุณค่า (VA) คือข้อใด | ประกอบชิ้นส่วนให้ถูกต้องตามที่ลูกค้าต้องการ | เดินไปหยิบเครื่องมือ | รอชิ้นส่วน | แก้งานที่ประกอบผิด',
      '以下哪项是增值作业 (VA) | 按客户要求正确装配零件 | 走去拿工具 | 等待零件 | 返修装错的产品'],
  [2, 'ก่อนเริ่มงานที่สถานี ควรทำสิ่งใดกับ OIS | ตรวจว่าเป็น Version ปัจจุบันและตรงกับรุ่นที่ผลิต | ไม่ต้องดู เพราะจำได้แล้ว | ดูเฉพาะวันที่มีผู้ตรวจ | เก็บใส่ตู้เพื่อไม่ให้เปื้อน',
      '在工位开始作业前，应如何对待 OIS | 确认是最新版本并与生产车型一致 | 不用看，已经记住了 | 只在有人检查的那天看 | 收进柜子里以免弄脏'],
  [2, 'พบว่าชิ้นส่วนในกล่องต่ำกว่าเส้น Min ควรทำอย่างไร | แจ้งหรือส่งสัญญาณเรียกเติมตามวิธีที่กำหนด | ใช้ต่อจนหมดแล้วค่อยแจ้ง | หยิบจากสถานีข้าง ๆ มาใช้ | ขีดเส้น Min ใหม่ให้ต่ำลง',
      '发现料盒内零件低于 Min 线时应怎么做 | 按规定方法通知或发出补料信号 | 用完再通知 | 从旁边工位拿来用 | 把 Min 线重新画低'],
  [2, 'ขั้นตอนใน OIS ไม่ตรงกับสภาพงานจริง ควรทำอย่างไร | แจ้งหัวหน้าเพื่อทบทวนและแก้ไขมาตรฐานตามขั้นตอน | ทำตามความเคยชิน | แก้ OIS ด้วยตัวเอง | ไม่ต้องทำอะไร',
      'OIS 的步骤与实际作业不一致时应怎么做 | 通知班长，按流程评审并修订标准 | 按习惯做 | 自己修改 OIS | 什么都不用做'],
  [3, 'ท่านมอง PJO อย่างไร | เป็นโอกาสตรวจว่ามาตรฐานใช้ได้จริงและช่วยให้งานดีขึ้น | เป็นการจับผิด | เป็นงานเอกสารที่เสียเวลา | เป็นเรื่องของหัวหน้าเท่านั้น',
      '您如何看待 PJO | 是确认标准是否真正可行、帮助改进工作的机会 | 是挑毛病 | 是浪费时间的文书工作 | 只是领导的事'],
  [3, 'ท่านคิดอย่างไรกับช่องสีแดงบนบอร์ด | เป็นข้อมูลที่ทำให้เห็นปัญหาและนำไปแก้ไข | น่าอาย ควรหลีกเลี่ยง | ควรเปลี่ยนเป็นสีเขียวเพื่อให้บอร์ดดูดี | เป็นความผิดของหัวหน้า',
      '您如何看待看板上的红色格 | 是让问题显现并加以解决的信息 | 很丢人，应该避免 | 应改成绿色让看板好看 | 是领导的错'],
  [3, 'เมื่อผู้ตรวจ Audit พบข้อบกพร่องในพื้นที่ของท่าน ท่านควรคิดอย่างไร | เป็นโอกาสปรับปรุงมาตรฐานของพื้นที่ | โชคร้ายที่ถูกเจอ | ต้องหาคนรับผิด | ครั้งหน้าต้องซ่อนให้ดีกว่านี้',
      '审核员在您的区域发现缺陷时，您应该怎么想 | 是改善本区域标准的机会 | 被发现真倒霉 | 必须找人担责 | 下次要藏得更好'],
  [4, 'จะรู้ได้อย่างไรว่าการปรับปรุงได้ผล | เทียบตัวเลขก่อนและหลังภายใต้เงื่อนไขเดียวกัน | ทีมรู้สึกว่าดีขึ้น | หัวหน้าบอกว่าดี | ไม่มีใครบ่น',
      '如何知道改善有效 | 在相同条件下对比改善前后的数据 | 团队感觉变好了 | 领导说好 | 没有人抱怨'],
  [4, 'พนักงานเดินหาชิ้นส่วน 12 วินาทีทุกคัน แนวทางใดเหมาะที่สุด | จัดตำแหน่งวางชิ้นส่วนให้หยิบได้ถูกต้องใกล้จุดใช้ | ให้เดินเร็วขึ้น | เพิ่มคนช่วยหยิบ | ลดการตรวจสอบ',
      '员工每台车要走动找零件 12 秒，哪种做法最合适 | 把零件定置在使用点附近，便于正确拿取 | 让员工走快一点 | 增加人手帮忙拿 | 减少检查'],
  [4, 'ชิ้นส่วนสองรุ่นวางปนในกล่องเดียวกัน ความเสี่ยงหลักคืออะไร | หยิบผิดรุ่น ทำให้เกิดของเสียและงานแก้ | กล่องหนัก | กล่องเต็มเร็ว | นับยาก',
      '两种车型的零件混放在同一料盒中，主要风险是什么 | 拿错型号，造成不良品和返修 | 料盒太重 | 料盒很快装满 | 不好清点'],
  [5, 'รถลากชิ้นส่วนกำลังวิ่งมาในทางร่วม ผู้เดินเท้าควรทำอย่างไร | หยุด มอง และข้ามในทางข้ามที่กำหนดเมื่อปลอดภัย | รีบวิ่งตัดหน้า | เดินต่อเพราะรถต้องหยุดให้ | เดินดูโทรศัพท์ต่อไป',
      '物料牵引车正驶入人车共用通道，行人应怎么做 | 停下、观察，确认安全后从规定的人行横道通过 | 赶紧跑着抢在车前通过 | 继续走，因为车必须让人 | 继续边走边看手机'],
  [5, 'เมื่อเกิดเหตุฉุกเฉินและมีสัญญาณเตือน ควรทำอย่างไร | หยุดงานอย่างปลอดภัย และไปยังจุดรวมพลตามเส้นทางที่กำหนด | ทำงานต่อจนจบรอบ | กลับไปเอาของส่วนตัว | รอให้หัวหน้ามาบอก',
      '发生紧急情况并响起警报时应怎么做 | 安全地停止作业，按规定路线前往集合点 | 继续做完这一循环 | 回去拿私人物品 | 等班长来通知'],
  [5, 'ชั้นวางมีกล่องซ้อนสูงเกินระดับที่กำหนด ควรทำอย่างไร | ลดจำนวนให้อยู่ในระดับที่กำหนด และแจ้งผู้รับผิดชอบการเติมของ | ปล่อยไว้ถ้ายังไม่ล้ม | ใช้เชือกมัด | ซ้อนให้เท่ากันทุกแถว',
      '货架上的料盒堆叠超过规定高度时应怎么做 | 减少到规定高度以内，并通知补料负责人 | 只要没倒就不管 | 用绳子绑住 | 每排堆成一样高']
];

// Post-test questions, same format as TEST_SEC / TEST_Q. Empty = no own set yet: the post-test then uses the pre-test questions,
// until a "TestQuestionsPost" sheet with questions exists (copy the "TestQuestions" sheet, rename it and edit the rows).
var TEST_SEC_POST = [];   // empty = same section names as the pre-test
var TEST_Q_POST = [];

var TEST_TXT = {
  th: {
    preTitle: 'แบบทดสอบก่อนเรียน CPS', postTitle: 'แบบทดสอบหลังเรียน CPS',
    preIntro: 'ทำก่อนเริ่มอบรม เพื่อวัดความรู้พื้นฐาน · {n} ข้อ', postIntro: 'ทำหลังจบการอบรม เพื่อวัดความรู้ที่เพิ่มขึ้น · {n} ข้อ',
    info: 'ข้อมูลผู้ทำแบบทดสอบ', emp: 'รหัสพนักงาน', empPh: 'เช่น 12345', name: 'ชื่อ-นามสกุล', sec: 'หมวด',
    pre: 'ก่อนเรียน', post: 'หลังเรียน', score: 'คะแนนของคุณ',
    preDone: 'บันทึกคะแนนก่อนเรียนแล้ว',
    close: 'ปิด', retry: 'ทำแบบทดสอบอีกครั้ง', tries: 'ทำแล้ว {n}/{m} ครั้ง',
    limit: 'รหัสพนักงานนี้ทำแบบทดสอบครบ {m} ครั้งแล้ว ไม่สามารถทำซ้ำได้',
    bye: 'บันทึกคะแนนเรียบร้อยแล้ว', byeSub: 'ปิดหน้านี้ได้เลย ขอบคุณที่ทำแบบทดสอบ 🙏',
    gain: 'พัฒนาขึ้น {n} คะแนน 🎉', same: 'คะแนนเท่ากับก่อนเรียน', drop: 'คะแนนลดลง {n} คะแนน',
    noPre: 'ไม่พบคะแนนก่อนเรียนของรหัสพนักงานนี้',
    dashTitle: 'ผลแบบทดสอบก่อน–หลังเรียน', people: 'คน', avg: 'คะแนนเฉลี่ย', both: 'ทำครบทั้งสองครั้ง',
    change: 'เปลี่ยนแปลง', bySec: 'ตอบถูกรายหมวด', byDept: 'สรุปตาม Workshop', byQ: 'ตอบถูกรายข้อ', list: 'ผลรายบุคคล',
    search: 'ค้นหารหัสพนักงาน / ชื่อ', none: 'ยังไม่มีข้อมูล', allDept: 'ทุก Workshop', q: 'คำถาม', date: 'วันที่',
    refresh: 'รีเฟรช', excel: 'ดาวน์โหลด Excel', admin: 'จัดการ (Google Sheet)', pts: 'คะแนน'
  },
  cn: {
    preTitle: 'CPS 课前测试', postTitle: 'CPS 课后测试',
    preIntro: '培训开始前填写，了解基础知识 · 共 {n} 题', postIntro: '培训结束后填写，了解学习效果 · 共 {n} 题',
    info: '答题人信息', emp: '工号', empPh: '例如：12345', name: '姓名', sec: '第',
    pre: '课前', post: '课后', score: '您的得分',
    preDone: '课前成绩已记录',
    close: '关闭', retry: '再测一次', tries: '已答 {n}/{m} 次',
    limit: '该工号已完成 {m} 次测试，不能再次作答',
    bye: '成绩已记录', byeSub: '可以关闭此页面，感谢您的参与 🙏',
    gain: '提高了 {n} 分 🎉', same: '与课前成绩相同', drop: '下降了 {n} 分',
    noPre: '未找到该工号的课前成绩',
    dashTitle: '课前–课后测试结果', people: '人', avg: '平均分', both: '两次都完成',
    change: '变化', bySec: '各部分正确率', byDept: '按车间汇总', byQ: '各题正确率', list: '个人成绩',
    search: '搜索工号 / 姓名', none: '暂无数据', allDept: '全部车间', q: '题目', date: '日期',
    refresh: '刷新', excel: '下载 Excel', admin: '管理 (Google Sheet)', pts: '分'
  }
};
// wording reused from the "Questions" sheet of the survey
var TEST_REUSE = ['dept', 'deptO', 'pick', 'deptPh', 'team', 'teamPh', 'opt', 'need', 'send', 'sending', 'err',
  'quizHint', 'quizGot', 'quizFix', 'quizAll'];

function testPage_(e, page) {
  var base = (e && e.parameter && e.parameter.base) || '';
  var dash = page === 'test';
  var d = dash ? testDash_() : testConfig_(page);
  d.url = /^https:\/\/changan-cps\.github\.io\//.test(base) ? base : ScriptApp.getService().getUrl();
  d.helmet = HtmlService.createHtmlOutputFromFile('Helmet').getContent().replace(/\s/g, '');
  if (!dash) d.mascot = HtmlService.createHtmlOutputFromFile('Mascot').getContent().replace(/\s/g, '');
  var t = HtmlService.createTemplateFromFile(dash ? 'TestDash' : 'Test');
  t.data = JSON.stringify(d).replace(/</g, '\\u003c');
  return t.evaluate()
    .setTitle(dash ? 'CPS Pre/Post-test Results' : page === 'post' ? 'CPS Post-test' : 'CPS Pre-test')
    .setFaviconUrl('https://raw.githubusercontent.com/changan-cps/cps-observation/main/icons/cps_helmet_icon_192.png')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function testHead_(sh, head) {
  sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#0B1F8F').setFontColor('#FFFFFF');
  sh.setFrozenRows(1);
}

function testSheet_(ss) {
  ss = ss || ss_();
  var sh = ss.getSheetByName('Tests');
  if (!sh) {
    sh = ss.insertSheet('Tests');
    testHead_(sh, TEST_HEAD);
    sh.getRange('D:D').setNumberFormat('@');   // employee ID keeps leading zeros
    sh.getRange('K:K').setNumberFormat('@');   // 1/0 per question
  }
  return sh;
}

// Question sheet: rows s1, s2, ... = section names; rows t1, t2, ... = questions (column B = section number).
// type 'post' reads "TestQuestionsPost"; if that has no questions, the pre-test set is returned with same: true.
function testBank_(ss, type) {
  ss = ss || ss_();
  var post = type === 'post', name = post ? 'TestQuestionsPost' : 'TestQuestions';
  var Q = post ? TEST_Q_POST : TEST_Q, S = post && TEST_SEC_POST.length ? TEST_SEC_POST : TEST_SEC;
  var sh = ss.getSheetByName(name);
  if (!sh && post && !Q.length) return testSame_(ss);
  if (!sh) {
    sh = ss.insertSheet(name);
    testHead_(sh, ['Key (อย่าแก้ / 勿改)', 'หมวด / 部分', 'ภาษาไทย', '中文', 'หมายเหตุ / 备注']);
    var rows = S.map(function (s, i) { return ['s' + (i + 1), i + 1, s[0], s[1], 'ชื่อหมวด · 部分名称']; })
      .concat(Q.map(function (q, i) {
        return ['t' + (i + 1), q[0], q[1], q[2], i ? '' : 'คำถาม | คำตอบที่ถูก | ตัวเลือกผิด 3 ข้อ (ระบบสลับลำดับให้เอง) · 题目 | 正确答案 | 3 个错误选项（系统自动打乱）'];
      }));
    sh.getRange(2, 1, rows.length, 5).setValues(rows).setWrap(true).setVerticalAlignment('top');
    sh.setColumnWidth(1, 110); sh.setColumnWidth(2, 80); sh.setColumnWidth(3, 460); sh.setColumnWidth(4, 460); sh.setColumnWidth(5, 300);
  }
  var v = sh.getDataRange().getValues(), sec = {}, qs = [];
  function parts(s) { return String(s).split('|').map(function (x) { return x.trim(); }).filter(function (x) { return x !== ''; }); }
  for (var i = 1; i < v.length; i++) {
    var k = String(v[i][0]).trim(), th = String(v[i][2]).trim(), cn = String(v[i][3]).trim();
    if (/^s\d+$/.test(k) && th) sec[+k.slice(1)] = { th: th, cn: cn || th };
    if (/^t\d+$/.test(k)) {
      var a = parts(th), b = parts(cn);
      if (a.length < 3) continue;                 // needs a question, a correct answer and at least one wrong answer
      if (b.length !== a.length) b = a;           // Chinese missing or not matching: show the Thai text
      qs.push({ k: k, s: +v[i][1] || 0, th: a, cn: b });
    }
  }
  if (post && !qs.length) return testSame_(ss);
  return { sec: sec, qs: qs };
}
function testSame_(ss) { var b = testBank_(ss, 'pre'); b.same = true; return b; }

function testTxt_() {
  var cfg = getConfig(), out = {};
  ['th', 'cn'].forEach(function (l) {
    out[l] = {};
    Object.keys(TEST_TXT[l]).forEach(function (k) { out[l][k] = TEST_TXT[l][k]; });
    TEST_REUSE.forEach(function (k) { out[l][k] = cfg[l][k]; });
  });
  return out;
}

// The page gets the options already shuffled and without any mark on the correct one; scoring happens in submitTest.
function testConfig_(mode) {
  var bank = testBank_(null, mode);
  var qs = bank.qs.map(function (q) {
    var n = q.th.length - 1, perm = [];
    for (var i = 0; i < n; i++) perm.push(i + 1);
    for (var j = n - 1; j > 0; j--) { var r = Math.floor(Math.random() * (j + 1)), x = perm[j]; perm[j] = perm[r]; perm[r] = x; }
    function side(a) { return { q: a[0], o: perm.map(function (p) { return a[p]; }) }; }
    return { k: q.k, s: q.s, th: side(q.th), cn: side(q.cn) };
  });
  return { mode: mode, txt: testTxt_(), sec: bank.sec, qs: qs, max: TEST_MAX[mode === 'post' ? 'post' : 'pre'] };
}

function testEmp_(v) { return String(v == null ? '' : v).replace(/^'/, '').replace(/\s/g, '').toUpperCase(); }

function submitTest(r) {
  var type = r.type === 'post' ? 'post' : 'pre';
  var lang = r.lang === 'cn' ? 'cn' : 'th';
  var emp = testEmp_(r.emp).slice(0, 30);
  if (!emp) throw new Error('Employee ID required');
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = ss_(), qs = testBank_(ss, type).qs, ans = r.ans || {};
    var score = 0, detail = '', wrong = [];
    qs.forEach(function (q, i) {
      var a = q[lang], ok = String(ans[q.k] == null ? '' : ans[q.k]).trim() === a[1];
      if (ok) score++; else wrong.push({ n: i + 1, q: a[0], a: a[1] });
      detail += ok ? '1' : '0';
    });
    var sh = testSheet_(ss), pre = null, used = 0;
    if (sh.getLastRow() > 1) {
      var v = sh.getRange(2, 1, sh.getLastRow() - 1, TEST_HEAD.length).getValues();
      for (var i = 0; i < v.length; i++) {
        if (testEmp_(v[i][3]) !== emp) continue;
        if (v[i][1] === type) used++;
        if (v[i][1] === 'pre') pre = { score: +v[i][8], total: +v[i][9] };   // latest pre-test of this employee
      }
    }
    var max = TEST_MAX[type];
    if (max && used >= max) return { limit: true, used: used, max: max };
    var row = sh.getLastRow() + 1;
    sh.getRange(row, 4).setNumberFormat('@'); sh.getRange(row, 11).setNumberFormat('@');
    sh.getRange(row, 1, 1, TEST_HEAD.length).setValues([[new Date(), type, lang, emp, String(r.name || '').trim().slice(0, 80),
      +r.dept || '', String(r.deptOther || '').trim().slice(0, 80), String(r.team || '').trim().slice(0, 80),
      score, qs.length, detail, +r.sec || 0]]);
    return { type: type, score: score, total: qs.length, detail: detail, wrong: type === 'post' ? wrong : [],
      pre: type === 'post' ? pre : null, used: used + 1, max: max };
  } finally { lock.releaseLock(); }
}

// How many times this employee ID has already taken the pre-test or the post-test.
function testUsed(emp, type) {
  emp = testEmp_(emp); type = type === 'post' ? 'post' : 'pre';
  var sh = testSheet_(), used = 0;
  if (emp && sh.getLastRow() > 1) {
    sh.getRange(2, 2, sh.getLastRow() - 1, 3).getValues().forEach(function (r) { if (r[0] === type && testEmp_(r[2]) === emp) used++; });
  }
  return { emp: emp, used: used, max: TEST_MAX[type] };
}

// Results page: all test rows + question texts in one call.
function getTestDash() { return testDash_(); }
function testDash_() {
  var ss = ss_(), bank = testBank_(ss, 'pre'), pb = testBank_(ss, 'post');
  function texts(b) { return b.qs.map(function (q) { return { s: q.s, th: q.th[0], cn: q.cn[0] }; }); }
  var v = testSheet_(ss).getDataRange().getValues();
  v.shift();
  v.forEach(function (row) {
    if (row[0] instanceof Date) row[0] = Utilities.formatDate(row[0], 'Asia/Bangkok', 'yyyy-MM-dd HH:mm');
    row[3] = testEmp_(row[3]); row[10] = String(row[10]).replace(/^'/, '');
  });
  return {
    rows: v, txt: testTxt_(), sheet: ss.getUrl(), sec: bank.sec,
    qs: texts(bank), secPost: pb.sec, qsPost: texts(pb), split: !pb.same   // split: the post-test has its own questions
  };
}
