import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  ResearchQuestion,
  Observation,
  Measurement,
  MapPoint,
  RubricScore,
  SisterSchoolComparison
} from '../types';
import {
  MOCK_RESEARCH_QUESTIONS,
  MOCK_OBSERVATIONS,
  MOCK_MEASUREMENTS,
  MOCK_MAP_POINTS,
  MOCK_RUBRIC_SCORES,
  MOCK_SISTER_SCHOOL_COMPARISONS
} from '../services/mockDataService';
import { useAuth } from './AuthContext';

interface ScienceContextType {
  questions: ResearchQuestion[];
  observations: Observation[];
  measurements: Measurement[];
  mapPoints: MapPoint[];
  rubricScores: RubricScore[];
  comparisons: SisterSchoolComparison[];

  // Actions
  addQuestion: (questionText: string, coreId: string, activityId?: string) => void;
  evaluateQuestion: (
    questionId: string,
    score: number,
    feedback: string,
    status: 'APPROVED' | 'REJECTED' | 'NEEDS_REVISION',
    transferToNextDay: boolean
  ) => void;
  addMeasurementAndMapPoint: (
    title: string,
    layerType: 'TREE' | 'QUADRAT' | 'SOIL' | 'WATER' | 'LIGHT',
    latitude: number,
    longitude: number,
    variableName: string,
    value: number,
    unit: string,
    method: string,
    coreId: string,
    activityId?: string
  ) => void;
  deleteMeasurement: (measurementId: string) => void;
  transferredQuestion?: ResearchQuestion;
}

const ScienceContext = createContext<ScienceContextType | undefined>(undefined);

