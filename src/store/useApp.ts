/**
 * 앱 전역 상태. Zustand만 쓴다 (CLAUDE.md 기술 스택).
 * 홈 화면이 필요한 것: 오늘의 계획, 시험까지 남은 날, 검수 큐 건수.
 */
import { create } from 'zustand';
import type { SubjectKey } from '../types';
import { getDb, getSetting, setSetting } from '../db/client';
import {
  captureCountOn,
  capturedSubjectsOn,
  countByScope,
  countClinicItems,
  findSession,
  listReviewQueue,
  nextExam,
  progressAttempts,
} from '../db/repo';
import { computeProgress, progressRatio, type SubjectProgress } from '../engine/progression';
import { ALL_SUBJECTS, planDay, type DayPlan } from '../engine/sessionBuilder';
import { diffDays, ymd } from '../engine/spacedRepetition';
import type { ProviderId } from '../ocr';
import '../ocr/manual';
import '../ocr/claudeVision';
// 문항 생성기 자기 등록 (ai/registry.ts). 이 import 가 없으면 응용·심화가 안 만들어진다.
import '../ai/generateItems';
import { seedIfEmpty } from '../data/seed';

export interface AppSettings {
  /**
   * 지금 공부하는 과목 하나. 인트로 화면에서 고른다.
   *
   * null 이면 아직 아무것도 안 골랐다는 뜻이고, 앱은 인트로로 보낸다.
   * 설정 화면에는 두지 않는다 — 과목은 "설정"이 아니라 "지금 뭘 하는지"이기 때문이다.
   */
  activeSubject: SubjectKey | null;
  ocrProvider: ProviderId;
  speedFactor: number;
  examModeLeadDays: number;
  ocrReviewThreshold: number;
  /** v0.2 기능. 4지선다 생성 */
  generateChoices: boolean;
}

/** 홈의 과목 카드 한 장에 필요한 것 전부 */
export interface SubjectCardData {
  subject: SubjectKey;
  progress: SubjectProgress;
  ratio: number;
  /** 공통 / 내 자료 문항 수 */
  common: number;
  mine: number;
  total: number;
  clinicCount: number;
  /** 오늘 로테이션에 든 과목인가 (SPEC 2) */
  today: boolean;
  doneToday: boolean;
}

interface AppState {
  ready: boolean;
  error: string | null;
  settings: AppSettings;
  today: DayPlan | null;
  daysToExam: number | null;
  examLabel: string | null;
  reviewCount: number;
  capturesToday: number;
  subjects: SubjectCardData[];

  bootstrap: () => Promise<void>;
  refresh: () => Promise<void>;
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
}

const DEFAULTS: AppSettings = {
  activeSubject: null,
  ocrProvider: 'manual',
  speedFactor: 1,
  examModeLeadDays: 21,
  ocrReviewThreshold: 0.85,
  generateChoices: false,
};

export const useApp = create<AppState>((set, get) => ({
  ready: false,
  error: null,
  settings: DEFAULTS,
  today: null,
  daysToExam: null,
  examLabel: null,
  reviewCount: 0,
  capturesToday: 0,
  subjects: [],

  bootstrap: async () => {
    try {
      await getDb();
      await seedIfEmpty();
      await get().refresh();
      set({ ready: true, error: null });
    } catch (e) {
      set({ ready: true, error: String(e) });
    }
  },

  refresh: async () => {
    const stored = await getSetting('active_subject', '');
    const settings: AppSettings = {
      activeSubject: ALL_SUBJECTS.includes(stored as SubjectKey) ? (stored as SubjectKey) : null,
      ocrProvider: (await getSetting('ocr_provider', DEFAULTS.ocrProvider)) as ProviderId,
      speedFactor: Number(await getSetting('speed_factor', '1.0')),
      examModeLeadDays: Number(await getSetting('exam_mode_lead_days', '21')),
      ocrReviewThreshold: Number(await getSetting('ocr_review_threshold', '0.85')),
      generateChoices: (await getSetting('generate_choices', '0')) === '1',
    };

    const now = new Date();
    const todayStr = ymd(now);
    const exam = await nextExam(todayStr);
    const daysToExam = exam ? diffDays(todayStr, exam.date) : null;

    const today = planDay({
      date: now,
      capturedToday: await capturedSubjectsOn(todayStr),
      daysToExam,
      examModeLeadDays: settings.examModeLeadDays,
      enabledSubjects: settings.activeSubject ? [settings.activeSubject] : ALL_SUBJECTS,
    });

    // 다섯 과목 전부의 상태를 계산한다. 인트로 화면이 "어디에 뭐가 준비돼 있는지"를
    // 보여줘야 아이가 감으로 고르지 않는다.
    const subjects: SubjectCardData[] = [];
    for (const subject of ALL_SUBJECTS) {
      const rows = await progressAttempts(subject);
      const progress = computeProgress(
        rows.map((a) => ({ difficulty: a.difficulty, correct: a.correct === 1, answeredAt: a.answered_at })),
      );
      const counts = await countByScope(subject);
      const session = await findSession(todayStr, subject);
      subjects.push({
        subject,
        progress,
        ratio: progressRatio(progress),
        common: counts.common,
        mine: counts.mine,
        total: counts.common + counts.mine,
        clinicCount: await countClinicItems(subject),
        today: today.subjects.includes(subject),
        doneToday: !!session?.completed_at,
      });
    }

    set({
      settings,
      today,
      subjects,
      daysToExam,
      examLabel: exam ? (exam.kind === 'midterm' ? '중간고사' : '기말고사') : null,
      reviewCount: (await listReviewQueue()).length,
      capturesToday: await captureCountOn(todayStr),
    });
  },

  updateSettings: async (patch) => {
    if (patch.activeSubject !== undefined) await setSetting('active_subject', patch.activeSubject ?? '');
    if (patch.ocrProvider) await setSetting('ocr_provider', patch.ocrProvider);
    if (patch.speedFactor !== undefined) await setSetting('speed_factor', String(patch.speedFactor));
    if (patch.examModeLeadDays !== undefined)
      await setSetting('exam_mode_lead_days', String(patch.examModeLeadDays));
    if (patch.ocrReviewThreshold !== undefined)
      await setSetting('ocr_review_threshold', String(patch.ocrReviewThreshold));
    if (patch.generateChoices !== undefined)
      await setSetting('generate_choices', patch.generateChoices ? '1' : '0');
    await get().refresh();
  },
}));
