import { useState, useEffect } from 'react';
import Papa from 'papaparse';

export function useCSV<T = any>(filePath: string) {
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const fetchCsv = async () => {
      try {
        setLoading(true);
        const response = await fetch(filePath);
        if (!response.ok) {
          throw new Error(`Failed to fetch CSV: ${response.statusText}`);
        }
        const text = await response.text();
        
        Papa.parse(text, {
          header: true,
          dynamicTyping: true,
          skipEmptyLines: true,
          complete: (results) => {
            setData(results.data as T[]);
            setLoading(false);
          },
          error: (error: Error) => {
            setError(error);
            setLoading(false);
          }
        });
      } catch (err) {
        setError(err instanceof Error ? err : new Error('Unknown error'));
        setLoading(false);
      }
    };

    fetchCsv();
  }, [filePath]);

  return { data, loading, error };
}
