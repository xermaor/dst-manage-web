import { apiRequest } from '../../lib/http';
import { systemDiagnosticsSchema, type SystemDiagnostics } from '../../lib/schemas/diagnostics';

export async function getSystemDiagnostics(): Promise<SystemDiagnostics> {
    return apiRequest({ method: 'GET', url: '/api/system/diagnostics' }, systemDiagnosticsSchema);
}
