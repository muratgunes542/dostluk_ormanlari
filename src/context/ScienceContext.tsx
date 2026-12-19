import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import {
  ResearchQuestion,
  Observation,
  Measurement,
  MapPoint,
  RubricScore,
  Reflection,
  InstructorObservation,
  SisterSchoolComparison,
  DataStatus
} from '../types';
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
  isSyncing: boolean;
  syncError: string | null;

  // Actions
  addQuestion: (questionText: string, coreId: string, activityId?: string) => Promise<boolean>;
  evaluateQuestion: (
    questionId: string,
    score: number,
    feedback: string,
    status: 'APPROVED' | 'REJECTED' | 'NEEDS_REVISION',
    transferToNextDay: boolean
  ) => Promise<boolean>;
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
    activityId?: string,
    studentId?: string
  ) => Promise<boolean>;
  deleteMeasurement: (measurementId: string) => Promise<boolean>;
  addReflection: (learned: string, uncertain: string, newQuestion?: string, activityId?: string) => Promise<boolean>;
  addInstructorObservation: (
    studentId: string,
    activityId: string,
    dayNumber: number,
    participationScore: number,
    observationNotes: string,
    pedagogicalFlags: string[]
  ) => Promise<boolean>;
  saveRubricScore: (studentId: string, activityId: string, dimensionId: string, score: number, feedback?: string) => Promise<boolean>;
  saveBulkRubricScores: (studentId: string, activityId: string, scores: { dimensionId: string; score: number; feedback?: string }[], batchSubmissionKey: string) => Promise<boolean>;
  transferredQuestion?: ResearchQuestion;
}

const ScienceContext = createContext<ScienceContextType | undefined>(undefined);

function getVerifiedClientDataStatus(status: unknown): DataStatus | null {
  return status === 'REAL' || status === 'DEMO' || status === 'SYNTHETIC' || status === 'TEST'
    ? status
    : null;
}

