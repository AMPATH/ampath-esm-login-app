import { openmrsFetch } from '@openmrs/esm-framework';
import { getEtlBaseUrl } from '../utils/get-base-url';

/**
 * openmrsFetch throws on non-2xx responses; the ETL server's message (and, for
 * rate limiting, `retryAfter` seconds) is on the error's responseBody.
 */
export function otpErrorMessage(error: any): string {
  const body = error?.responseBody;
  const message = body?.message || error?.message || 'Failed to send OTP';
  const retryAfter = Number(body?.retryAfter);
  if (error?.response?.status === 429 && retryAfter > 0) {
    return `${message} Try again in ${retryAfter} seconds.`;
  }
  return message;
}

/**
 * Requests a login OTP for the authenticated user. The ETL server identifies the
 * user from the credentials and looks up where to send the code itself.
 */
export async function getOtp(username: string, password: string) {
  const etlBaseUrl = await getEtlBaseUrl();
  const params = new URLSearchParams({ username });
  const credentials = window.btoa(`${username}:${password}`);

  try {
    const url = `${etlBaseUrl}/otp?${params.toString()}`;

    const res = await openmrsFetch(url, {
      headers: {
        Authorization: `Basic ${credentials}`,
      },
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.message);
    }

    return data.data;
  } catch (error) {
    throw new Error(otpErrorMessage(error));
  }
}

export async function verifyOtp(username: string, password: string, otp: string) {
  const etlBaseUrl = await getEtlBaseUrl();
  const url = etlBaseUrl + '/verify-otp';
  const credentials = window.btoa(`${username}:${password}`);

  const body = { username, otp };

  try {
    const res = await openmrsFetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'Application/json',
        Authorization: `Basic ${credentials}`,
      },
      body: JSON.stringify(body),
    });

    return await res.json();
  } catch (error) {
    throw new Error(otpErrorMessage(error));
  }
}

export async function deleteSession() {
  try {
    await openmrsFetch('/ws/rest/v1/session', {
      method: 'DELETE',
    });
  } catch (error) {
    console.error('Failed to delete OpenMRS session:', error);
  }
}