export const ScienceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser } = useAuth();
  const userId = currentUser?.id || 'unauthenticated';

  // FIND-02 Fix: If unauthenticated, do NOT load private student data from localStorage!
  const [questions, setQuestions] = useState<ResearchQuestion[]>(() => {
    if (!currentUser) return [];
    const saved = localStorage.getItem(`dostluk_questions_${userId}`);
    return saved ? JSON.parse(saved) : MOCK_RESEARCH_QUESTIONS;
  });

  const [observations, setObservations] = useState<Observation[]>(() => {
    if (!currentUser) return [];
    const saved = localStorage.getItem(`dostluk_observations_${userId}`);
    return saved ? JSON.parse(saved) : MOCK_OBSERVATIONS;
  });

  const [measurements, setMeasurements] = useState<Measurement[]>(() => {
    if (!currentUser) return [];
    const saved = localStorage.getItem(`dostluk_measurements_${userId}`);
    return saved ? JSON.parse(saved) : MOCK_MEASUREMENTS;
  });

  const [mapPoints, setMapPoints] = useState<MapPoint[]>(() => {
    if (!currentUser) return [];
    const saved = localStorage.getItem(`dostluk_mapPoints_${userId}`);
    return saved ? JSON.parse(saved) : MOCK_MAP_POINTS;
  });

  const [rubricScores, setRubricScores] = useState<RubricScore[]>(() => {
    if (!currentUser) return [];
    const saved = localStorage.getItem(`dostluk_rubricScores_${userId}`);
    return saved ? JSON.parse(saved) : MOCK_RUBRIC_SCORES;
  });

  const [comparisons] = useState<SisterSchoolComparison[]>(MOCK_SISTER_SCHOOL_COMPARISONS);

  // Reload data whenever currentUser changes
  useEffect(() => {
    if (!currentUser) {
      setQuestions([]);
      setObservations([]);
      setMeasurements([]);
      setMapPoints([]);
      setRubricScores([]);
      return;
    }

    const savedQ = localStorage.getItem(`dostluk_questions_${userId}`);
    setQuestions(savedQ ? JSON.parse(savedQ) : MOCK_RESEARCH_QUESTIONS);

    const savedObs = localStorage.getItem(`dostluk_observations_${userId}`);
    setObservations(savedObs ? JSON.parse(savedObs) : MOCK_OBSERVATIONS);

    const savedM = localStorage.getItem(`dostluk_measurements_${userId}`);
    setMeasurements(savedM ? JSON.parse(savedM) : MOCK_MEASUREMENTS);

    const savedMP = localStorage.getItem(`dostluk_mapPoints_${userId}`);
    setMapPoints(savedMP ? JSON.parse(savedMP) : MOCK_MAP_POINTS);

    const savedRub = localStorage.getItem(`dostluk_rubricScores_${userId}`);
    setRubricScores(savedRub ? JSON.parse(savedRub) : MOCK_RUBRIC_SCORES);
  }, [currentUser, userId]);

  // Sync state to User-Scoped LocalStorage ONLY when authenticated
  useEffect(() => {
    if (currentUser) {
      localStorage.setItem(`dostluk_questions_${userId}`, JSON.stringify(questions));
    }
  }, [questions, currentUser, userId]);

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem(`dostluk_observations_${userId}`, JSON.stringify(observations));
    }
  }, [observations, currentUser, userId]);

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem(`dostluk_measurements_${userId}`, JSON.stringify(measurements));
    }
  }, [measurements, currentUser, userId]);

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem(`dostluk_mapPoints_${userId}`, JSON.stringify(mapPoints));
    }
  }, [mapPoints, currentUser, userId]);

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem(`dostluk_rubricScores_${userId}`, JSON.stringify(rubricScores));
    }
  }, [rubricScores, currentUser, userId]);

  // Transferred Question for Day 2 Research
  const transferredQuestion = questions.find(
    q => q.transferred_to_next_research && (q.status === 'APPROVED' || q.status === 'TRANSFERRED')
  );

  const addQuestion = (questionText: string, coreId: string, activityId?: string) => {
    if (!currentUser) return;
    const newQ: ResearchQuestion = {
      id: `q-${Date.now()}`,
      student_id: 'stu-001',
      student_name: currentUser.name || 'Ada',
      activity_id: activityId,
      core_id: coreId,
      question_text: questionText,
      is_open: true,
      is_researchable: true,
      is_measurable: true,
      status: 'PENDING',
      transferred_to_next_research: false,
      day_number: 1,
      data_status: 'DEMO',
      created_at: new Date().toISOString()
    };
    setQuestions(prev => [newQ, ...prev]);
  };

  const evaluateQuestion = (
    questionId: string,
    score: number,
    feedback: string,
    status: 'APPROVED' | 'REJECTED' | 'NEEDS_REVISION',
    transferToNextDay: boolean
  ) => {
    setQuestions(prev =>
      prev.map(q => {
        if (q.id === questionId) {
          const alreadyTransferred = q.transferred_to_next_research;
          return {
            ...q,
            teacher_score: score,
            teacher_feedback: feedback,
            status: transferToNextDay ? 'TRANSFERRED' : status,
            transferred_to_next_research: transferToNextDay || alreadyTransferred
          };
        }
        return q;
      })
    );

    const newRubric: RubricScore = {
      id: `rub-${Date.now()}`,
      student_id: 'stu-001',
      activity_id: 'act-101',
      dimension_id: 'dim-2', // Bilimsel Sorgulama
      score,
      teacher_id: 'usr-tea-001',
      feedback,
      created_at: new Date().toISOString()
    };
    setRubricScores(prev => [newRubric, ...prev]);
  };

  const addMeasurementAndMapPoint = (
    title: string,
    layerType: 'TREE' | 'QUADRAT' | 'SOIL' | 'WATER' | 'LIGHT',
    latitude: number,
    longitude: number,
    variableName: string,
    value: number,
    unit: string,
    method: string,
    coreId: string,
    activityId?: string
  ) => {
    const newObsId = `obs-${Date.now()}`;
    const newObs: Observation = {
      id: newObsId,
      student_id: 'stu-001',
      activity_id: activityId || 'act-101',
      core_id: coreId,
      observation_text: `${title} istasyonunda yeni saha ölçümü alındı.`,
      latitude,
      longitude,
      observed_at: new Date().toISOString(),
      data_status: 'DEMO'
    };

    const newMeas: Measurement = {
      id: `m-${Date.now()}`,
      observation_id: newObsId,
      variable_name: variableName,
      value,
      unit,
      method,
      measured_at: new Date().toISOString(),
      data_status: 'DEMO'
    };

    const newMp: MapPoint = {
      id: `mp-${Date.now()}`,
      school_id: 'sch-001',
      activity_id: activityId,
      core_id: coreId,
      title,
      layer_type: layerType,
      latitude,
      longitude,
      details: {
        [variableName.toLowerCase().replace(/\s+/g, '_')]: `${value} ${unit}`,
        yontem: method,
        obs_id: newObsId
      },
      data_status: 'DEMO'
    };

    setObservations(prev => [newObs, ...prev]);
    setMeasurements(prev => [newMeas, ...prev]);
    setMapPoints(prev => [newMp, ...prev]);
  };

  const deleteMeasurement = (measurementId: string) => {
    const targetMeas = measurements.find(m => m.id === measurementId);
    if (!targetMeas) return;

    setMeasurements(prev => prev.filter(m => m.id !== measurementId));

    const obsId = targetMeas.observation_id;
    setObservations(prev => prev.filter(o => o.id !== obsId));
    setMapPoints(prev => prev.filter(mp => mp.details?.obs_id !== obsId));
  };

  return (
    <ScienceContext.Provider
      value={{
        questions,
        observations,
        measurements,
        mapPoints,
        rubricScores,
        comparisons,
        addQuestion,
        evaluateQuestion,
        addMeasurementAndMapPoint,
        deleteMeasurement,
        transferredQuestion
      }}
    >
      {children}
    </ScienceContext.Provider>
  );
};

export const useScience = () => {
  const context = useContext(ScienceContext);
  if (!context) {
    throw new Error('useScience must be used within a ScienceProvider');
  }
  return context;
};