export const ScienceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser } = useAuth();
  const userId = currentUser?.id || 'unauthenticated';
  const [questions, setQuestions] = useState<ResearchQuestion[]>([]);
  const [observations, setObservations] = useState<Observation[]>([]);
  const [measurements, setMeasurements] = useState<Measurement[]>([]);
  const [mapPoints, setMapPoints] = useState<MapPoint[]>([]);
  const [rubricScores, setRubricScores] = useState<RubricScore[]>([]);
  const [reflections, setReflections] = useState<Reflection[]>([]);
  const [instructorObservations, setInstructorObservations] = useState<InstructorObservation[]>([]);
  const [comparisons] = useState<SisterSchoolComparison[]>([]);
  const syncedUserId = useRef<string | null>(null);

  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Sync data from Server API on load & currentUser change
  useEffect(() => {
    let isMounted = true;
    if (!currentUser) {
      syncedUserId.current = null;
      setQuestions([]);
      setObservations([]);
      setMeasurements([]);
      setMapPoints([]);
      setRubricScores([]);
      setReflections([]);
      setInstructorObservations([]);
      return;
    }
    const authenticatedUserId = currentUser.id;
    syncedUserId.current = null;
    setQuestions([]); setObservations([]); setMeasurements([]); setMapPoints([]);
    setRubricScores([]); setReflections([]); setInstructorObservations([]);

    async function fetchServerData() {
      setIsSyncing(true);
      setSyncError(null);

      try {
        const endpoints=['questions','observations','measurements','reflections','instructor-observations','rubrics','map-points'];
        const [qRes, obsRes, measRes, refRes, ioRes, rubRes, mpRes] = await Promise.all([
          ...endpoints.map(async endpoint => {
            let response:Response;
            try{response=await fetch(`/api/research/${endpoint}`, { credentials: 'include' });}
            catch{throw new Error(`/api/research/${endpoint}: sunucuya erişilemiyor.`)}
            const payload=await response.json().catch(()=>({}));
            if (!response.ok) throw new Error(`/api/research/${endpoint} (HTTP ${response.status}): ${payload.error||'API isteği başarısız.'}`);
            return payload;
          })
        ]);

        if (!isMounted) return;

        // On successful server fetch, assign server data (even if empty array []), clearing initial MOCK fallback data
        if (qRes && Array.isArray(qRes.questions)) setQuestions(qRes.questions);
        if (obsRes && Array.isArray(obsRes.observations)) setObservations(obsRes.observations);
        if (measRes && Array.isArray(measRes.measurements)) setMeasurements(measRes.measurements);
        if (refRes && Array.isArray(refRes.reflections)) setReflections(refRes.reflections);
        if (ioRes && Array.isArray(ioRes.instructorObservations)) setInstructorObservations(ioRes.instructorObservations);
        if (rubRes && Array.isArray(rubRes.rubricScores)) setRubricScores(rubRes.rubricScores);
        if (mpRes && Array.isArray(mpRes.mapPoints)) setMapPoints(mpRes.mapPoints);
        syncedUserId.current = authenticatedUserId;
      } catch (err) {
        console.error('Failed to sync server research data:', err);
        if (isMounted) {
          setSyncError(err instanceof Error?`Veritabanı senkronizasyonu başarısız: ${err.message}`:'Veritabanı senkronizasyonu başarısız.');
        }
      } finally {
        if (isMounted) {
          setIsSyncing(false);
        }
      }
    }

    fetchServerData();

    return () => {
      isMounted = false;
    };
  }, [currentUser, userId]);

  // Local storage is an offline backup only; it is never treated as server data or auto-uploaded.
  useEffect(() => {
    if (currentUser && syncedUserId.current === currentUser.id) {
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

  const addQuestion = async (questionText: string, coreId: string, activityId?: string): Promise<boolean> => {
    if (!currentUser || currentUser.role === 'DEMO_VIEWER') {
      alert('Demo İzleyici rolü veya oturumsuz kullanıcılar kayıt ekleyemez.');
      return false;
    }

    const assignedStatus = getVerifiedClientDataStatus(currentUser.data_status);
    if (!assignedStatus) {
      alert('Kullanıcının veri durumu doğrulanamadı. Kayıt oluşturulmadı.');
      return false;
    }

    const newQ: ResearchQuestion = {
      id: `q-${Date.now()}`,
      student_id: currentUser.role === 'STUDENT' ? '' : (currentUser.id || ''),
      activity_id: activityId,
      core_id: coreId,
      question_text: questionText,
      is_open: true,
      is_researchable: true,
      is_measurable: true,
      status: 'PENDING',
      transferred_to_next_research: false,
      day_number: 1,
      data_status: assignedStatus,
      created_at: new Date().toISOString()
    };

    try {
      const res = await fetch('/api/research/questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: newQ.id,
          ...(currentUser.role === 'STUDENT' ? {} : { studentId: newQ.student_id }),
          activityId: newQ.activity_id,
          coreId: newQ.core_id,
          questionText: newQ.question_text,
          dayNumber: newQ.day_number
        }),
        credentials: 'include'
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Sunucu kayıt işlemini reddetti');
      }

      const refreshed=await fetch('/api/research/questions',{credentials:'include'}).then(r=>r.ok?r.json():null);
      if(refreshed&&Array.isArray(refreshed.questions))setQuestions(refreshed.questions);
      return true;
    } catch (err: any) {
      console.error('API call failed for addQuestion:', err);
      alert(`Kayıt Başarısız: ${err.message || 'Sunucuya ulaşılamadı'}`);
      return false;
    }
  };

  const evaluateQuestion = async (
    questionId: string,
    score: number,
    feedback: string,
    status: 'APPROVED' | 'REJECTED' | 'NEEDS_REVISION',
    transferToNextDay: boolean
  ): Promise<boolean> => {
    if (!currentUser || currentUser.role === 'DEMO_VIEWER' || currentUser.role === 'STUDENT') {
      alert('Bu işlem için yetkiniz bulunmamaktadır.');
      return false;
    }

    const targetQuestion=questions.find(q=>q.id===questionId);
    if(!targetQuestion?.student_id){alert('Soruya bağlı katılımcı bulunamadı.');return false;}
    const newRubric: RubricScore = {
      id: `rub-${Date.now()}`,
      student_id: targetQuestion.student_id,
      activity_id: targetQuestion.activity_id || '',
      dimension_id: 'dim-2',
      score,
      teacher_id: currentUser.id,
      feedback,
      created_at: new Date().toISOString()
    };

    try {
      const res = await fetch('/api/research/rubrics', {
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

      if (!res.ok) {
        throw new Error('Rubrik sunucuya kaydedilemedi');
      }

      const reviewResponse=await fetch('/api/research/questions',{method:'PUT',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify({id:questionId,score,feedback,status:transferToNextDay?'TRANSFERRED':status,transferredToNextResearch:transferToNextDay})});
      if(!reviewResponse.ok)throw new Error('Soru değerlendirmesi kaydedilemedi.');
      const refreshedQuestions=await fetch('/api/research/questions',{credentials:'include'}).then(r=>r.ok?r.json():null);
      if(refreshedQuestions&&Array.isArray(refreshedQuestions.questions))setQuestions(refreshedQuestions.questions);
      setRubricScores(prev => [newRubric, ...prev]);
      return true;
    } catch (err: any) {
      console.error('API call failed for evaluateQuestion:', err);
      alert(`Değerlendirme Başarısız: ${err.message}`);
      return false;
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
    activityId?: string,
    targetStudentId?: string
  ): Promise<boolean> => {
    if (!currentUser || currentUser.role === 'DEMO_VIEWER') {
      alert('Demo İzleyici rolü kayıt yapamaz.');
      return false;
    }

    const assignedStatus = getVerifiedClientDataStatus(currentUser.data_status);
    if (!assignedStatus) {
      alert('Kullanıcının veri durumu doğrulanamadı. Kayıt oluşturulmadı.');
      return false;
    }
    const newObsId = `obs-${Date.now()}`;

    const newObs: Observation = {
      id: newObsId,
      student_id: currentUser.role === 'STUDENT' ? '' : (targetStudentId || ''),
      activity_id: activityId || '',
      core_id: coreId,
      observation_text: `${title} istasyonunda yeni saha ölçümü alındı.`,
      latitude,
      longitude,
      observed_at: new Date().toISOString(),
      data_status: assignedStatus
    };

    const newMeas: Measurement = {
      id: `m-${Date.now()}`,
      observation_id: newObsId,
      variable_name: variableName,
      value,
      unit,
      method,
      measured_at: new Date().toISOString(),
      data_status: assignedStatus
    };

    const newMp: MapPoint = {
      id: `mp-${Date.now()}`,
      school_id: currentUser.school_id || '',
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
      data_status: assignedStatus
    };

    try {
      const resObs = await fetch('/api/research/observations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: newObs.id,
            ...(currentUser.role === 'STUDENT' ? {} : { studentId: newObs.student_id }),
            activityId: newObs.activity_id,
            coreId: newObs.core_id,
            observationText: newObs.observation_text,
            latitude: newObs.latitude,
            longitude: newObs.longitude
          }),
          credentials: 'include'
        });
      if(!resObs.ok)throw new Error('Gözlem sunucuya kaydedilemedi');
      const resMeas = await fetch('/api/research/measurements', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: newMeas.id,
            observationId: newMeas.observation_id,
            variableName: newMeas.variable_name,
            value: newMeas.value,
            unit: newMeas.unit,
            method: newMeas.method
          }),
          credentials: 'include'
        });
      if(!resMeas.ok)throw new Error('Gözlem kaydedildi ancak ölçüm kaydedilemedi. Tekrar denemeden önce kayıtları yenileyin.');
      let resMp: Response | null = null;
      if(currentUser.role==='ADMIN'||currentUser.role==='TEACHER')resMp = await fetch('/api/research/map-points', {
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
            details: newMp.details
          }),
          credentials: 'include'
        });

      if (resMp && !resMp.ok) throw new Error('Gözlem ve ölçüm kaydedildi ancak harita noktası kaydedilemedi.');

      const [observationsResult,measurementsResult,mapResult]=await Promise.all([
        fetch('/api/research/observations',{credentials:'include'}).then(r=>r.ok?r.json():null),
        fetch('/api/research/measurements',{credentials:'include'}).then(r=>r.ok?r.json():null),
        resMp?fetch('/api/research/map-points',{credentials:'include'}).then(r=>r.ok?r.json():null):Promise.resolve(null)
      ]);
      if(observationsResult?.observations)setObservations(observationsResult.observations);
      if(measurementsResult?.measurements)setMeasurements(measurementsResult.measurements);
      if(mapResult?.mapPoints)setMapPoints(mapResult.mapPoints);
      return true;
    } catch (err: any) {
      console.error('API call failed for addMeasurementAndMapPoint:', err);
      alert(`Ölçüm Kaydı Başarısız: ${err.message}`);
      return false;
    }
  };

  const deleteMeasurement = async (measurementId: string): Promise<boolean> => {
    if (!currentUser || currentUser.role === 'DEMO_VIEWER') {
      alert('Yetkisiz işlem.');
      return false;
    }

    const targetMeas = measurements.find(m => m.id === measurementId);
    if (!targetMeas) return false;

    try {
      const res = await fetch('/api/research/measurements', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: measurementId }),
        credentials: 'include'
      });

      if (!res.ok) {
        throw new Error('Ölçüm silme isteği reddedildi');
      }

      setMeasurements(prev => prev.filter(m => m.id !== measurementId));
      return true;
    } catch (err: any) {
      console.error('API call failed for deleteMeasurement:', err);
      alert(`Silme Başarısız: ${err.message}`);
      return false;
    }
  };

  const addReflection = async (learned: string, uncertain: string, newQuestion?: string, activityId?: string): Promise<boolean> => {
    if (!currentUser || currentUser.role === 'DEMO_VIEWER') {
      alert('Demo İzleyici rolü yansıtma kaydedemez.');
      return false;
    }

    const newRef: Reflection = {
      id: `ref-${Date.now()}`,
      student_id: currentUser.role === 'STUDENT' ? '' : currentUser.id,
      activity_id: activityId || '',
      learned,
      uncertain,
      new_question: newQuestion,
      created_at: new Date().toISOString()
    };

    try {
      const res = await fetch('/api/research/reflections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: newRef.id,
          ...(currentUser.role === 'STUDENT' ? {} : { studentId: newRef.student_id }),
          activityId: newRef.activity_id,
          learned: newRef.learned,
          uncertain: newRef.uncertain,
          newQuestion: newRef.new_question
        }),
        credentials: 'include'
      });

      if (!res.ok) {
        throw new Error('Yansıtma sunucuya yazılamadı');
      }

      const refreshed=await fetch('/api/research/reflections',{credentials:'include'}).then(r=>r.ok?r.json():null);
      if(refreshed?.reflections)setReflections(refreshed.reflections);
      if (newQuestion && newQuestion.trim().length > 5) {
        await addQuestion(newQuestion, 'core-001', activityId);
      }
      return true;
    } catch (err: any) {
      console.error('API call failed for addReflection:', err);
      alert(`Yansıtma Kaydı Başarısız: ${err.message}`);
      return false;
    }
  };

  const addInstructorObservation = async (
    studentId: string,
    activityId: string,
    dayNumber: number,
    participationScore: number,
    observationNotes: string,
    pedagogicalFlags: string[]
  ): Promise<boolean> => {
    if (!currentUser || currentUser.role === 'DEMO_VIEWER' || currentUser.role === 'STUDENT') {
      alert('Bu işlem için eğitmen yetkisi gereklidir.');
      return false;
    }

    const assignedStatus = getVerifiedClientDataStatus(currentUser.data_status);
    if (!assignedStatus) {
      alert('Eğitmen gözlemi için kullanıcı veri durumu doğrulanamadı.');
      return false;
    }

    const newIo: InstructorObservation = {
      id: `io-${Date.now()}`,
      student_id: studentId,
      teacher_id: currentUser.id,
      activity_id: activityId,
      day_number: dayNumber,
      participation_score: participationScore,
      observation_notes: observationNotes,
      pedagogical_flags: pedagogicalFlags,
      data_status: assignedStatus,
      created_at: new Date().toISOString()
    };

    try {
      const res = await fetch('/api/research/instructor-observations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: newIo.id,
          studentId: newIo.student_id,
          activityId: newIo.activity_id,
          dayNumber: newIo.day_number,
          participationScore: newIo.participation_score,
          observationNotes: newIo.observation_notes,
          pedagogicalFlags: newIo.pedagogical_flags
        }),
        credentials: 'include'
      });

      if (!res.ok) {
        throw new Error('Eğitmen gözlemi sunucuya kaydedilemedi');
      }

      setInstructorObservations(prev => [newIo, ...prev]);
      return true;
    } catch (err: any) {
      console.error('API call failed for addInstructorObservation:', err);
      alert(`Gözlem Kaydı Başarısız: ${err.message}`);
      return false;
    }
  };

  const saveRubricScore = async (studentId: string, activityId: string, dimensionId: string, score: number, feedback?: string): Promise<boolean> => {
    return saveBulkRubricScores(studentId, activityId, [{ dimensionId, score, feedback }], `single-${Date.now()}`);
  };

  const saveBulkRubricScores = async (studentId: string, activityId: string, scores: { dimensionId: string; score: number; feedback?: string }[], batchSubmissionKey: string): Promise<boolean> => {
    if (!currentUser || currentUser.role === 'DEMO_VIEWER' || currentUser.role === 'STUDENT') {
      alert('Bu işlem için öğretmen yetkisi gereklidir.');
      return false;
    }

    try {
      const res = await fetch('/api/research/rubrics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId,
          activityId,
          source: 'TEACHER',
          batchSubmissionKey,
          scores
        }),
        credentials: 'include'
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Rubrik puanları sunucuya kaydedilemedi');
      }

      const refreshed = await fetch('/api/research/rubrics', { credentials: 'include' }).then(r => r.ok ? r.json() : null);
      if (refreshed && Array.isArray(refreshed.rubricScores)) {
        setRubricScores(refreshed.rubricScores);
      }
      return true;
    } catch (err: any) {
      console.error('API call failed for saveBulkRubricScores:', err);
      alert(`Rubrik Kaydı Başarısız: ${err.message}`);
      return false;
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
        isSyncing,
        syncError,
        addQuestion,
        evaluateQuestion,
        addMeasurementAndMapPoint,
        deleteMeasurement,
        addReflection,
        addInstructorObservation,
        saveRubricScore,
        saveBulkRubricScores,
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
