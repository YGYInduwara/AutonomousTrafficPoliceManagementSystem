'use client';
import { useState, useCallback } from 'react';

interface Prediction {
  _id?: string;
  junctionId: string;
  direction: string;
  predictedCount: number;
  actualCount?: number;
  predictionType: string;
  confidence: number;
  basedOn: any;
  targetDate: string;
  targetDayOfWeek: string;
  targetHour: number;
  targetMinute: number;
  createdAt?: string;
}

export function useTrafficPrediction() {
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchPredictions = useCallback(async (
    junctionId: string,
    direction?: string,
    date?: string
  ) => {
    setLoading(true);
    setError(null);
    try {
      let url = `/api/traffic/predictions?junctionId=${junctionId}`;
      if (direction) url += `&direction=${direction}`;
      if (date) url += `&targetDate=${date}`;

      const response = await fetch(url);
      if (response.ok) {
        const data = await response.json();
        setPredictions(data.data || []);
      } else {
        throw new Error('Failed to fetch predictions');
      }
    } catch (err) {
      setError('Failed to fetch predictions');
    } finally {
      setLoading(false);
    }
  }, []);

  const generatePrediction = useCallback(async (
    junctionId: string,
    targetDate: string,
    targetHour: number
  ) => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/traffic/predictions/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          junctionId,
          targetDate,
          targetHour
        })
      });

      if (response.ok) {
        const data = await response.json();
        return data.data;
      } else {
        throw new Error('Failed to generate prediction');
      }
    } catch (err) {
      setError('Failed to generate prediction');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const generateBulkPredictions = useCallback(async (
    junctionId: string,
    targetDate: string,
    hours: number[] // e.g., [6, 7, 8, 9, 10, ...]
  ) => {
    setLoading(true);
    setError(null);
    const results: Prediction[] = [];
    
    for (const hour of hours) {
      const result = await generatePrediction(junctionId, targetDate, hour);
      if (result) {
        results.push(result);
      }
    }
    
    setPredictions(prev => [...prev, ...results]);
    setLoading(false);
    return results;
  }, [generatePrediction]);

  return {
    predictions,
    loading,
    error,
    fetchPredictions,
    generatePrediction,
    generateBulkPredictions
  };
}
