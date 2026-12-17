// CPS Survey 2026 – pre-test / post-test (แบบทดสอบก่อนเรียน / หลังเรียน · 课前 / 课后测试)
// Pre-test: <web app URL>?page=pre     Post-test: <web app URL>?page=post     Results: <web app URL>?page=test
// Admin: edit the questions in the "TestQuestions" sheet (pre-test) and the "TestQuestionsPost" sheet (post-test);
// answers are stored in the "Tests" sheet. Pre and post are matched by employee ID.
// The pre-test has 15 questions (1 point each) and the post-test has its own 30 (0.5 point each): both are out of 15.
// The post-test is passed at 80% (12 points); the pre-test has no pass mark, it shows the understanding score in %.
// Each employee ID can take each test TEST_MAX times (a web app cannot see the visitor's IP address, so the limit is per employee ID); the results table shows each person's best attempt.
//
// Code.gs needs one line, as the first line inside doGet(e):
//   var tp = e && e.parameter && e.parameter.page; if (tp === 'pre' || tp === 'post' || tp === 'test') return testPage_(e, tp);

var TEST_MAX = { pre: 3, post: 3 };   // attempts per employee ID (0 = no limit)
var TEST_POINTS = { pre: 1, post: 0.5 };   // points per question
var TEST_PASS = { pre: 0, post: 0.8 };     // pass mark as a share of the full score (0 = no pass mark)
var TEST_HEAD = ['Timestamp', 'Type', 'Lang', 'EmpID', 'Name', 'Dept', 'DeptOther', 'Team', 'Score', 'Total', 'Detail', 'DurationSec', 'Level'];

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

