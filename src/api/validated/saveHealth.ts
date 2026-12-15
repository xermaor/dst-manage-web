import { apiRequest } from '../../lib/http';
import { saveHealthReportSchema, type SaveHealthReport } from '../../lib/schemas/saveHealth';

export async function getSaveHealth(): Promise<SaveHealthReport> {
    return apiRequest({ method: 'GET', url: '/api/game/save/health' }, saveHealthReportSchema);
}
