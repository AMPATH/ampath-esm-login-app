import { openmrsFetch, restBaseUrl } from '@openmrs/esm-framework';
import { getEtlBaseUrl, getOtpKey, getSubDomain } from '../utils/get-base-url';

const EMAIL_ATTRIBUTE_TYPE_UUID = 'ecabe213-160b-11ef-ad65-a0d3c1fcd41c';
const PHONE_NUMBER_ATTRIBUTE_TYPE_UUID = '72a759a8-1359-11df-a1f1-0026b9348838';

type ContactInfo = {
  email?: string | null;
  phone?: string | null;
};

export async function getEmailAndPhone(uuid: string, username: string, password: string): Promise<ContactInfo> {
  const credentials = window.btoa(`${username}:${password}`);
  try {
    if (!uuid) return;
    const url = `${restBaseUrl}/person/${uuid}?v=custom:attributes`;

    const res = await openmrsFetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Basic ${credentials}`,
      },
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.message);
    }

    const emailAttr = data.attributes?.find(
      (attr) =>
        !attr.voided && attr.attributeType?.uuid === EMAIL_ATTRIBUTE_TYPE_UUID && typeof attr.value === 'string',
    );

    const phoneAttr = data.attributes?.find(
      (attr) => !attr.voided && attr.attributeType?.uuid === PHONE_NUMBER_ATTRIBUTE_TYPE_UUID,
    );
    const email = emailAttr?.value ?? null;
    const phone = phoneAttr?.value ?? null;

    if (!email && !phone) {
      throw new Error(
        'Neither email nor phone number has been configured. Please contact system administrator for assistance.',
      );
    }

    return { email, phone };
  } catch (error) {
    throw new Error(error.message ?? 'Failed to fetch contact info');
  }
}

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

export async function getOtp(username: string, password: string, email: string, phone: string) {
  const etlBaseUrl = await getEtlBaseUrl();
  const key = await getOtpKey();
  const params = new URLSearchParams({ username, email, phone, key });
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
