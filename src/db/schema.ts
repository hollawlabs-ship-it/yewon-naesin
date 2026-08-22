/**
 * db/schema.sql 을 번들에 싣기 위한 자동 생성 파일.
 *
 *   원본은 db/schema.sql 하나뿐이다. 여기를 직접 고치지 말고
 *   db/schema.sql 을 고친 뒤 `npm run sync:schema` 로 다시 만든다.
 */

export const SCHEMA_SQL = String.raw`
-- 예원 내신 — SQLite 스키마 (expo-sqlite / Drizzle)
-- 원칙: 업로드 원본은 파일시스템에만. 여기에는 경로와 파생물만 저장한다.

PRAGMA foreign_keys = ON;

-- ─────────────────────────── 커리큘럼 ───────────────────────────

CREATE TABLE IF NOT EXISTS subject (
  key         TEXT PRIMARY KEY,          -- korean | math | english | social | science
  label       TEXT NOT NULL,
  textbook_isbn TEXT,
  publisher   TEXT,
  weekly_hours REAL DEFAULT 0            -- 시간표 캡처에서 채운다. 출제확률 가중치에 쓰임
);

CREATE TABLE IF NOT EXISTS unit (
  id          TEXT PRIMARY KEY,
  subject     TEXT NOT NULL REFERENCES subject(key),
  path        TEXT NOT NULL,             -- JSON 배열: ["I. 수와 연산","2. 정수와 유리수"]
  standard_code TEXT,                    -- NCIC 성취기준 (예: 9수01-04)
  curriculum_ver TEXT NOT NULL DEFAULT '2022개정',
  order_no    INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_unit_subject ON unit(subject, order_no);

-- ─────────────────────────── 캡처 ───────────────────────────

CREATE TABLE IF NOT EXISTS capture (
  id          TEXT PRIMARY KEY,
  subject     TEXT NOT NULL REFERENCES subject(key),
  source_type TEXT NOT NULL,             -- handout | notebook | textbook | workbook | past_exam
  local_uri   TEXT NOT NULL,             -- 기기 로컬 경로. 절대 서버로 올리지 않는다
  captured_at TEXT NOT NULL,
  ocr_text    TEXT,
  ocr_confidence REAL,                   -- < 0.85 이면 needs_review
  emphasis_regions TEXT,                 -- JSON 배열: 형광펜/별표/밑줄 영역
  status      TEXT NOT NULL DEFAULT 'pending'  -- pending|ocr_done|needs_review|ingested
);

CREATE INDEX IF NOT EXISTS idx_capture_status ON capture(status, captured_at);

-- ─────────────────────────── 개념 카드 ───────────────────────────

CREATE TABLE IF NOT EXISTS concept_card (
  id          TEXT PRIMARY KEY,
  subject     TEXT NOT NULL REFERENCES subject(key),
  unit_id     TEXT REFERENCES unit(id),
  text        TEXT NOT NULL,
  blank_candidates TEXT NOT NULL,        -- JSON: [{start,end,kind}]  우선순위 순
  capture_id  TEXT REFERENCES capture(id),
  emphasis_score REAL NOT NULL DEFAULT 0 -- 0~1
);

-- ─────────────────────────── 문제은행 ───────────────────────────

CREATE TABLE IF NOT EXISTS template (
  id          TEXT PRIMARY KEY,
  subject     TEXT NOT NULL DEFAULT 'math',
  pattern     TEXT NOT NULL,             -- LaTeX, 파라미터는 {a} 형태
  expression  TEXT NOT NULL,             -- SymPy가 계산할 식
  params      TEXT NOT NULL,             -- JSON
  constraints TEXT NOT NULL,             -- JSON 배열
  difficulty_axes TEXT NOT NULL,         -- JSON {basic,applied,advanced}
  distractor_rules TEXT NOT NULL         -- JSON 배열
);

CREATE TABLE IF NOT EXISTS item (
  id          TEXT PRIMARY KEY,
  subject     TEXT NOT NULL REFERENCES subject(key),
  unit_id     TEXT REFERENCES unit(id),
  curriculum_ver TEXT NOT NULL DEFAULT '2022개정',
  textbook_isbn TEXT,                    -- 교과서 교체 시 유효성 판정용
  standard_code TEXT,
  skill_tags  TEXT NOT NULL DEFAULT '[]',-- JSON 배열
  difficulty  TEXT NOT NULL,             -- basic|applied|advanced
  irt_b       REAL NOT NULL DEFAULT 0,
  target_time_sec INTEGER NOT NULL,
  format      TEXT NOT NULL,             -- blank|mc_correct|mc_incorrect|short|step
  stem        TEXT NOT NULL,
  choices     TEXT,                      -- JSON 배열 (mc_*만)
  answer      TEXT NOT NULL,
  solution_steps TEXT NOT NULL DEFAULT '[]',
  source_type TEXT NOT NULL,
  source_capture_id TEXT REFERENCES capture(id),
  emphasis_score REAL NOT NULL DEFAULT 0,
  variant_of  TEXT REFERENCES template(id),
  verified    INTEGER NOT NULL DEFAULT 0,-- 수학: verify_variant.py 통과 여부. 0이면 출제 금지
  exposure_count INTEGER NOT NULL DEFAULT 0,
  last_seen   TEXT,
  next_due    TEXT,
  review_stage INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_item_pool ON item(subject, difficulty, next_due);
CREATE INDEX IF NOT EXISTS idx_item_standard ON item(standard_code);

-- ─────────────────────────── 학습 로그 ───────────────────────────

CREATE TABLE IF NOT EXISTS session (
  id          TEXT PRIMARY KEY,
  date        TEXT NOT NULL,
  subject     TEXT NOT NULL REFERENCES subject(key),
  budget_sec  INTEGER NOT NULL,
  plan        TEXT NOT NULL,             -- JSON: stages[]
  exam_mode   INTEGER NOT NULL DEFAULT 0,
  completed_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_session_date ON session(date, subject);

CREATE TABLE IF NOT EXISTS attempt (
  id          TEXT PRIMARY KEY,
  session_id  TEXT REFERENCES session(id),
  item_id     TEXT NOT NULL REFERENCES item(id),
  answered_at TEXT NOT NULL,
  correct     INTEGER NOT NULL,
  chosen_choice_id TEXT,
  elapsed_sec INTEGER NOT NULL,
  cause       TEXT,                      -- concept_gap|calc_slip|misread|careless|timeout
  review_stage INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_attempt_item ON attempt(item_id, answered_at);

-- ─────────────────────────── 분석 ───────────────────────────

CREATE TABLE IF NOT EXISTS mastery (
  standard_code TEXT PRIMARY KEY,
  subject     TEXT NOT NULL REFERENCES subject(key),
  score       REAL NOT NULL DEFAULT 0,   -- 0~100. 최근 5회 가중평균 + 시간 감쇠
  attempts    INTEGER NOT NULL DEFAULT 0,
  updated_at  TEXT NOT NULL
);

-- 시험대비 모드의 출제 예상 지도 (SPEC 7.2)
CREATE TABLE IF NOT EXISTS unit_forecast (
  unit_id     TEXT PRIMARY KEY REFERENCES unit(id),
  exam_id     TEXT NOT NULL REFERENCES exam(id),
  hours_weight REAL NOT NULL DEFAULT 0,
  note_density REAL NOT NULL DEFAULT 0,
  emphasis_score REAL NOT NULL DEFAULT 0,
  past_exam_freq REAL NOT NULL DEFAULT 0,
  probability REAL NOT NULL DEFAULT 0,   -- 0.30*h + 0.25*n + 0.25*e + 0.20*p
  computed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS exam (
  id          TEXT PRIMARY KEY,
  kind        TEXT NOT NULL,             -- midterm | final
  term        TEXT NOT NULL,             -- '2026-1'
  date        TEXT NOT NULL,
  scope       TEXT NOT NULL DEFAULT '[]',-- JSON: unit_id 배열
  source_doc  TEXT                       -- 업로드한 평가계획 PDF 경로
);

-- ─────────────────────────── 설정 ───────────────────────────

CREATE TABLE IF NOT EXISTS settings (
  key         TEXT PRIMARY KEY,
  value       TEXT NOT NULL
);

-- 초기값
INSERT OR IGNORE INTO settings(key, value) VALUES
  ('speed_factor', '1.0'),
  ('rotation_mode', 'normal'),          -- normal | all_subjects
  ('exam_mode_lead_days', '21'),
  ('ocr_review_threshold', '0.85');

INSERT OR IGNORE INTO subject(key, label) VALUES
  ('korean','국어'), ('math','수학'), ('english','영어'), ('social','사회'), ('science','과학');

-- ═══════════════════════ 학부모 리포트 (SPEC 11) ═══════════════════════

CREATE TABLE IF NOT EXISTS guardian (
  id          TEXT PRIMARY KEY,
  label       TEXT NOT NULL,             -- '엄마', '아빠'
  email       TEXT,
  -- 카카오는 "나에게 보내기"만 자동 발송 가능. 보호자 본인 계정 토큰이 필요하다.
  kakao_refresh_token TEXT,
  kakao_connected_at TEXT,
  telegram_chat_id TEXT,
  channels    TEXT NOT NULL DEFAULT '["email"]',  -- JSON: email|kakao_self|telegram
  alerts_enabled INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS report (
  id          TEXT PRIMARY KEY,
  kind        TEXT NOT NULL,             -- weekly|exam_prep|exam_result|alert
  period_start TEXT,
  period_end  TEXT,
  headline    TEXT NOT NULL,
  payload     TEXT NOT NULL,             -- JSON: WeeklyReport 전체
  generated_at TEXT NOT NULL,
  -- 아이도 앱에서 같은 리포트를 본다 (SPEC 11.4). 숨기지 않는다.
  visible_to_student INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS delivery_log (
  id          TEXT PRIMARY KEY,
  report_id   TEXT NOT NULL REFERENCES report(id),
  guardian_id TEXT NOT NULL REFERENCES guardian(id),
  channel     TEXT NOT NULL,
  target      TEXT NOT NULL,
  ok          INTEGER NOT NULL,
  error       TEXT,
  attempt     INTEGER NOT NULL DEFAULT 1,
  sent_at     TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_delivery_report ON delivery_log(report_id, ok);

-- 하루 1건 제한을 위한 알림 발송 기록
CREATE TABLE IF NOT EXISTS alert_log (
  id          TEXT PRIMARY KEY,
  rule_id     TEXT NOT NULL,
  message     TEXT NOT NULL,
  sent_on     TEXT NOT NULL              -- YYYY-MM-DD. 하루 1건 체크에 사용
);

CREATE INDEX IF NOT EXISTS idx_alert_day ON alert_log(sent_on);

-- ═══════════════════ 시험지 분석 · 기출 벤치마크 (SPEC 12) ═══════════════════

CREATE TABLE IF NOT EXISTS paper (
  id          TEXT PRIMARY KEY,
  scope       TEXT NOT NULL,             -- school | benchmark
  school_name TEXT,                      -- benchmark는 NULL 가능(익명)
  subject     TEXT NOT NULL REFERENCES subject(key),
  term        TEXT NOT NULL,             -- '2026-1'
  exam_kind   TEXT NOT NULL,             -- midterm | final
  textbook_isbn TEXT,                    -- 벤치마크는 이게 일치해야 유효
  total_points INTEGER,
  -- 원본은 기기 로컬에만. 서버·DB에 올리지 않는다.
  local_uri   TEXT,
  uploaded_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_paper_group ON paper(subject, term, exam_kind, textbook_isbn);

-- 문항 원문은 저장하지 않는다. 파싱 신호와 추정 결과만 남긴다.
CREATE TABLE IF NOT EXISTS paper_question (
  id          TEXT PRIMARY KEY,
  paper_id    TEXT NOT NULL REFERENCES paper(id) ON DELETE CASCADE,
  number      INTEGER NOT NULL,
  points      REAL,
  format      TEXT NOT NULL,             -- inferFormat() 결과
  choice_count INTEGER NOT NULL DEFAULT 0,
  avg_choice_length INTEGER,
  has_passage INTEGER NOT NULL DEFAULT 0,
  has_figure  INTEGER NOT NULL DEFAULT 0,
  condition_count INTEGER NOT NULL DEFAULT 0,
  solve_steps INTEGER,                   -- 수학. SymPy 산출
  matched_standards TEXT NOT NULL DEFAULT '[]',
  stem_patterns TEXT NOT NULL DEFAULT '[]',
  difficulty_score REAL,
  difficulty  TEXT                       -- basic|applied|advanced
);

CREATE TABLE IF NOT EXISTS paper_analysis (
  paper_id    TEXT PRIMARY KEY REFERENCES paper(id) ON DELETE CASCADE,
  question_count INTEGER NOT NULL,
  format_mix  TEXT NOT NULL,             -- JSON 비율
  difficulty_mix TEXT NOT NULL,          -- JSON 비율
  unit_weight TEXT NOT NULL,             -- JSON [{standardCode,points,ratio}]
  stem_patterns TEXT NOT NULL,           -- JSON [{key,label,count}]
  avg_choice_length INTEGER NOT NULL DEFAULT 0,
  sample_size INTEGER NOT NULL DEFAULT 1,
  sample_note TEXT,                      -- 3부 미만이면 '참고치'
  analyzed_at TEXT NOT NULL
);

-- 우리 문제은행 vs 시험지 비율의 갭. 세션 빌더가 읽어 보정한다.
CREATE TABLE IF NOT EXISTS bank_gap (
  id          TEXT PRIMARY KEY,
  subject     TEXT NOT NULL REFERENCES subject(key),
  dimension   TEXT NOT NULL,             -- format | difficulty
  key         TEXT NOT NULL,
  target_ratio REAL NOT NULL,
  current_ratio REAL NOT NULL,
  gap         REAL NOT NULL,
  action      TEXT NOT NULL,
  computed_at TEXT NOT NULL
);

INSERT OR IGNORE INTO settings(key, value) VALUES
  ('report_weekly_day', '0'),            -- 0=일요일
  ('report_weekly_hour', '20'),
  ('report_channels', '["email"]'),
  ('alert_daily_cap', '1'),
  ('benchmark_min_sample', '3');
`;
