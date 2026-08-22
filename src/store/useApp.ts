/**
 * 앱 전역 상태. Zustand만 쓴다 (CLAUDE.md 기술 스택).
 * 홈 화면이 필요한 것: 오늘의 계획, 시험까지 남은 날, 검수 큐 건수.
 */
import { create } from 'zustand';
import type { SubjectKey } from '../types';
import { getDb, getSetting, getSettingJson, setSetting, setSettingJson } from '../db/client';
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
import { planDay, type DayPlan } from '../engine/sessionBuilder';
import { diffDays, ymd } from '../engine/spacedRepetition';
import type { ProviderId } from '../ocr';
import '../ocr/manual';
import '../ocr/claudeVision';
import { seedIfEmpty } from '../data/seed';

export interface AppSettings {
  /** v0.1은 과학만. 습관이 붙으면 늘린다 (CLAUDE.md 지금 상태) */
  enabledSubjects: SubjectKey[];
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
  enabledSubjects: ['science'],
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
    const settings: AppSettings = {
      enabledSubjects: await getSettingJson<SubjectKey[]>('enabled_subjects', DEFAULTS.enabledSubjects),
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
      enabledSubjects: settings.enabledSubjects,
    });

    // 첫 화면은 과목이 주인공이다. 오늘 로테이션은 강조일 뿐, 다른 과목도 언제든 들어간다.
    const subjects: SubjectCardData[] = [];
    for (const subject of settings.enabledSubjects) {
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
    if (patch.enabledSubjects) await setSettingJson('enabled_subjects', patch.enabledSubjects);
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
