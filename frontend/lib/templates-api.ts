import { api } from './api';

export interface GenerateFromTIPayload {
  source_type: 'incident' | 'feed' | 'apt' | 'cve' | 'analysis';
  source_id?: string;
  org_id?: string;
  save?: boolean;
}

export async function generateTemplateFromTI(payload: GenerateFromTIPayload) {
  const { data } = await api.post('/api/v1/templates/generate-from-ti', payload);
  return data;
}