// Post-test questions (its own set), same format as TEST_SEC / TEST_Q. They fill the "TestQuestionsPost" sheet the first time.
// If that sheet has no questions, the post-test uses the pre-test questions.
var TEST_SEC_POST = [
  ['ความรู้จากการฝึกอบรม', '培训知识'],
  ['ทักษะในการปฏิบัติงาน', '操作技能'],
  ['ทัศนคติที่มีต่อการปฏิบัติงาน', '工作态度'],
  ['การแก้ปัญหาในการทำงาน', '工作中的问题解决'],
  ['ความตระหนักในด้านความปลอดภัย', '安全意识']
];
var TEST_Q_POST = [
  [1, 'CPS ย่อมาจากอะไร | Changan Production System | Changan Process Standard | Central Production Schedule | Changan Performance Score',
      'CPS 的全称是什么 | Changan Production System | Changan Process Standard | Central Production Schedule | Changan Performance Score'],
  [1, 'PJO คืออะไร | การสังเกตการปฏิบัติงานจริงเทียบกับมาตรฐาน | การประชุมสรุปยอดผลิต | การตรวจนับสต็อก | การประเมินเงินเดือนประจำปี',
      'PJO 是什么 | 对照标准观察实际作业 | 产量总结会议 | 库存盘点 | 年度薪资评估'],
  [1, 'Takt Time คำนวณอย่างไร | เวลาผลิตสุทธิ ÷ จำนวนที่ลูกค้าต้องการ | จำนวนที่ผลิตได้ ÷ จำนวนคน | เวลาทำงานรวม × จำนวนสถานี | จำนวนของเสีย ÷ ยอดผลิต',
      'Takt Time（节拍时间）如何计算 | 净生产时间 ÷ 客户需求数量 | 产出数量 ÷ 人数 | 总工作时间 × 工位数 | 不良数 ÷ 产量'],
  [1, 'Cycle Time หมายถึงอะไร | เวลาที่สถานีใช้ทำงานหนึ่งรอบ | เวลาที่ลูกค้ารอรับรถ | เวลาพักของพนักงาน | เวลาเปลี่ยนกะ',
      'Cycle Time（周期时间）是指什么 | 工位完成一个作业循环所用的时间 | 客户等待提车的时间 | 员工休息时间 | 换班时间'],
  [1, 'ข้อใดเป็นงานไม่เพิ่มคุณค่าแต่ยังจำเป็น (NNVA) | สแกนรหัสเพื่อสอบย้อนกลับตามข้อกำหนด | ค้นหากล่องที่วางผิดที่ | ถอดชิ้นส่วนที่ใส่ผิดรุ่น | ยืนรอของ',
      '以下哪项是不增值但必要的作业 (NNVA) | 按规定扫码以便追溯 | 寻找放错位置的料盒 | 拆下装错型号的零件 | 站着等料'],
  [1, 'หลักการ Lean ข้อแรกคืออะไร | Value ระบุคุณค่าที่ลูกค้าต้องการ | Pull | Flow | Perfection',
      '精益 (Lean) 的第一条原则是什么 | Value 确定客户需要的价值 | Pull | Flow | Perfection'],
  [2, 'ก่อนเริ่มงานที่สถานี ควรทำสิ่งใดกับ OIS | ตรวจว่าเป็น Version ปัจจุบันและตรงกับรุ่นที่ผลิต | ไม่ต้องดู ถ้าทำเป็นแล้ว | ดูเฉพาะวันที่มีผู้ตรวจ | เก็บใส่ตู้เพื่อไม่ให้เปื้อน',
      '在工位开始作业前，应如何对待 OIS | 确认是最新版本并与生产车型一致 | 不用看，已经会做了 | 只在有人检查的那天看 | 收进柜子里以免弄脏'],
  [2, 'การทำ PJO ที่ถูกต้องคือข้อใด | ยืนสังเกตการทำงานจริงเทียบกับ OIS ทีละขั้นตอน | ถามพนักงานว่าทำตามมาตรฐานหรือไม่ แล้วลงชื่อ | ทำแทนพนักงานหนึ่งรอบ | กรอกแบบฟอร์มที่โต๊ะทำงาน',
      '正确的 PJO 做法是哪一项 | 站在现场对照 OIS 逐步观察实际作业 | 问员工是否按标准做，然后签字 | 替员工做一个循环 | 在办公桌上填写表格'],
  [2, 'ใช้เครื่องมือเสร็จแล้ว ควรทำอย่างไร | วางคืนตำแหน่งที่กำหนดทันที | วางบนโต๊ะใกล้มือ | ใส่กระเป๋าเสื้อ | ฝากเพื่อนไว้',
      '工具用完后应怎么做 | 立即放回规定位置 | 放在手边的桌上 | 放进衣服口袋 | 交给同事保管'],
  [2, 'เวลาผลิตสุทธิ 50 นาที ต้องการ 20 คัน Takt Time เท่ากับเท่าไร | 150 วินาที | 120 วินาที | 180 วินาที | 250 วินาที',
      '净生产时间 50 分钟，需求 20 台，Takt Time 是多少 | 150 秒 | 120 秒 | 180 秒 | 250 秒'],
  [2, 'สอนงานพนักงานใหม่ วิธีใดเหมาะที่สุด | อธิบาย ทำให้ดู ให้ลองทำ และติดตามผลจนทำได้ตามมาตรฐาน | ให้อ่าน OIS เองแล้วเริ่มทำ | ให้ยืนดูหนึ่งวันแล้วทำเอง | ให้ทำไปก่อน ผิดแล้วค่อยแก้',
      '培训新员工，哪种方法最合适 | 讲解、示范、让其试做，并跟踪到能按标准作业为止 | 让他自己读 OIS 后开始做 | 让他站着看一天后自己做 | 先让他做，错了再改'],
  [2, 'ถาดงานมีสกรูหลายชนิดตกค้างปนกัน ควรทำอย่างไร | แยกออก ไม่นำมาใช้จนกว่าจะยืนยันชนิด และทำความสะอาดถาด | ใช้ตัวที่ขนาดใกล้เคียง | กวาดลงพื้น | ปล่อยไว้ให้กะถัดไป',
      '作业托盘里残留混杂了多种螺钉，应怎么做 | 分拣出来，确认型号前不使用，并清理托盘 | 用尺寸相近的 | 扫到地上 | 留给下一班'],
  [3, 'พบวิธีลัดที่เร็วกว่ามาตรฐาน ควรทำอย่างไร | ทำตามมาตรฐานต่อไป และเสนอวิธีใหม่ให้ทดลองและปรับมาตรฐาน | ใช้วิธีลัดทันที | ใช้เฉพาะตอนไม่มีคนเห็น | บอกเพื่อนให้ทำตาม',
      '发现比标准更快的捷径时应怎么做 | 继续按标准作业，并提出新方法进行试验和修订标准 | 立即使用捷径 | 只在没人看见时使用 | 告诉同事也这样做'],
  [3, 'เมื่อทำงานผิดพลาด ท่านควรทำอย่างไร | แจ้งทันทีเพื่อหยุดความเสียหายและหาสาเหตุ | เงียบไว้ถ้าไม่มีใครเห็น | โทษเครื่องจักร | รอให้ผู้ตรวจพบเอง',
      '工作出错时您应该怎么做 | 立即报告，以阻止损失扩大并查找原因 | 没人看见就不说 | 怪设备 | 等检查人员自己发现'],
  [3, 'คำว่า “ทำแบบนี้มานานแล้ว ไม่เคยมีปัญหา” ควรถูกมองอย่างไร | ยังต้องตรวจเทียบกับมาตรฐาน เพราะความเคยชินไม่ใช่หลักฐาน | เป็นเหตุผลที่เพียงพอ | แสดงว่ามาตรฐานผิด | ไม่ต้องสนใจ',
      '应如何看待“一直这样做，从没出过问题”这句话 | 仍需对照标准检查，因为习惯不是证据 | 是充分的理由 | 说明标准错了 | 不用理会'],
  [3, 'เป้าหมายของทีมกับเป้าหมายส่วนตัวไม่ตรงกัน ควรทำอย่างไร | พูดคุยกับทีมและทำงานเพื่อเป้าหมายร่วม | ยึดเป้าหมายส่วนตัว | ทำเท่าที่ถูกสั่ง | ไม่ทำทั้งสองอย่าง',
      '团队目标与个人目标不一致时应怎么做 | 与团队沟通，为共同目标而努力 | 坚持个人目标 | 只做被要求的 | 两样都不做'],
  [3, 'เมื่อได้รับคำแนะนำให้แก้ไขวิธีทำงาน ท่านควรทำอย่างไร | รับฟัง สอบถามให้เข้าใจ และนำไปปรับ | โต้แย้งทันที | รับไว้แต่ไม่ทำ | รู้สึกว่าถูกตำหนิ',
      '收到改进作业方法的建议时，您应该怎么做 | 倾听、问清楚并加以改进 | 立即反驳 | 口头接受但不做 | 觉得自己被批评'],
  [3, 'ใครเป็นผู้รับผิดชอบคุณภาพของงานที่สถานี | ผู้ปฏิบัติงานที่สถานีนั้นเอง | ฝ่ายตรวจสอบคุณภาพ | สถานีถัดไป | ลูกค้า',
      '谁对工位的作业质量负责 | 该工位的作业者本人 | 质量检验部门 | 下一工位 | 客户'],
  [4, 'มาตรการแก้ไขข้อใดอ่อนที่สุด | เน้นย้ำให้พนักงานระมัดระวังมากขึ้น | ติดตั้งอุปกรณ์ป้องกันความผิดพลาด | แยกช่องวางตามรุ่น | ปรับลำดับงานใน OIS',
      '以下哪项纠正措施最弱 | 强调让员工更加小心 | 安装防错装置 | 按型号分格摆放 | 调整 OIS 中的作业顺序'],
  [4, 'ปัญหาเดิมเกิดซ้ำหลายวันติดกัน แสดงว่าอะไร | มาตรการที่ใช้ยังแก้ไม่ถึงสาเหตุ | พนักงานโชคไม่ดี | ปัญหาแก้ไม่ได้ | ควรเลิกบันทึก',
      '同一问题连续多天重复发生，说明什么 | 所采取的措施还没有解决到根本原因 | 员工运气不好 | 问题无法解决 | 应该停止记录'],
  [4, 'ก่อนวิเคราะห์ปัญหา ควรทำสิ่งใด | ไปดูของจริง ที่หน้างานจริง และเก็บข้อมูลจริง | ประชุมในห้อง | เดาสาเหตุจากประสบการณ์ | ถามคนที่ไม่ได้อยู่ในเหตุการณ์',
      '分析问题之前应该做什么 | 到现场看现物，收集真实数据 | 在会议室开会 | 凭经验猜测原因 | 询问不在现场的人'],
  [4, 'ลืมขันโบลต์ 1 ตัว พบที่สถานีตรวจสอบ ควรทำอะไรเป็นอันดับแรก | ตรวจรถคันที่ผ่านไปแล้วในช่วงเดียวกัน เพื่อกันของผิดปกติหลุด | เขียนรายงาน | ประชุมหาสาเหตุ | ปรับ OIS',
      '漏拧 1 颗螺栓，在检查工位被发现，首先应该做什么 | 检查同一时段已流出的车辆，防止不良品流出 | 写报告 | 开会找原因 | 修改 OIS'],
  [4, 'การระบุปัญหาที่ดีคือข้อใด | ระบุว่าเกิดอะไร ที่ไหน เมื่อไร เท่าไร | “งานไม่ดี” | “พนักงานประมาท” | “เครื่องเสียบ่อย”',
      '好的问题描述是哪一项 | 说明发生了什么、在哪里、什么时候、多少 | “活干得不好” | “员工粗心” | “设备经常坏”'],
  [4, 'ในวงจร PDCA ขั้น Act คืออะไร | ถ้าได้ผลให้ปรับเป็นมาตรฐาน ถ้าไม่ได้ผลให้ทบทวนแล้วทดลองใหม่ | วางแผน | ทดลองทำ | ตรวจผล',
      'PDCA 循环中的 Act 阶段是什么 | 有效则固化为标准，无效则重新评审后再试 | 制定计划 | 试行 | 检查结果'],
  [5, 'เส้นทางเดินและทางข้ามสีลอกจนมองไม่ชัด ควรทำอย่างไร | แจ้งเพื่อซ่อมแซม เพราะเป็นมาตรฐานความปลอดภัยของพื้นที่ | ไม่เป็นไร ทุกคนรู้ทางอยู่แล้ว | เดินนอกเส้นก็ได้ | รอ Audit ครั้งหน้า',
      '人行通道和人行横道的标线脱落看不清时应怎么做 | 报告并修复，因为这是区域的安全标准 | 没关系，大家都认识路 | 走在线外也可以 | 等下次审核'],
  [5, 'มีของวางขวางทางหนีไฟหรือหน้าถังดับเพลิง ควรทำอย่างไร | ย้ายออกทันทีและแจ้งผู้รับผิดชอบพื้นที่ | วางได้ถ้าชั่วคราว | ติดป้ายบอกไว้ | ไม่ต้องทำอะไร',
      '有物品堵住消防通道或灭火器前方时应怎么做 | 立即移开并通知区域负责人 | 临时放一下可以 | 贴个标识说明 | 什么都不用做'],
  [5, 'อุปกรณ์ป้องกันของเครื่องจักร (การ์ด เซนเซอร์) ทำให้ทำงานช้า ควรทำอย่างไร | ห้ามถอดหรือปิด และแจ้งเพื่อหาวิธีปรับปรุงที่ปลอดภัย | ถอดออกชั่วคราว | ปิดเซนเซอร์ไว้ | ใช้เทปยึดให้ค้าง',
      '设备的防护装置（防护罩、传感器）使作业变慢时应怎么做 | 禁止拆除或关闭，并报告以寻找安全的改善方法 | 暂时拆掉 | 把传感器关掉 | 用胶带把它固定住'],
  [5, 'รถลากชิ้นส่วนกำลังวิ่งมาในทางร่วม ผู้เดินเท้าควรทำอย่างไร | หยุด มอง และข้ามในทางข้ามที่กำหนดเมื่อปลอดภัย | รีบวิ่งตัดหน้า | เดินต่อเพราะรถต้องหยุดให้ | เดินดูโทรศัพท์ต่อไป',
      '物料牵引车正驶入人车共用通道，行人应怎么做 | 停下、观察，确认安全后从规定的人行横道通过 | 赶紧跑着抢在车前通过 | 继续走，因为车必须让人 | 继续边走边看手机'],
  [5, 'เมื่อเกิดเหตุฉุกเฉินและมีสัญญาณเตือน ควรทำอย่างไร | หยุดงานอย่างปลอดภัย และไปยังจุดรวมพลตามเส้นทางที่กำหนด | ทำงานต่อจนจบรอบ | กลับไปเอาของส่วนตัว | รอให้หัวหน้ามาบอก',
      '发生紧急情况并响起警报时应怎么做 | 安全地停止作业，按规定路线前往集合点 | 继续做完这一循环 | 回去拿私人物品 | 等班长来通知'],
  [5, 'เมื่อเป้าหมายการผลิตขัดกับความปลอดภัย สิ่งใดมาก่อน | ความปลอดภัย | ยอดผลิต | ต้นทุน | ความเร็ว',
      '当生产目标与安全冲突时，哪一项优先 | 安全 | 产量 | 成本 | 速度']
];

