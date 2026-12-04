/* =========================================================
   말로 설득하기 – 학생 결과 저장 (구글 Apps Script)
   - 이 코드는 선생님의 구글 시트에 붙여 넣어 '웹 앱'으로 배포합니다.
   - 학생 화면이 보내는 결과를 '결과' 시트에 한 줄씩 저장합니다.
   - 관리자 페이지가 비밀번호와 함께 요청하면, 비밀번호가 맞을 때만 결과를 돌려줍니다.
   - 비밀번호는 이 코드 안에만 있어서 공개 웹페이지에는 드러나지 않습니다.
   ========================================================= */
const ADMIN_PASSWORD = '0707';   // 관리자 페이지 비밀번호 (바꾸려면 여기만 고치고 '새 버전'으로 다시 배포)
const SHEET_NAME = '결과';
const HEADERS = ['저장 시각', '학번 이름', '상황', '세부', '상대', '난이도', '결과',
                 '말한 횟수', '걸린 시간(초)', '힌트 사용', '인정된 전략', '해결한 걱정', '대화와 피드백'];

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(HEADERS);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
  }
  return sh;
}

// 시트에서 수식으로 읽히지 않게 하고, 너무 긴 글은 자름
function clean_(v, max) {
  let s = String(v == null ? '' : v).slice(0, max || 500);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}
function num_(v) { const n = Number(v); return isFinite(n) ? n : ''; }
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// 학생 화면 → 결과 저장
function doPost(e) {
  let d;
  try { d = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'bad' }); }
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    sheet_().appendRow([
      new Date(), clean_(d.name, 40), clean_(d.scenario, 40), clean_(d.detail, 40), clean_(d.listener, 10),
      clean_(d.level, 10), clean_(d.result, 20), num_(d.turns), num_(d.seconds), num_(d.hints),
      clean_(d.strategies, 300), clean_(d.concerns, 200), clean_(d.report, 20000)
    ]);
  } finally {
    lock.releaseLock();
  }
  return json_({ ok: true });
}

// 관리자 페이지 → 결과 목록 (비밀번호가 맞을 때만)
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.pw !== ADMIN_PASSWORD) {
    Utilities.sleep(800);   // 비밀번호를 마구 넣어 보는 것을 늦춤
    return json_({ ok: false, error: 'password' });
  }
  const values = sheet_().getDataRange().getValues();
  values.shift();
  const keys = ['time', 'name', 'scenario', 'detail', 'listener', 'level', 'result', 'turns', 'seconds', 'hints', 'strategies', 'concerns', 'report'];
  const rows = values.map(r => {
    const o = {};
    keys.forEach((k, i) => { o[k] = r[i] instanceof Date ? r[i].toISOString() : r[i]; });
    return o;
  });
  return json_({ ok: true, rows: rows });
}
