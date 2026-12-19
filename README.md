# CPS Observation

Shared assets for CPS web apps (Changan Rayong Plant).

- `icons/cps_helmet_icon_192.png` – CPS helmet app icon (192 px)
- `icons/cps_helmet_icon_512.png` – CPS helmet app icon (512 px)

## CPS Survey 2026

- Survey: https://changan-cps.github.io/CPS-Observation/
- Dashboard: https://changan-cps.github.io/CPS-Observation/?page=dash

`index.html` embeds the Apps Script web app; responses are stored in the Google Sheet.

## Home page: annual survey and training courses

https://changan-cps.github.io/CPS-Observation/ now opens a home page (`?page=home`):

- **แบบสำรวจประจำปี** → list of years → the survey (`?page=survey`) and its dashboard (`?page=dash`) of that year.
  Years are kept in the `Surveys` sheet (or edited from the home page with the admin password); a link is a page name or a full URL.
- **แบบทดสอบการอบรม** → list of courses → one course (`?page=course&course=<id>`): its training sessions (date, time, place, trainer),
  pre-test / post-test links and QR codes per session, results (`?page=cdash&course=<id>`) and the editor (`?page=cedit&course=<id>`).
  The original CPS pre/post-test is listed there too with its own pages.

Course editor (admin password, Script Property `ADMIN_PASS`): course name (ไทย / 中文), pre-test and/or post-test, post-test with
the same or its own questions, pass mark %, attempts per person, option shuffling, sessions, and questions like Google Forms:
single choice with answer key, multiple choice (checkbox), short text, rating 1–5 and section headers; questions can be pasted
as text (`question | correct | wrong | …`, `# section`, `|| 中文 …`). Only choice questions with a marked answer are scored.

Taking a test (`?page=ct&course=<id>&set=pre|post[&s=<session>]`): pick the session (unless the link has it), fill in the details,
answer. A course with a pre-test only lets people who took it do the post-test (found by any part of ID or name). No answer key
is shown or sent to the page. Results: per person best round, before/after comparison, filters by session and workshop,
Excel with the score table and every answer.

Sheets: `Surveys`, `Courses`, `CourseForms` (questions as JSON per course and set), `Sessions`, `CourseAnswers`.

Install: add `Training` (script) and HTML files `TrainCommon`, `Home`, `CourseTest`, `CourseDash`, `CourseEdit` from `apps-script/`,
and make the first line of `doGet(e)` in `Code.gs`:
`var tp = e && e.parameter && e.parameter.page; var rp = routePage_(e, tp || 'home'); if (rp) return rp;`

## Pre-test / Post-test (แบบทดสอบก่อนเรียน / หลังเรียน)

- Pre-test: https://changan-cps.github.io/CPS-Observation/?page=pre
- Post-test: https://changan-cps.github.io/CPS-Observation/?page=post
- Results: https://changan-cps.github.io/CPS-Observation/?page=test

Source is in `apps-script/` (the survey's own `Code.gs`, `Survey.html` and `Dashboard.html` live only in the Apps Script project).
To install in the Apps Script project of CPS Survey:

1. Add a script file `Tests` and paste `apps-script/Tests.gs`.
2. Add HTML files `Test` and `TestDash` and paste `apps-script/Test.html` and `apps-script/TestDash.html`.
3. In `Code.gs`, the first line inside `doGet(e)` is the routing line shown above (it also opens `?page=pre`, `post`, `test`).
4. Deploy → Manage deployments → edit the existing deployment → New version (the web app URL stays the same).

The questions (15 pre-test, 30 post-test) are created in the `TestQuestions` and `TestQuestionsPost` sheets on first use and can be edited there
(`question | correct answer | wrong | wrong | wrong`). The post-test uses its own set from a `TestQuestionsPost` sheet
(same layout); while that sheet has no questions it uses the pre-test set. Answers go to the `Tests` sheet; pre and post are matched by employee ID.

Post-test sign-in: only people who took the pre-test can take the post-test. The page finds them by any part of their employee ID or
name, from one character (`testFind`; several matches give a list to pick from), shows their details and pre-test score (level: 0–50% low, 51–80% medium, 81–100% very good) and
the pass mark, then "Start" opens the questions. The details saved with the post-test always come from the pre-test.
A device that took a test remembers that employee ID in the browser (a web app cannot see IP addresses) and brings the person up directly.
Each test can be taken 3 times per employee ID; the results table shows each person's best round (the later one on a tie).
The last column of the table compares post-test with pre-test per person: better (green), worse (red), same (yellow).

Links from the existing pages (edits made directly in the Apps Script project):

- `Survey.html`, home screen: after the "view data" link, links to `?page=pre` and `?page=post`.
- `Dashboard.html`, top bar: links to `?page=pre`, `?page=post` and `?page=test`.

QR codes for the two test links are in `qr/`.

The results page shows summary tiles and the score table (with the QR codes on the left) and downloads the score table as `.xlsx` in the form's layout (ExcelJS from jsDelivr; CSV if that cannot load).
Understanding score (%) colours: 0–25 red, 26–50 orange, 51–80 yellow, 81–100 green.