var TEST_TXT = {
  th: {
    preTitle: 'แบบทดสอบก่อนเรียน CPS', postTitle: 'แบบทดสอบหลังเรียน CPS',
    preIntro: 'ทำก่อนเริ่มอบรม เพื่อวัดความรู้พื้นฐาน · {n} ข้อ', postIntro: 'ทำหลังจบการอบรม เพื่อวัดความรู้ที่เพิ่มขึ้น · {n} ข้อ',
    info: 'ข้อมูลผู้ทำแบบทดสอบ', pos: 'ตำแหน่งงาน', emp: 'รหัสพนักงาน', empPh: 'เช่น 12345', name: 'ชื่อ-นามสกุล', sec: 'หมวด',
    pre: 'ก่อนเรียน', post: 'หลังเรียน', score: 'คะแนนของคุณ',
    preDone: 'บันทึกคะแนนก่อนเรียนแล้ว',
    pass: 'ผ่าน', fail: 'ไม่ผ่าน', passAt: 'เกณฑ์ผ่าน {n} คะแนนขึ้นไป', und: 'เกณฑ์คะแนนความเข้าใจ',
    attempt: 'ตอบครั้งที่', sumPts: 'รวมคะแนน', preScore: 'คะแนนแบบทดสอบก่อนเรียน', postScore: 'คะแนนแบบทดสอบหลังเรียน', ptsN: '{n} คะแนน',
    close: 'ปิด', retry: 'ทำแบบทดสอบอีกครั้ง', tries: 'ทำแล้ว {n}/{m} ครั้ง',
    limit: 'รหัสพนักงานนี้ทำแบบทดสอบครบ {m} ครั้งแล้ว ไม่สามารถทำซ้ำได้',
    bye: 'บันทึกคะแนนเรียบร้อยแล้ว', byeSub: 'ปิดหน้านี้ได้เลย ขอบคุณที่ทำแบบทดสอบ 🙏',
    gain: 'พัฒนาขึ้น {n} คะแนน 🎉', same: 'คะแนนเท่ากับก่อนเรียน', drop: 'คะแนนลดลง {n} คะแนน',
    noPre: 'ไม่พบคะแนนก่อนเรียนของรหัสพนักงานนี้',
    who: 'ยืนยันตัวตนผู้ทำแบบทดสอบ', findPh: 'พิมพ์รหัสพนักงาน หรือ ชื่อ', find: 'ค้นหา', finding: 'กำลังค้นหา…',
    findHint: 'พิมพ์บางส่วนของรหัสพนักงาน หรือชื่อ ก็ได้ (เช่น 00233 หรือ Yure) ถ้ามีหลายคนจะขึ้นรายชื่อให้เลือก',
    pickOne: 'พบหลายรายชื่อ กรุณาเลือกชื่อของคุณ', notFound: 'ไม่พบข้อมูลแบบทดสอบก่อนเรียนของ "{q}"',
    needPre: 'ต้องทำแบบทดสอบก่อนเรียนก่อน จึงจะทำแบบทดสอบหลังเรียนได้ (ข้อมูลผู้ทำแบบทดสอบต้องเชื่อมกัน)',
    goPre: 'ไปทำแบบทดสอบก่อนเรียน', notMe: 'ไม่ใช่ฉัน', start: 'เริ่มทำแบบทดสอบ', yourPre: 'คะแนนแบบทดสอบก่อนเรียนของคุณ',
    lvl: ['ต่ำ', 'กลาง', 'เก่งมาก'], lvlL: 'ระดับ',
    cheer: 'สู้ๆ ในการทำแบบทดสอบหลังเรียน! ต้องได้คะแนน {n} คะแนนขึ้นไป (จาก {t} คะแนน) จึงจะผ่าน 💪',
    dashTitle: 'ผลแบบทดสอบก่อน–หลังเรียน', people: 'คน', avg: 'คะแนนเฉลี่ย', both: 'ทำครบทั้งสองครั้ง',
    change: 'เปลี่ยนแปลง', bySec: 'ตอบถูกรายหมวด', byDept: 'สรุปตาม Workshop', byQ: 'ตอบถูกรายข้อ', list: 'ผลรายบุคคล',
    search: 'ค้นหารหัสพนักงาน / ชื่อ', none: 'ยังไม่มีข้อมูล', allDept: 'ทุก Workshop', q: 'คำถาม', date: 'วันที่',
    refresh: 'รีเฟรช', excel: 'ดาวน์โหลด Excel', admin: 'จัดการ (Google Sheet)', pts: 'คะแนน',
    cmpCol: 'เปรียบเทียบคะแนน ก่อน–หลังเรียน', up: 'ดีขึ้น', down: 'แย่ลง', even: 'เท่าเดิม'
  },
  cn: {
    preTitle: 'CPS 课前测试', postTitle: 'CPS 课后测试',
    preIntro: '培训开始前填写，了解基础知识 · 共 {n} 题', postIntro: '培训结束后填写，了解学习效果 · 共 {n} 题',
    info: '答题人信息', pos: '职位', emp: '工号', empPh: '例如：12345', name: '姓名', sec: '第',
    pre: '课前', post: '课后', score: '您的得分',
    preDone: '课前成绩已记录',
    pass: '通过', fail: '未通过', passAt: '及格线 {n} 分及以上', und: '理解度得分',
    attempt: '第几次作答', sumPts: '总分', preScore: '课前测试得分', postScore: '课后测试得分', ptsN: '{n} 分',
    close: '关闭', retry: '再测一次', tries: '已答 {n}/{m} 次',
    limit: '该工号已完成 {m} 次测试，不能再次作答',
    bye: '成绩已记录', byeSub: '可以关闭此页面，感谢您的参与 🙏',
    gain: '提高了 {n} 分 🎉', same: '与课前成绩相同', drop: '下降了 {n} 分',
    noPre: '未找到该工号的课前成绩',
    who: '确认答题人身份', findPh: '输入工号或姓名', find: '查找', finding: '查找中…',
    findHint: '输入工号或姓名的任意部分即可（例如 00233 或 Yure），有多人时请从列表中选择',
    pickOne: '找到多个姓名，请选择您的姓名', notFound: '未找到 "{q}" 的课前测试记录',
    needPre: '必须先完成课前测试，才能参加课后测试（答题人信息需要对应）',
    goPre: '去做课前测试', notMe: '不是我', start: '开始答题', yourPre: '您的课前测试得分',
    lvl: ['低', '中', '优秀'], lvlL: '水平',
    cheer: '课后测试加油！需要获得 {n} 分及以上（满分 {t} 分）才算通过 💪',
    dashTitle: '课前–课后测试结果', people: '人', avg: '平均分', both: '两次都完成',
    change: '变化', bySec: '各部分正确率', byDept: '按车间汇总', byQ: '各题正确率', list: '个人成绩',
    search: '搜索工号 / 姓名', none: '暂无数据', allDept: '全部车间', q: '题目', date: '日期',
    refresh: '刷新', excel: '下载 Excel', admin: '管理 (Google Sheet)', pts: '分',
    cmpCol: '课前–课后成绩对比', up: '提高', down: '下降', even: '持平'
  }
};
// Workshop list of the tests, in the order shown. A number = that workshop of the survey (name from its "Questions" sheet:
// 1 BS, 2 PS, 3 GA, 4 PT, 5 VI, 6 IQ, 7 CCM, 8 Office, 9 other); [code, ภาษาไทย, 中文] = a workshop only the tests have.
// The code is what the "Tests" sheet stores, so never change or reuse a code; add new ones with the next free number.
var TEST_DEPT = [1, 2, 3, 4, 5, 6, 7,
  [10, 'Quality', 'Quality 质量'], [11, 'Safety', 'Safety 安全'], [12, 'HR', 'HR 人力资源'], [13, 'Admin', 'Admin 行政'], [14, 'IT', 'IT'],
  [15, 'MBO', 'MBO'], [16, 'MFG Eng.', 'MFG Eng. 制造工程'], [17, 'PTD', 'PTD'], [18, 'PE', 'PE'],
  8, 9];

