import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  ResearchQuestion,
  Observation,
  Measurement,
  MapPoint,
  RubricScore,
  Reflection,
  InstructorObservation,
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
  reflections: Reflection[];
  instructorObservations: InstructorObservation[];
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
  addReflection: (learned: string, uncertain: string, newQuestion?: string, activityId?: string) => void;
  addInstructorObservation: (
    studentId: string,
    activityId: string,
    dayNumber: number,
    participationScore: number,
    observationNotes: string,
    pedagogicalFlags: string[]
  ) => void;
  saveRubricScore: (studentId: string, activityId: string, dimensionId: string, score: number, feedback?: string) => void;
  transferredQuestion?: ResearchQuestion;
}

const ScienceContext = createContext<ScienceContextType | undefined>(undefined);

export const ScienceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser } = useAuth();
  const userId = currentUser?.id || 'unauthenticated';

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

  const [reflections, setReflections] = useState<Reflection[]>(() => {
    if (!currentUser) return [];
    const saved = localStorage.getItem(`dostluk_reflections_${userId}`);
    return saved ? JSON.parse(saved) : [
      {
        id: 'ref-001',
        student_id: 'stu-001',
        activity_id: 'act-101',
        learned: 'Güneşin gökyüzündeki açısı değiştikçe gölge boyunun ters orantılı olarak değiştiğini ölçüm sonuçlarıyla kanıtladık.',
        uncertain: 'Gölge boyunun toprak sıcaklığını ve nemini tam olarak kaç derece etkilediğinden henüz emin değiliz.',
        new_question: 'Gölge değişirken ağacın altındaki toprak nemi de gölgeyle ilişkili olarak değişiyor mu?',
        created_at: '2026-10-07T14:00:00Z'
      }
    ];
  });

  const [instructorObservations, setInstructorObservations] = useState<InstructorObservation[]>(() => {
    if (!currentUser) return [];
    const saved = localStorage.getItem(`dostluk_instructorObservations_${userId}`);
    return saved ? JSON.parse(saved) : [
      {
        id: 'io-001',
        student_id: 'stu-001',
        teacher_id: 'usr-tea-001',
        activity_id: 'act-101',
        day_number: 1,
        participation_score: 4,
        observation_notes: 'Öğrenci saha ölçüm araçlarını özenle kullandı ve grup arkadaşlarıyla iş birliği içinde veri topladı.',
        pedagogical_flags: ['Aktif Katılım', 'Ölçüm Başarısı'],
        data_status: 'DEMO',
        created_at: '2026-10-07T15:30:00Z'
      }
    ];
  });

  const [comparisons] = useState<SisterSchoolComparison[]>(MOCK_SISTER_SCHOOL_COMPARISONS);

  // Sync data from Server API on load & currentUser change
  useEffect(() => {
    let isMounted = true;
    if (!currentUser) {
      setQuestions([]);
      setObservations([]);
      setMeasurements([]);
      setMapPoints([]);
      setRubricScores([]);
      setReflections([]);
      setInstructorObservations([]);
      return;
    }

    async function fetchServerData() {
      try {
        const [qRes, obsRes, measRes, refRes, ioRes, rubRes, mpRes] = await Promise.all([
          fetch('/api/research/questions', { credentials: 'include' }).then(r => r.ok ? r.json() : null),
          fetch('/api/research/observations', { credentials: 'include' }).then(r => r.ok ? r.json() : null),
          fetch('/api/research/measurements', { credentials: 'include' }).then(r => r.ok ? r.json() : null),
          fetch('/api/research/reflections', { credentials: 'include' }).then(r => r.ok ? r.json() : null),
          fetch('/api/research/instructor-observations', { credentials: 'include' }).then(r => r.ok ? r.json() : null),
          fetch('/api/research/rubrics', { credentials: 'include' }).then(r => r.ok ? r.json() : null),
          fetch('/api/research/map-points', { credentials: 'include' }).then(r => r.ok ? r.json() : null),
        ]);

        if (!isMounted) return;

        if (qRes?.questions && qRes.questions.length > 0) setQuestions(qRes.questions);
        if (obsRes?.observations && obsRes.observations.length > 0) setObservations(obsRes.observations);
        if (measRes?.measurements && measRes.measurements.length > 0) setMeasurements(measRes.measurements);
        if (refRes?.reflections && refRes.reflections.length > 0) setReflections(refRes.reflections);
        if (ioRes?.instructorObservations && ioRes.instructorObservations.length > 0) setInstructorObservations(ioRes.instructorObservations);
        if (rubRes?.rubricScores && rubRes.rubricScores.length > 0) setRubricScores(rubRes.rubricScores);
        if (mpRes?.mapPoints && mpRes.mapPoints.length > 0) setMapPoints(mpRes.mapPoints);
      } catch (err) {
        console.error('Failed to sync server research data:', err);
      }
    }

    fetchServerData();

    return () => {
      isMounted = false;
    };
  }, [currentUser, userId]);

  // Sync state to LocalStorage as fallback backup
  useEffect(() => {
    if (currentUser) {
      localStorage.setItem(`dostluk_questions_${userId}`, JSON.stringify(questions));
      localStorage.setItem(`dostluk_observations_${userId}`, JSON.stringify(observations));
      localStorage.setItem(`dostluk_measurements_${userId}`, JSON.stringify(measurements));
      localStorage.setItem(`dostluk_mapPoints_${userId}`, JSON.stringify(mapPoints));
      localStorage.setItem(`dostluk_rubricScores_${userId}`, JSON.stringify(rubricScores));
      localStorage.setItem(`dostluk_reflections_${userId}`, JSON.stringify(reflections));
      localStorage.setItem(`dostluk_instructorObservations_${userId}`, JSON.stringify(instructorObservations));
    }
  }, [questions, observations, measurements, mapPoints, rubricScores, reflections, instructorObservations, currentUser, userId]);

  const transferredQuestion = questions.find(
    q => q.transferred_to_next_research && (q.status === 'APPROVED' || q.status === 'TRANSFERRED')
  );

  const addQuestion = async (questionText: string, coreId: string, activityId?: string) => {
    if (!currentUser || currentUser.role === 'DEMO_VIEWER') return;
    const newQ: ResearchQuestion = {
      id: `q-${Date.now()}`,
      student_id: currentUser.id === 'usr-stu-001' ? 'stu-001' : currentUser.id,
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

    try {
      await fetch('/api/research/questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: newQ.id,
          studentId: newQ.student_id,
          activityId: newQ.activity_id,
          coreId: newQ.core_id,
          questionText: newQ.question_text,
          dayNumber: newQ.day_number,
          dataStatus: newQ.data_status
        }),
        credentials: 'include'
      });
    } catch (err) {
      console.error('API call failed for addQuestion:', err);
    }
  };

  const evaluateQuestion = async (
    questionId: string,
    score: number,
    feedback: string,
    status: 'APPROVED' | 'REJECTED' | 'NEEDS_REVISION',
    transferToNextDay: boolean
  ) => {
    if (!currentUser || currentUser.role === 'DEMO_VIEWER' || currentUser.role === 'STUDENT') return;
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
      dimension_id: 'dim-2',
      score,
      teacher_id: currentUser.id,
      feedback,
      created_at: new Date().toISOString()
    };
    setRubricScores(prev => [newRubric, ...prev]);

    try {
      await fetch('/api/research/rubrics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: newRubric.id,
          studentId: newRubric.student_id,
          activityId: newRubric.activity_id,
          dimensionId: newRubric.dimension_id,
          score: newRubric.score,
          feedback: newRubric.feedback
        }),
        credentials: 'include'
      });
    } catch (err) {
      console.error('API call failed for evaluateQuestion:', err);
    }
  };

  const addMeasurementAndMapPoint = async (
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
    if (!currentUser || currentUser.role === 'DEMO_VIEWER') return;
    const newObsId = `obs-${Date.now()}`;
    const newObs: Observation = {
      id: newObsId,
      student_id: currentUser.id === 'usr-stu-001' ? 'stu-001' : (currentUser.id || 'stu-001'),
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
      school_id: currentUser.school_id || 'sch-001',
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

    try {
      await Promise.all([
        fetch('/api/research/observations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: newObs.id,
            studentId: newObs.student_id,
            activityId: newObs.activity_id,
            coreId: newObs.core_id,
            observationText: newObs.observation_text,
            latitude: newObs.latitude,
            longitude: newObs.longitude,
            dataStatus: newObs.data_status
          }),
          credentials: 'include'
        }),
        fetch('/api/research/measurements', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: newMeas.id,
            observationId: newMeas.observation_id,
            variableName: newMeas.variable_name,
            value: newMeas.value,
            unit: newMeas.unit,
            method: newMeas.method,
            dataStatus: newMeas.data_status
          }),
          credentials: 'include'
        }),
        fetch('/api/research/map-points', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: newMp.id,
            schoolId: newMp.school_id,
            activityId: newMp.activity_id,
            coreId: newMp.core_id,
            title: newMp.title,
            layerType: newMp.layer_type,
            latitude: newMp.latitude,
            longitude: newMp.longitude,
            details: newMp.details,
            dataStatus: newMp.data_status
          }),
          credentials: 'include'
        })
      ]);
    } catch (err) {
      console.error('API call failed for addMeasurementAndMapPoint:', err);
    }
  };

  const deleteMeasurement = async (measurementId: string) => {
    if (!currentUser || currentUser.role === 'DEMO_VIEWER') return;
    const targetMeas = measurements.find(m => m.id === measurementId);
    if (!targetMeas) return;

    setMeasurements(prev => prev.filter(m => m.id !== measurementId));

    const obsId = targetMeas.observation_id;
    setObservations(prev => prev.filter(o => o.id !== obsId));
    setMapPoints(prev => prev.filter(mp => mp.details?.obs_id !== obsId));

    try {
      await fetch('/api/research/measurements', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: measurementId }),
        credentials: 'include'
      });
    } catch (err) {
      console.error('API call failed for deleteMeasurement:', err);
    }
  };

  const addReflection = async (learned: string, uncertain: string, newQuestion?: string, activityId?: string) => {
    if (!currentUser || currentUser.role === 'DEMO_VIEWER') return;
    const newRef: Reflection = {
      id: `ref-${Date.now()}`,
      student_id: currentUser.id === 'usr-stu-001' ? 'stu-001' : currentUser.id,
      activity_id: activityId || 'act-101',
      learned,
      uncertain,
      new_question: newQuestion,
      created_at: new Date().toISOString()
    };
    setReflections(prev => [newRef, ...prev]);
    if (newQuestion && newQuestion.trim().length > 5) {
      addQuestion(newQuestion, 'core-001', activityId);
    }

    try {
      await fetch('/api/research/reflections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: newRef.id,
          studentId: newRef.student_id,
          activityId: newRef.activity_id,
          learned: newRef.learned,
          uncertain: newRef.uncertain,
          newQuestion: newRef.new_question
        }),
        credentials: 'include'
      });
    } catch (err) {
      console.error('API call failed for addReflection:', err);
    }
  };

  const addInstructorObservation = async (
    studentId: string,
    activityId: string,
    dayNumber: number,
    participationScore: number,
    observationNotes: string,
    pedagogicalFlags: string[]
  ) => {
    if (!currentUser || currentUser.role === 'DEMO_VIEWER' || currentUser.role === 'STUDENT') return;
    const newIo: InstructorObservation = {
      id: `io-${Date.now()}`,
      student_id: studentId,
      teacher_id: currentUser.id,
      activity_id: activityId,
      day_number: dayNumber,
      participation_score: participationScore,
      observation_notes: observationNotes,
      pedagogical_flags: pedagogicalFlags,
      data_status: 'DEMO',
      created_at: new Date().toISOString()
    };
    setInstructorObservations(prev => [newIo, ...prev]);

    try {
      await fetch('/api/research/instructor-observations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: newIo.id,
          studentId: newIo.student_id,
          activityId: newIo.activity_id,
          dayNumber: newIo.day_number,
          participationScore: newIo.participation_score,
          observationNotes: newIo.observation_notes,
          pedagogicalFlags: newIo.pedagogical_flags,
          dataStatus: newIo.data_status
        }),
        credentials: 'include'
      });
    } catch (err) {
      console.error('API call failed for addInstructorObservation:', err);
    }
  };

  const saveRubricScore = async (studentId: string, activityId: string, dimensionId: string, score: number, feedback?: string) => {
    if (!currentUser || currentUser.role === 'DEMO_VIEWER' || currentUser.role === 'STUDENT') return;
    const newRubric: RubricScore = {
      id: `rub-${Date.now()}`,
      student_id: studentId,
      activity_id: activityId,
      dimension_id: dimensionId,
      score,
      teacher_id: currentUser.id,
      feedback,
      created_at: new Date().toISOString()
    };
    setRubricScores(prev => [newRubric, ...prev]);

    try {
      await fetch('/api/research/rubrics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: newRubric.id,
          studentId: newRubric.student_id,
          activityId: newRubric.activity_id,
          dimensionId: newRubric.dimension_id,
          score: newRubric.score,
          feedback: newRubric.feedback
        }),
        credentials: 'include'
      });
    } catch (err) {
      console.error('API call failed for saveRubricScore:', err);
    }
  };

  return (
    <ScienceContext.Provider
      value={{
        questions,
        observations,
        measurements,
        mapPoints,
        rubricScores,
        reflections,
        instructorObservations,
        comparisons,
        addQuestion,
        evaluateQuestion,
        addMeasurementAndMapPoint,
        deleteMeasurement,
        addReflection,
        addInstructorObservation,
        saveRubricScore,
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