// Job levels of the tests, in the order shown. The "Tests" sheet stores the position in this list (1 = TM, 2 = TL, ...),
// so only add new levels at the end.
var TEST_LEVEL = ['TM', 'TL', 'SL', 'GL', 'MultiSkill', 'SPV', 'ENG', 'Sr.ENG', 'MRG', 'DGM', 'GM'];

// wording reused from the "Questions" sheet of the survey
var TEST_REUSE = ['dept', 'pick', 'deptPh', 'team', 'teamPh', 'opt', 'need', 'send', 'sending', 'err',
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
  } else if (sh.getLastColumn() < TEST_HEAD.length) testHead_(sh, TEST_HEAD);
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
    out[l].posO = TEST_LEVEL;
    out[l].depts = TEST_DEPT.map(function (d) {
      return typeof d === 'number' ? { c: d, n: cfg[l].deptO[d - 1] } : { c: d[0], n: d[l === 'cn' ? 2 : 1] };
    });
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
  var type = mode === 'post' ? 'post' : 'pre';
  return { mode: mode, txt: testTxt_(), sec: bank.sec, qs: qs, max: TEST_MAX[type],
    total: qs.length * TEST_POINTS[type], passAt: TEST_PASS[type] * qs.length * TEST_POINTS[type] };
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
    var score = 0, detail = '', pts = TEST_POINTS[type], passAt = TEST_PASS[type] * qs.length * pts;
    qs.forEach(function (q, i) {
      var a = q[lang], ok = String(ans[q.k] == null ? '' : ans[q.k]).trim() === a[1];
      if (ok) score += pts;
      detail += ok ? '1' : '0';
    });
    var sh = testSheet_(ss), pre = null, preRow = null, used = 0;
    if (sh.getLastRow() > 1) {
      var v = sh.getRange(2, 1, sh.getLastRow() - 1, TEST_HEAD.length).getValues();
      for (var i = 0; i < v.length; i++) {
        if (testEmp_(v[i][3]) !== emp) continue;
        if (v[i][1] === type) used++;
        if (v[i][1] === 'pre') { preRow = v[i]; pre = { score: +v[i][8], total: +v[i][9] }; }   // latest pre-test of this employee
      }
    }
    if (type === 'post') {   // the post-test belongs to a person who took the pre-test: their details come from it
      if (!preRow) return { noPre: true };
      r = { name: preRow[4], dept: preRow[5], deptOther: preRow[6], team: preRow[7], pos: preRow[12], sec: r.sec };
    }
    var max = TEST_MAX[type];
    if (max && used >= max) return { limit: true, used: used, max: max };
    var row = sh.getLastRow() + 1;
    sh.getRange(row, 4).setNumberFormat('@'); sh.getRange(row, 11).setNumberFormat('@');
    sh.getRange(row, 1, 1, TEST_HEAD.length).setValues([[new Date(), type, lang, emp, String(r.name || '').trim().slice(0, 80),
      +r.dept || '', String(r.deptOther || '').trim().slice(0, 80), String(r.team || '').trim().slice(0, 80),
      score, qs.length * pts, detail, +r.sec || 0, +r.pos || '']]);
    // no answer key goes back to the page: it only shows which question numbers were right or wrong
    return { type: type, score: score, total: qs.length * pts, detail: detail, passAt: passAt,
      pre: type === 'post' ? pre : null, used: used + 1, max: max };
  } finally { lock.releaseLock(); }
}

// Post-test sign-in: find people who took the pre-test by any part of their employee ID or of their name
// (one character is enough; an exact employee ID comes first, then the newest).
// Each match carries the details of their latest pre-test, that score, and how many post-tests they have used.
function testFind(q) {
  var raw = String(q == null ? '' : q).trim(), id = testEmp_(raw), nm = raw.replace(/\s/g, '').toLowerCase();
  var out = { q: raw, list: [], max: TEST_MAX.post, total: 0, passAt: 0 };
  if (!nm) return out;
  var sh = testSheet_(), people = {}, order = [];
  if (sh.getLastRow() > 1) {
    sh.getRange(2, 1, sh.getLastRow() - 1, TEST_HEAD.length).getValues().forEach(function (v) {
      var e = testEmp_(v[3]);
      if (!e) return;
      var p = people[e];
      if (!p) { p = people[e] = { emp: e, post: 0, pre: false }; order.push(e); }
      if (v[1] === 'post') p.post++;
      else if (v[1] === 'pre') {
        p.pre = true; p.name = String(v[4]); p.dept = +v[5] || ''; p.deptOther = String(v[6]); p.team = String(v[7]);
        p.score = +v[8]; p.total = +v[9]; p.pos = +v[12] || 0;
      }
    });
  }
  if (people[id] && people[id].pre) out.list.push(people[id]);
  for (var i = order.length - 1; i >= 0 && out.list.length < 20; i--) {   // newest first
    var p = people[order[i]];
    if (!p.pre || p.emp === id) continue;
    if (p.emp.indexOf(id) >= 0 || p.name.replace(/\s/g, '').toLowerCase().indexOf(nm) >= 0) out.list.push(p);
  }
  var n = testBank_(null, 'post').qs.length;
  out.total = n * TEST_POINTS.post; out.passAt = TEST_PASS.post * n * TEST_POINTS.post;
  return out;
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
    qs: texts(bank), secPost: pb.sec, qsPost: texts(pb), split: !pb.same,   // split: the post-test has its own questions
    points: TEST_POINTS, passShare: TEST_PASS
  };
}
